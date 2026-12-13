"""IngestAgent — Stage 1: PDF Ingestion.

Extracts structured text, images, and page-level layout from a PDF using PyMuPDF.
Output: raw_extract.json
"""

from __future__ import annotations

import base64
import hashlib
import io
import logging
import re
from pathlib import Path
from typing import Any

from .base import BaseAgent
from .deep_vectorizer import DeepOfflineVectorizer

logger = logging.getLogger(__name__)


class IngestAgent(BaseAgent):
    """Extracts structured text, figures, and OCR content from a PDF textbook."""

    def __init__(self, llm: Any | None = None):
        super().__init__(name="IngestAgent", stage="ingest", llm=llm)

    @property
    def requires_llm(self) -> bool:
        return False

    @staticmethod
    def _ocr_page_image(png_bytes: bytes) -> str:
        """Best-effort offline OCR using rapidocr-onnxruntime or pytesseract if available."""
        try:
            from rapidocr_onnxruntime import RapidOCR  # type: ignore

            engine = RapidOCR()
            result, _ = engine(png_bytes)
            if result:
                return "\n".join(str(item[1]) for item in result if len(item) >= 2 and item[1]).strip()
        except Exception:
            pass

        try:
            import pytesseract  # type: ignore
            from PIL import Image

            img = Image.open(io.BytesIO(png_bytes))
            txt = pytesseract.image_to_string(img, lang="eng+hin")
            if txt and txt.strip():
                return txt.strip()
        except Exception:
            pass

        return ""


    def _extract_pdf_fallback(self, pdf_path: Path) -> dict[str, Any]:
        """Fallback PDF text extraction using pypdf or raw PDF text-stream parsing."""
        pages_text: list[str] = []
        try:
            import pypdf
            reader = pypdf.PdfReader(str(pdf_path))
            for p in reader.pages:
                pages_text.append(p.extract_text() or "")
        except Exception:
            raw = pdf_path.read_bytes().decode("latin-1", errors="ignore")
            # Extract literal strings inside (...) in PDF content streams
            chunks = re.findall(r"\(([^()]{3,})\)", raw)
            cleaned = [re.sub(r"\\(.)", r"\1", c).strip() for c in chunks]
            pages_text = ["\n".join(c for c in cleaned if any(ch.isalpha() for ch in c))]
        pages = []
        headings = []
        exercises = []
        for idx, text in enumerate(pages_text, 1):
            lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
            blocks = []
            for ln in lines:
                btype = "heading" if (len(ln) < 80 and (ln.istitle() or ln.isupper() or re.match(r"^(?:Chapter|Section|Exercise|\d+\.\d+)\b", ln, re.I))) else "text"
                if btype == "heading":
                    headings.append({"text": ln, "page": idx, "level": 1})
                blocks.append({"x0": 0.0, "y0": 0.0, "x1": 600.0, "y1": 20.0, "text": ln, "type": btype})
            ex_matches = re.findall(r"^(Q\d+|Exercise\s+\d+|\d+\.)", text, re.MULTILINE)
            if ex_matches:
                exercises.append({"page": idx, "heading": f"Exercises p.{idx}", "questions": ex_matches[:20]})
            pages.append({"page_num": idx, "text": text, "blocks": blocks, "images": []})
        return {
            "source_file": pdf_path.name,
            "page_count": len(pages),
            "pages": pages,
            "headings": headings,
            "exercises": exercises,
            "figures": [],
        }

    def run(self, work_dir: Path, context: dict[str, Any]) -> dict[str, Any]:
        pdf_path = Path(context.get("pdf_path", work_dir / "source.pdf"))
        if not pdf_path.exists():
            raise FileNotFoundError(f"PDF not found: {pdf_path}")

        self.log(f"Opening PDF: {pdf_path.name}")

        try:
            import fitz  # PyMuPDF
        except ImportError:
            self.log("PyMuPDF (fitz) unavailable; using fallback PDF extractor")
            raw_extract = self._extract_pdf_fallback(pdf_path)
            output_path = self._write_json(work_dir, "raw_extract.json", raw_extract)
            return {
                "output_file": str(output_path),
                "page_count": raw_extract["page_count"],
                "heading_count": len(raw_extract["headings"]),
                "figure_count": 0,
                "exercise_count": len(raw_extract["exercises"]),
            }

        doc = fitz.open(str(pdf_path))
        page_count = len(doc)
        offline = bool(context.get("offline", False))
        source_sha256 = hashlib.sha256(pdf_path.read_bytes()).hexdigest()

        pages = []
        headings = []
        exercises = []
        figures = []

        # Collect font sizes for heading detection across digital text pages
        all_sizes = []
        for page in doc:
            blocks = page.get_text("dict")["blocks"]
            for block in blocks:
                if "lines" in block:
                    for line in block["lines"]:
                        for span in line["spans"]:
                            all_sizes.append(span["size"])
        median_size = sorted(all_sizes)[len(all_sizes) // 2] if all_sizes else 12.0

        use_vision = (
            not offline
            and self.llm is not None
            and hasattr(self.llm, "complete_vision")
            and callable(getattr(self.llm, "is_9router_alive", None))
            and self.llm.is_9router_alive()
        )

        for page_num, page in enumerate(doc, 1):
            text = page.get_text("text")

            if len(text.strip()) < 50:
                vision_data: dict[str, Any] | None = None
                if use_vision:
                    try:
                        rect = page.rect
                        scale = min(1.5, 1000.0 / max(1.0, float(rect.width)))
                        pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
                        jpeg_bytes = pix.tobytes("jpeg", jpg_quality=70)
                        b64_img = base64.b64encode(jpeg_bytes).decode("ascii")
                        vision_data = self.llm.complete_vision(
                            system="Extract all text, headings, formulas (LaTeX), and exercises from this textbook page as JSON.",
                            user=f"Extract page {page_num} content.",
                            image_b64=b64_img,
                            mime_type="image/jpeg",
                        )
                    except Exception as e:
                        self.log(f"Vision extraction failed on page {page_num} ({e}); falling back to DeepOfflineVectorizer")
                        vision_data = None

                if isinstance(vision_data, dict) and vision_data.get("text"):
                    v_text = str(vision_data.get("text", "")).strip()
                    for h in vision_data.get("headings") or []:
                        if isinstance(h, dict) and h.get("text"):
                            headings.append({
                                "text": str(h["text"]),
                                "page": page_num,
                                "level": int(h.get("level", 2)),
                            })
                    v_exs = vision_data.get("exercises") or []
                    if v_exs:
                        exercises.append({
                            "page": page_num,
                            "heading": f"Exercises p.{page_num}",
                            "questions": v_exs,
                        })
                    pages.append({
                        "page_num": page_num,
                        "text": v_text,
                        "blocks": [{"x0": 0.0, "y0": 0.0, "x1": float(page.rect.width), "y1": float(page.rect.height), "text": v_text, "type": "text"}],
                        "images": [],
                    })
                    continue

                # Offline / fallback: DeepOfflineVectorizer + optional RapidOCR/Tesseract enrichment
                vec = DeepOfflineVectorizer.vectorize_page(page, page_num, source_sha256)
                vec_text = vec.get("text", "")
                try:
                    pix_ocr = page.get_pixmap(matrix=fitz.Matrix(2.0, 2.0), alpha=False)
                    ocr_text = self._ocr_page_image(pix_ocr.tobytes("png"))
                    if ocr_text and len(ocr_text) > len(vec_text):
                        vec_text = f"{ocr_text}\n\n{vec_text}".strip()
                except Exception:
                    pass

                headings.extend(vec.get("headings") or [])
                figures.extend(vec.get("figures") or [])
                if vec.get("exercises"):
                    exercises.append({
                        "page": page_num,
                        "heading": f"Exercises p.{page_num}",
                        "questions": vec["exercises"],
                    })
                pages.append({
                    "page_num": page_num,
                    "text": vec_text,
                    "blocks": vec.get("blocks") or [],
                    "images": vec.get("images") or [],
                    "svg_data": vec.get("svg_data", ""),
                    "source_ref": vec.get("source_ref", {}),
                })
                continue

            blocks_raw = page.get_text("dict")["blocks"]

            # Sort blocks by position (column then vertical)
            page_blocks = []
            for block in blocks_raw:
                if "lines" in block:
                    block_text = " ".join(
                        span["text"]
                        for line in block["lines"]
                        for span in line["spans"]
                    ).strip()
                    if block_text:
                        block_type = "text"
                        max_size = max(
                            (span["size"] for line in block["lines"] for span in line["spans"]),
                            default=12.0,
                        )
                        if max_size > median_size * 1.2 and len(block_text) < 100:
                            block_type = "heading"
                            headings.append({
                                "text": block_text,
                                "page": page_num,
                                "level": 1 if max_size > median_size * 1.5 else 2,
                            })
                        page_blocks.append({
                            "x0": block["bbox"][0],
                            "y0": block["bbox"][1],
                            "x1": block["bbox"][2],
                            "y1": block["bbox"][3],
                            "text": block_text,
                            "type": block_type,
                        })

            # Extract images
            page_images = []
            for img_idx, img in enumerate(page.get_images(full=True)):
                try:
                    xref = img[0]
                    pix = fitz.Pixmap(doc, xref)
                    if pix.width > 800:
                        ratio = 800 / pix.width
                        pix = fitz.Pixmap(doc, xref)
                        # Downsample
                        new_w = int(pix.width * ratio)
                        new_h = int(pix.height * ratio)
                        pix = fitz.Pixmap(pix, 0) if pix.colorspace.n >= 4 else pix

                    img_bytes = pix.tobytes("png")
                    b64 = base64.b64encode(img_bytes).decode("ascii")
                    ref = f"img_p{page_num}_{img_idx}"
                    page_images.append({
                        "ref": ref,
                        "width": pix.width,
                        "height": pix.height,
                        "b64": b64,
                    })
                    figures.append({
                        "page": page_num,
                        "caption": "",
                        "image_ref": ref,
                    })
                except Exception as e:
                    logger.warning(f"Image extraction failed on page {page_num}: {e}")

            # Detect exercises (numbered questions)
            ex_pattern = re.compile(r"^(Q\d+|Exercise\s+\d+|\d+\.)", re.MULTILINE)
            ex_matches = ex_pattern.findall(text)
            if ex_matches:
                # Find exercise heading
                ex_heading_match = re.search(r"(Exercise\s+[\d.]+)", text)
                if ex_heading_match:
                    exercises.append({
                        "page": page_num,
                        "heading": ex_heading_match.group(1),
                        "questions": ex_matches[:20],
                    })

            pages.append({
                "page_num": page_num,
                "text": text,
                "blocks": page_blocks,
                "images": page_images,
            })

        doc.close()

        raw_extract = {
            "source_file": pdf_path.name,
            "page_count": page_count,
            "pages": pages,
            "headings": headings,
            "exercises": exercises,
            "figures": figures,
        }

        output_path = self._write_json(work_dir, "raw_extract.json", raw_extract)
        self.log(
            f"Extracted {page_count} pages, {len(headings)} headings, "
            f"{len(figures)} figures, {len(exercises)} exercise sections"
        )

        return {
            "output_file": str(output_path),
            "page_count": page_count,
            "heading_count": len(headings),
            "figure_count": len(figures),
            "exercise_count": len(exercises),
        }
