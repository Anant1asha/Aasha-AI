import * as vm from 'node:vm';

export interface QualityFloorReport {
  passed: boolean;
  score: number;
  max_score: number;
  deficits: string[];
  metrics: {
    size_bytes: number;
    within_20mib: boolean;
    script_syntax_ok: boolean;
    has_word_dialog: boolean;
    has_tts: boolean;
    has_phonetics: boolean;
    has_lang_toggle: boolean;
    lle_coverage_percent: number;
    has_capability_matches: boolean;
    has_aasha_sim: boolean;
    has_quiz_fallback: boolean;
    external_urls_found: number;
  };
}

export interface QualityFloorOptions {
  requireFullLLE?: boolean;
  maxBytes?: number;
}

const MAX_BUNDLE_BYTES = 20_971_520;

/**
 * Evaluates a compiled V6 HTML bundle against the 163-prototype minimum quality floor.
 * Any deficit causes `passed: false` so the orchestrator fails and rebuilds rather than
 * shipping sub-par output.
 */
export function evaluateQualityFloor(
  html: string,
  options: QualityFloorOptions = {}
): QualityFloorReport {
  const deficits: string[] = [];
  const maxBytes = options.maxBytes ?? MAX_BUNDLE_BYTES;
  const sizeBytes = Buffer.byteLength(html, 'utf8');
  const within20Mib = sizeBytes <= maxBytes;
  if (!within20Mib) {
    deficits.push(`Bundle size ${sizeBytes} exceeds ${maxBytes} bytes (20 MiB)`);
  }

  // 1. JS syntax verification on all inline <script> blocks
  let scriptSyntaxOk = true;
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  for (let i = 0; i < scripts.length; i++) {
    const code = scripts[i][1];
    if (!code.trim()) continue;
    try {
      new vm.Script(code);
    } catch (err: any) {
      scriptSyntaxOk = false;
      deficits.push(`Inline <script> #${i + 1} JS SyntaxError: ${err?.message || String(err)}`);
    }
  }

  // 2. Multi-Layer LLE checks (matching/exceeding 163-prototype #wordpanel + TTS baseline)
  const hasWordDialog = /id=["'](?:wordDialog|wordpanel)["']/i.test(html);
  const hasTts = /speechSynthesis/i.test(html);
  const hasPhonetics = /PHONETICS_MAP|dlgPhonetics/i.test(html);
  const hasLangToggle = /langToggleBtn|AashaLang/i.test(html);
  if (!hasWordDialog) deficits.push('Missing bilingual word-tap dialog (#wordDialog / #wordpanel)');
  if (!hasTts) deficits.push('Missing offline speechSynthesis TTS support');
  if (!hasPhonetics) deficits.push('Missing phonetics display support in word dialog');
  if (!hasLangToggle) deficits.push('Missing EN/HI language toggle controller (AashaLang)');

  let lleCoveragePercent = 0;
  let hindiRequired = false;
  const lleMatch = html.match(/const LLE_COVERAGE\s*=\s*(\{[\s\S]*?\});/);
  if (lleMatch) {
    try {
      const lleObj = JSON.parse(lleMatch[1]);
      lleCoveragePercent = Number(lleObj.coverage_percent || 0);
      hindiRequired = Boolean(lleObj.hindi_required);
    } catch {
      deficits.push('Malformed LLE_COVERAGE metadata');
    }
  }
  if (options.requireFullLLE !== false && hindiRequired && lleCoveragePercent < 100) {
    deficits.push(`LLE_COVERAGE is ${lleCoveragePercent}% (< 100% required)`);
  }

  // 3. Visual & Prebuilt Simulation checks (reject static quiz fallback)
  const hasCapabilityMatches = !/const CAPABILITY_MATCHES\s*=\s*\[\s*\];/.test(html);
  const hasAashaSim = /<aasha-sim\b|customElements\.define\(['"]aasha-sim['"]/i.test(html);
  const hasQuizFallback = /AashaMathBattleSim/.test(html);
  if (!hasCapabilityMatches) deficits.push('CAPABILITY_MATCHES is empty — prebuilt/Laya stack unused');
  if (!hasAashaSim) deficits.push('Missing <aasha-sim> interactive simulation element');
  if (hasQuizFallback) deficits.push('Degraded to static AashaMathBattleSim quiz fallback');

  // 4. Offline zero-external-URL check
  const extMatches = html.match(/\b(?:src|href)\s*=\s*["']https?:\/\//gi) || [];
  if (extMatches.length > 0) {
    deficits.push(`Found ${extMatches.length} external http(s):// asset URL(s) in offline bundle`);
  }

  const checks = [
    within20Mib,
    scriptSyntaxOk,
    hasWordDialog,
    hasTts,
    hasPhonetics,
    hasLangToggle,
    !(options.requireFullLLE !== false && hindiRequired && lleCoveragePercent < 100),
    hasCapabilityMatches,
    hasAashaSim,
    !hasQuizFallback,
    extMatches.length === 0,
  ];
  const score = checks.filter(Boolean).length;

  return {
    passed: deficits.length === 0,
    score,
    max_score: checks.length,
    deficits,
    metrics: {
      size_bytes: sizeBytes,
      within_20mib: within20Mib,
      script_syntax_ok: scriptSyntaxOk,
      has_word_dialog: hasWordDialog,
      has_tts: hasTts,
      has_phonetics: hasPhonetics,
      has_lang_toggle: hasLangToggle,
      lle_coverage_percent: lleCoveragePercent,
      has_capability_matches: hasCapabilityMatches,
      has_aasha_sim: hasAashaSim,
      has_quiz_fallback: hasQuizFallback,
      external_urls_found: extMatches.length,
    },
  };
}
