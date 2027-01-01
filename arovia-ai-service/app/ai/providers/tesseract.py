"""
Real OCR provider using Tesseract (via pytesseract), running fully
on-device — no cloud API, no API key, works offline. This matters for
Arovia specifically: rural facilities can't depend on a live connection
to a cloud OCR vendor, and we don't want a hard dependency on paid API
credentials for a feature this central to the patient workflow.

Requires the `tesseract-ocr` system binary (installed in the backend
Docker image — see Dockerfile) plus language packs for English, Hindi
and Marathi (`tesseract-ocr-eng`/`-hin`/`-mar`), matching the app's
multilingual direction. PDFs are rasterized page-by-page with pdf2image
(requires the `poppler-utils` system package, also in the Dockerfile)
before OCR, since Tesseract itself only reads raster images.
"""

import io
import logging

from app.ai.base import OCRProvider, OCRResult
from app.core.exceptions import ExternalProviderError

logger = logging.getLogger("ruralcare.ai.ocr.tesseract")

# Tesseract language codes to run together. Prescriptions in Arovia's
# service area are most often English or a mix of English + Devanagari
# script (Hindi/Marathi handwriting or printed letterheads) — running all
# three in one pass lets Tesseract pick the best-matching script per line
# rather than forcing a single language up front.
TESSERACT_LANGUAGES = "eng+hin+mar"

SUPPORTED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}

# Defense-in-depth beyond Pillow's own MAX_IMAGE_PIXELS guard (~89.5MP,
# a DecompressionBombError past that). That default is generic and still
# lets through something large enough to make a single OCR call run for
# a very long time / use a lot of memory. A real prescription photo from
# any phone camera is nowhere near this; it exists to reject a
# deliberately oversized image outright rather than let it reach
# Tesseract at all.
MAX_PIXELS = 36_000_000  # e.g. 6000x6000

# Hard ceiling on how long a single Tesseract call may run. Pytesseract
# raises RuntimeError on timeout, which the except Exception below turns
# into the usual ExternalProviderError — a slow/degenerate image fails
# the request instead of tying up a worker indefinitely.
TESSERACT_TIMEOUT_SECONDS = 25


class TesseractOCRProvider(OCRProvider):
    def extract_text(self, *, file_bytes: bytes, content_type: str) -> OCRResult:
        try:
            import pytesseract
            from PIL import Image
        except ImportError as exc:  # pragma: no cover - environment misconfiguration
            raise ExternalProviderError(
                "Tesseract OCR is not available: pytesseract/Pillow are not installed. "
                "Set OCR_PROVIDER=mock, or install the ocr requirements and rebuild the image."
            ) from exc

        try:
            images = self._to_images(file_bytes=file_bytes, content_type=content_type)
        except ExternalProviderError:
            raise
        except Exception as exc:  # noqa: BLE001
            raise ExternalProviderError(f"Could not read document for OCR: {exc}") from exc

        page_texts: list[str] = []
        confidences: list[float] = []
        for image in images:
            try:
                page_texts.append(
                    pytesseract.image_to_string(image, lang=TESSERACT_LANGUAGES, timeout=TESSERACT_TIMEOUT_SECONDS)
                )
                data = pytesseract.image_to_data(
                    image, lang=TESSERACT_LANGUAGES, output_type=pytesseract.Output.DICT,
                    timeout=TESSERACT_TIMEOUT_SECONDS,
                )
                word_confidences = [float(c) for c in data.get("conf", []) if c not in ("-1", -1)]
                if word_confidences:
                    confidences.append(sum(word_confidences) / len(word_confidences))
            except pytesseract.TesseractNotFoundError as exc:
                raise ExternalProviderError(
                    "The tesseract binary is not installed on this server. "
                    "Set OCR_PROVIDER=mock until it is, or rebuild the backend image."
                ) from exc
            # pytesseract raises a bare RuntimeError on timeout (no
            # dedicated exception type) — caught by the broad handler
            # below like any other provider failure, which is exactly
            # the behavior wanted: a timed-out page fails the request
            # cleanly rather than hanging the worker.
            except Exception as exc:  # noqa: BLE001
                raise ExternalProviderError(f"Tesseract OCR failed: {exc}") from exc

        text = "\n\n".join(t.strip() for t in page_texts if t.strip())
        avg_confidence = (sum(confidences) / len(confidences) / 100.0) if confidences else None

        return OCRResult(text=text, confidence=avg_confidence, provider="tesseract")

    def _to_images(self, *, file_bytes: bytes, content_type: str) -> list:
        from PIL import Image

        if content_type in SUPPORTED_IMAGE_TYPES:
            try:
                image = Image.open(io.BytesIO(file_bytes))
                # Forces Pillow to actually decode the pixel data now,
                # inside this function's try/except, rather than lazily
                # on first use deep inside pytesseract where a decode
                # error (truncated/malformed file) would surface as a
                # less obvious failure.
                image.load()
            except Exception as exc:  # noqa: BLE001
                raise ExternalProviderError(f"Could not decode image: {exc}") from exc
            self._reject_if_oversized(image.width, image.height)
            return [image.convert("RGB")]

        if content_type == "application/pdf":
            try:
                from pdf2image import convert_from_bytes
            except ImportError as exc:
                raise ExternalProviderError(
                    "PDF OCR requires pdf2image + poppler-utils, which are not installed."
                ) from exc
            # Cap pages to keep OCR time bounded for a scanned multi-page
            # discharge summary etc. — prescriptions are almost always 1 page.
            try:
                images = convert_from_bytes(file_bytes, first_page=1, last_page=10)
            except Exception as exc:  # noqa: BLE001
                # pdf2image/poppler raises its own exception types for a
                # malformed/corrupt PDF — normalize to ExternalProviderError
                # like every other decode failure in this method.
                raise ExternalProviderError(f"Could not read PDF for OCR: {exc}") from exc
            for image in images:
                self._reject_if_oversized(image.width, image.height)
            return images

        raise ExternalProviderError(f"Unsupported content type for OCR: {content_type}")

    @staticmethod
    def _reject_if_oversized(width: int, height: int) -> None:
        if width * height > MAX_PIXELS:
            raise ExternalProviderError(
                f"Image is too large to process ({width}x{height} pixels, "
                f"limit is {MAX_PIXELS} total pixels)."
            )
