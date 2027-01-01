"""
OCR entry point. `run_ocr()` is the ONLY function the rest of the app
should call for OCR — it hides which concrete provider is active.
"""

import logging

from app.ai.base import OCRProvider, OCRResult
from app.ai.providers.mock import MockOCRProvider
from app.config import settings
from app.core.exceptions import ExternalProviderError

logger = logging.getLogger("arovia.ai.ocr")

# Content types this service will attempt OCR on at all, checked by the
# route (app/main.py) before any bytes are even fully read — rejecting
# an unsupported type early means we don't spend a bounded-but-nonzero
# read/buffer effort on something we're always going to refuse anyway.
# Keep this in sync with TesseractOCRProvider.SUPPORTED_IMAGE_TYPES plus
# the "application/pdf" case it also handles.
SUPPORTED_OCR_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp", "application/pdf"}


def get_ocr_provider() -> OCRProvider:
    if settings.OCR_PROVIDER == "mock":
        return MockOCRProvider()
    if settings.OCR_PROVIDER == "tesseract":
        from app.ai.providers.tesseract import TesseractOCRProvider
        return TesseractOCRProvider()
    raise ExternalProviderError(f"Unsupported OCR_PROVIDER: {settings.OCR_PROVIDER}")


def run_ocr(*, file_bytes: bytes, content_type: str) -> OCRResult:
    """
    Never lets an OCR provider failure crash the calling workflow — wraps
    any provider exception in ExternalProviderError so callers (Celery
    tasks) can mark the document OCR_FAILED and allow retry, per the
    "graceful AI failure" reliability requirement.
    """
    provider = get_ocr_provider()
    try:
        return provider.extract_text(file_bytes=file_bytes, content_type=content_type)
    except ExternalProviderError:
        raise
    except Exception as exc:  # noqa: BLE001 - intentional broad catch at provider boundary
        logger.exception("OCR provider failed")
        raise ExternalProviderError(f"OCR processing failed: {exc}") from exc
