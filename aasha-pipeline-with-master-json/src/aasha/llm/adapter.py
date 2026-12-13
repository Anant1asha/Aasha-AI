"""LLM adapter — multi-provider abstraction with caching, retry, and JSON repair.

Supports:
  - 9Router local zero-bleed gateway (http://127.0.0.1:20128/v1)
  - OpenRouter free pool with multi-key rotation (OPENROUTER_API_KEY, _2, _3)
  - OpenAI (GPT-4o-mini), Anthropic Claude
  - Google Gemini (guarded by ALLOW_PAID_GEMINI_FALLBACK=false anti-bleed check)
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Callable

try:
    from tenacity import (
        Retrying,
        stop_after_attempt,
        wait_exponential_jitter,
        retry_if_exception_type,
    )
    _HAS_TENACITY = True
except ImportError:
    _HAS_TENACITY = False
    Retrying = None
    def stop_after_attempt(n): return n
    def wait_exponential_jitter(**kw): return None
    def retry_if_exception_type(*a): return None

logger = logging.getLogger(__name__)


class LLMGenerationError(Exception):
    """Raised when an LLM call fails after all retries."""


TIER1_FREE_POOL: list[str] = [
    os.environ.get("DEFAULT_FREE_MODEL", "meta-llama/llama-3.1-8b-instruct:free"),
    os.environ.get("FALLBACK_FREE_MODEL_1", "nvidia/nemotron-3.5-lightning:free"),
    os.environ.get("FALLBACK_FREE_MODEL_2", "google/gemini-2.0-flash-exp:free"),
]

TIER2_FREE_CODING_POOL: list[str] = [
    "qwen/qwen-2.5-coder-32b-instruct:free",
    "nvidia/nemotron-3.5-lightning:free",
    "google/gemini-2.0-flash-exp:free",
    "meta-llama/llama-3.1-8b-instruct:free",
]


def _sanitize_api_key(key: str | None) -> str:
    k = (key or "").strip()
    if not k or "YOUR_" in k or "placeholder" in k.lower():
        return ""
    return k


def get_openrouter_keys() -> list[str]:
    """Return configured OpenRouter keys for multi-key rotation."""
    keys = [
        _sanitize_api_key(os.environ.get("OPENROUTER_API_KEY")),
        _sanitize_api_key(os.environ.get("OPENROUTER_API_KEY_2")),
        _sanitize_api_key(os.environ.get("OPENROUTER_API_KEY_3")),
    ]
    return [k for k in keys if k]


def assert_gemini_authorized(task_type: str = "general") -> None:
    """Enforce Tier 3 Anti-Bleed guard matching TS openrouter_client.ts."""
    if os.environ.get("ALLOW_PAID_GEMINI_FALLBACK", "false").strip().lower() == "true":
        logger.warning(f"[TIER 3] ALLOW_PAID_GEMINI_FALLBACK=true — Gemini authorized for: '{task_type}'")
        return
    allowed = [
        t.strip()
        for t in os.environ.get("GEMINI_RESERVE_TASKS", "").split(",")
        if t.strip()
    ]
    if task_type not in allowed:
        raise LLMGenerationError(
            f"[ANTI-BLEED GUARD] Gemini API BLOCKED for task '{task_type}'. "
            f"ALLOW_PAID_GEMINI_FALLBACK is false and task not in GEMINI_RESERVE_TASKS ({allowed}). "
            f"Route to 9router or OpenRouter free pool instead."
        )
    logger.warning(f"[TIER 3] Gemini paid API authorized via GEMINI_RESERVE_TASKS for: '{task_type}'")


class LLMAdapter:
    """Multi-provider LLM adapter with caching and retry."""

    def __init__(
        self,
        provider: str = "openai",
        model: str = "",
        temperature: float = 0.0,
        cache_dir: str = "./.llm_cache",
        max_retries: int = 3,
        backoff_base: float = 1.0,
        backoff_max: float = 30.0,
        task_type: str = "general",
        allow_external_fallback: bool | None = None,
    ):
        self.provider = provider
        self.model = model or self._default_model(provider)
        self.temperature = temperature
        self.cache_dir = Path(cache_dir)
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.max_retries = max_retries
        self.backoff_base = backoff_base
        self.backoff_max = backoff_max
        self.task_type = task_type
        if allow_external_fallback is None:
            env_val = os.environ.get("ALLOW_EXTERNAL_LLM_FALLBACK", "").strip().lower()
            if env_val in ("true", "1", "yes"):
                self.allow_external_fallback = True
            elif env_val in ("false", "0", "no"):
                self.allow_external_fallback = False
            else:
                self.allow_external_fallback = (provider == "auto")
        else:
            self.allow_external_fallback = bool(allow_external_fallback)
        self._client = None
        self._total_cost = 0.0

    @staticmethod
    def _default_model(provider: str) -> str:
        defaults = {
            "9router": os.environ.get("NINEROUTER_DEFAULT_MODEL", "claude-combo"),
            "openrouter": os.environ.get("DEFAULT_FREE_MODEL", "meta-llama/llama-3.1-8b-instruct:free"),
            "openai": "gpt-4o-mini",
            "gemini": "gemini-1.5-flash",
            "anthropic": "claude-3-haiku-20240307",
        }
        return defaults.get(provider, "gpt-4o-mini")

    @property
    def cost_estimate(self) -> float:
        return self._total_cost

    def _cache_key(self, system: str, user: str) -> str:
        raw = f"{system}\n{user}\n{self.model}"
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()

    def _cache_path(self, key: str) -> Path:
        return self.cache_dir / f"{key}.json"

    def _cache_get(self, key: str) -> dict | None:
        path = self._cache_path(key)
        if path.exists():
            try:
                with open(path, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception:
                pass
        return None

    def _cache_set(self, key: str, data: dict) -> None:
        path = self._cache_path(key)
        try:
            with open(path, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False)
        except Exception as e:
            logger.warning(f"Cache write failed: {e}")

    def _parse_json_response(self, text: str) -> dict:
        """Parse JSON from LLM response, handling code fences and extra text."""
        text = text.strip()
        # Remove code fences
        if text.startswith("```"):
            lines = text.split("\n")
            if lines[0].startswith("```"):
                lines = lines[1:]
            if lines and lines[-1].startswith("```"):
                lines = lines[:-1]
            text = "\n".join(lines)
        # Try direct parse
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            pass
        # Try to find JSON object within text
        start = text.find("{")
        if start == -1:
            start = text.find("[")
        end = text.rfind("}")
        if end == -1:
            end = text.rfind("]")
        if start != -1 and end != -1:
            fragment = text[start : end + 1]
            try:
                return json.loads(fragment)
            except json.JSONDecodeError:
                pass
        raise json.JSONDecodeError("Could not parse JSON from response", text, 0)

    def _estimate_cost(self, input_tokens: int, output_tokens: int) -> float:
        """Estimate cost based on provider pricing (rough)."""
        pricing = {
            "openai": {"input": 0.15e-6, "output": 0.60e-6},
            "gemini": {"input": 0.075e-6, "output": 0.30e-6},
            "anthropic": {"input": 0.25e-6, "output": 1.25e-6},
        }
        p = pricing.get(self.provider, pricing["openai"])
        return (input_tokens * p["input"]) + (output_tokens * p["output"])

    def _count_tokens(self, text: str) -> int:
        """Rough token count (4 chars ≈ 1 token)."""
        return max(1, len(text) // 4)

    def _call_openai(self, system: str, user: str) -> str:
        """Call OpenAI API."""
        if self._client is None:
            try:
                from openai import OpenAI
            except ImportError:
                raise LLMGenerationError("openai package not installed. Run: pip install openai")
            api_key = os.environ.get("OPENAI_API_KEY")
            if not api_key:
                raise LLMGenerationError("OPENAI_API_KEY not set in environment")
            self._client = OpenAI(api_key=api_key)

        response = self._client.chat.completions.create(
            model=self.model,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            temperature=self.temperature,
            response_format={"type": "json_object"},
        )
        return response.choices[0].message.content or ""

    def _post_chat_completions(
        self,
        url: str,
        api_key: str,
        model: str,
        system: str,
        user: str,
        extra_headers: dict[str, str] | None = None,
        timeout_s: float = 45.0,
    ) -> str:
        """OpenAI-compatible HTTP chat completions call using stdlib urllib."""
        payload = {
            "model": model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            "temperature": self.temperature,
        }
        headers = {
            "Content-Type": "application/json",
        }
        if api_key:
            headers["Authorization"] = f"Bearer {api_key}"
        if extra_headers:
            headers.update(extra_headers)
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers=headers,
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=timeout_s) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        choices = data.get("choices") or []
        if not choices:
            raise LLMGenerationError(f"Empty choices from {url}")
        return choices[0].get("message", {}).get("content", "") or ""

    def _call_9router(self, system: str, user: str) -> str:
        """Call local 9Router gateway (default http://127.0.0.1:20128/v1) with fast cascade to OpenRouter."""
        base_url = os.environ.get("NINEROUTER_BASE_URL", "http://127.0.0.1:20128/v1").rstrip("/")
        api_key = _sanitize_api_key(os.environ.get("NINEROUTER_API_KEY"))
        model = self.model or os.environ.get("NINEROUTER_DEFAULT_MODEL", "claude-combo")
        try:
            return self._post_chat_completions(
                url=f"{base_url}/chat/completions",
                api_key=api_key,
                model=model,
                system=system,
                user=user,
            )
        except urllib.error.HTTPError as e:
            if not self.allow_external_fallback:
                raise LLMGenerationError(
                    f"[9ROUTER] HTTP {e.code} and external OpenRouter fallback is disabled."
                ) from e
            if e.code in (401, 403):
                logger.warning(f"[9ROUTER] Auth failed (HTTP {e.code}); fast-cascading to OpenRouter free pool.")
            else:
                logger.warning(f"[9ROUTER] HTTP {e.code}; cascading to OpenRouter free pool.")
            return self._call_openrouter(system, user)
        except Exception as e:
            if not self.allow_external_fallback:
                raise LLMGenerationError(
                    f"[9ROUTER] Unavailable ({e}) and external OpenRouter fallback is disabled."
                ) from e
            logger.warning(f"[9ROUTER] Unavailable ({e}); cascading to OpenRouter free pool.")
            return self._call_openrouter(system, user)

    def _call_openrouter(self, system: str, user: str) -> str:
        """Call OpenRouter free pool with multi-key rotation (OPENROUTER_API_KEY, _2, _3)."""
        keys = get_openrouter_keys()
        if not keys:
            raise LLMGenerationError("No OPENROUTER_API_KEY(_2/_3) configured in environment")
        pool = TIER2_FREE_CODING_POOL if self.task_type == "coding" else TIER1_FREE_POOL
        if self.model and ":free" in self.model and self.model not in pool:
            pool = [self.model] + list(pool)
        last_err: Exception | None = None
        for idx in range(max(len(keys), len(pool))):
            key = keys[idx % len(keys)]
            model = pool[idx % len(pool)]
            try:
                return self._post_chat_completions(
                    url="https://openrouter.ai/api/v1/chat/completions",
                    api_key=key,
                    model=model,
                    system=system,
                    user=user,
                    extra_headers={
                        "HTTP-Referer": "https://aasha.local",
                        "X-Title": "AASHA-AIOS-Compiler",
                    },
                )
            except Exception as e:
                last_err = e
                logger.warning(f"[OPENROUTER] Attempt {idx + 1} ({model}) failed: {e}")
        raise LLMGenerationError(f"OpenRouter free pool exhausted: {last_err}")

    def _call_gemini(self, system: str, user: str) -> str:
        """Call Google Gemini API (guarded by ALLOW_PAID_GEMINI_FALLBACK=false)."""
        assert_gemini_authorized(self.task_type)
        if self._client is None:
            try:
                import google.generativeai as genai
            except ImportError:
                raise LLMGenerationError(
                    "google-generativeai package not installed. Run: pip install google-generativeai"
                )
            api_key = os.environ.get("GEMINI_API_KEY")
            if not api_key:
                raise LLMGenerationError("GEMINI_API_KEY not set in environment")
            genai.configure(api_key=api_key)
            self._client = genai.GenerativeModel(self.model)

        combined = f"{system}\n\n{user}\n\nRespond with valid JSON only."
        response = self._client.generate_content(combined)
        return response.text

    def _call_anthropic(self, system: str, user: str) -> str:
        """Call Anthropic Claude API."""
        if self._client is None:
            try:
                from anthropic import Anthropic
            except ImportError:
                raise LLMGenerationError(
                    "anthropic package not installed. Run: pip install anthropic"
                )
            api_key = os.environ.get("ANTHROPIC_API_KEY")
            if not api_key:
                raise LLMGenerationError("ANTHROPIC_API_KEY not set in environment")
            self._client = Anthropic(api_key=api_key)

        response = self._client.messages.create(
            model=self.model,
            max_tokens=8192,
            temperature=self.temperature,
            system=system,
            messages=[{"role": "user", "content": user}],
        )
        return response.content[0].text if response.content else ""

    def _call_provider(self, system: str, user: str) -> str:
        """Route to the correct provider."""
        if self.provider in ("9router", "auto"):
            return self._call_9router(system, user)
        elif self.provider == "openrouter":
            return self._call_openrouter(system, user)
        elif self.provider == "openai":
            return self._call_openai(system, user)
        elif self.provider == "gemini":
            return self._call_gemini(system, user)
        elif self.provider == "anthropic":
            return self._call_anthropic(system, user)
        else:
            raise LLMGenerationError(f"Unknown provider: {self.provider}")

    def _call_with_retry(self, system: str, user: str) -> str:
        attempts = max(1, int(self.max_retries))
        if _HAS_TENACITY and Retrying is not None:
            retrying = Retrying(
                stop=stop_after_attempt(attempts),
                wait=wait_exponential_jitter(
                    initial=max(0.0, float(self.backoff_base)),
                    max=max(0.0, float(self.backoff_max)),
                ),
                retry=retry_if_exception_type((LLMGenerationError, json.JSONDecodeError, Exception)),
                reraise=True,
            )
            for attempt in retrying:
                with attempt:
                    return self._call_provider(system, user)
        last_err: Exception | None = None
        for idx in range(attempts):
            try:
                return self._call_provider(system, user)
            except Exception as e:
                last_err = e
                if idx + 1 >= attempts:
                    raise
                delay = min(
                    max(0.0, float(self.backoff_max)),
                    max(0.0, float(self.backoff_base)) * (2 ** idx),
                )
                if delay > 0:
                    time.sleep(delay)
        raise last_err  # pragma: no cover

    def complete(
        self,
        system: str,
        user: str,
        schema_hint: str = "",
    ) -> dict[str, Any]:
        """Send a completion request and return parsed JSON.

        Args:
            system: System prompt
            user: User prompt
            schema_hint: Optional description of expected JSON structure

        Returns:
            Parsed JSON dict

        Raises:
            LLMGenerationError: If all retries fail
        """
        # Check cache first
        cache_key = self._cache_key(system, user)
        cached = self._cache_get(cache_key)
        if cached is not None:
            logger.debug("LLM cache hit")
            return cached

        # Build full user prompt with schema hint
        full_user = user
        if schema_hint:
            full_user += f"\n\nRespond with valid JSON matching this structure:\n{schema_hint}"
        full_user += "\n\nRespond with valid JSON only, no markdown fences."

        # Call with retry
        try:
            raw_response = self._call_with_retry(system, full_user)
        except Exception as e:
            logger.error(f"LLM call failed after retries: {e}")
            raise LLMGenerationError(f"LLM call failed: {e}") from e

        # Parse JSON
        try:
            result = self._parse_json_response(raw_response)
        except json.JSONDecodeError:
            # One repair attempt
            logger.warning("Malformed JSON, attempting repair...")
            repair_prompt = (
                f"The following response was not valid JSON. Fix it and return ONLY valid JSON.\n\n"
                f"Original response:\n{raw_response}"
            )
            try:
                repaired = self._call_with_retry(
                    "You are a JSON repair assistant. Return only valid JSON.",
                    repair_prompt,
                )
                result = self._parse_json_response(repaired)
            except Exception as e:
                raise LLMGenerationError(f"JSON repair failed: {e}") from e

        # Estimate cost
        in_tokens = self._count_tokens(system + full_user)
        out_tokens = self._count_tokens(raw_response)
        self._total_cost += self._estimate_cost(in_tokens, out_tokens)

        # Cache result
        self._cache_set(cache_key, result)

        return result

    def complete_with_fallback(
        self,
        system: str,
        user: str,
        offline_fn: Callable[[], dict[str, Any]] | None = None,
        schema_hint: str = "",
    ) -> dict[str, Any]:
        """Execute complete() and gracefully fall back to deterministic offline_fn on failure."""
        try:
            return self.complete(system, user, schema_hint=schema_hint)
        except Exception as e:
            logger.warning(f"Online LLM ({self.provider}) failed ({e}); invoking deterministic offline fallback.")
            if offline_fn is not None:
                return offline_fn()
            raise

    def batch_complete(
        self,
        items: list[tuple[str, str]],
        schema_hint: str = "",
    ) -> list[dict[str, Any]]:
        """Send multiple completion requests.

        Each item is a (system, user) tuple. Results are returned in order.
        Failures are returned as {"error": "..."} dicts.
        """
        results = []
        for system, user in items:
            try:
                result = self.complete(system, user, schema_hint)
                results.append(result)
            except LLMGenerationError as e:
                logger.error(f"Batch item failed: {e}")
                results.append({"error": str(e)})
        return results


def create_adapter(
    provider: str = "openai",
    model: str = "",
    temperature: float = 0.0,
    cache_dir: str = "./.llm_cache",
    max_retries: int = 3,
    allow_external_fallback: bool | None = None,
) -> LLMAdapter:
    """Factory function to create an LLM adapter."""
    return LLMAdapter(
        provider=provider,
        model=model,
        temperature=temperature,
        cache_dir=cache_dir,
        max_retries=max_retries,
        allow_external_fallback=allow_external_fallback,
    )
