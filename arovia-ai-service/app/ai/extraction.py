"""
Medical extraction entry point. `run_extraction()` is the ONLY function
the rest of the app should call to turn OCR text into structured data.
"""

import logging

from app.ai.base import ExtractionResult, MedicalExtractionProvider
from app.ai.providers.mock import MockMedicalExtractionProvider
from app.config import settings
from app.core.exceptions import ExternalProviderError

logger = logging.getLogger("ruralcare.ai.extraction")


def get_extraction_provider() -> MedicalExtractionProvider:
    if settings.EXTRACTION_PROVIDER == "mock":
        return MockMedicalExtractionProvider()
    if settings.EXTRACTION_PROVIDER == "rule_based":
        from app.ai.providers.rule_based_extraction import RuleBasedExtractionProvider
        return RuleBasedExtractionProvider()
    # A real LLM-backed provider (better recall on messy handwriting) can
    # be added here behind the same MedicalExtractionProvider interface —
    # e.g. EXTRACTION_PROVIDER=anthropic using AI_API_KEY — once you have
    # vendor credentials. Not wired up: no key is configured for this
    # deployment, and it isn't required for a working OCR pipeline.
    raise ExternalProviderError(f"Unsupported EXTRACTION_PROVIDER: {settings.EXTRACTION_PROVIDER}")


def run_extraction(*, ocr_text: str, document_type: str, catalog_names: list[str] | None = None) -> ExtractionResult:
    provider = get_extraction_provider()
    try:
        if settings.EXTRACTION_PROVIDER == "rule_based":
            return provider.extract_medical_data(ocr_text=ocr_text, document_type=document_type, catalog_names=catalog_names)
        return provider.extract_medical_data(ocr_text=ocr_text, document_type=document_type)
    except ExternalProviderError:
        raise
    except Exception as exc:  # noqa: BLE001 - intentional broad catch at provider boundary
        logger.exception("Medical extraction provider failed")
        raise ExternalProviderError(f"AI extraction failed: {exc}") from exc
