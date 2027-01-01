"""
Mock providers. Used whenever AI_PROVIDER/OCR_PROVIDER is "mock" (the
default), which covers development and any environment without real
vendor credentials. These deliberately produce clearly-labeled placeholder
output rather than silently pretending to be a real OCR/AI result, so
nobody mistakes mock output for a genuine extraction in review.
"""

from app.ai.base import (
    ExtractionResult,
    MedicalExtractionProvider,
    OCRProvider,
    OCRResult,
)


class MockOCRProvider(OCRProvider):
    def extract_text(self, *, file_bytes: bytes, content_type: str) -> OCRResult:
        return OCRResult(
            text=(
                "[MOCK OCR OUTPUT — no real OCR engine configured. "
                f"Received {len(file_bytes)} bytes, content_type={content_type}. "
                "Configure OCR_PROVIDER=tesseract for real text extraction.]"
            ),
            confidence=None,
            provider="mock",
        )


class MockMedicalExtractionProvider(MedicalExtractionProvider):
    def extract_medical_data(self, *, ocr_text: str, document_type: str) -> ExtractionResult:
        return ExtractionResult(
            data={
                "_mock": True,
                "document_type": document_type,
                "note": (
                    "No real AI extraction provider configured. This is a "
                    "placeholder — do not treat as clinical data."
                ),
            },
            confidence=None,
            provider="mock",
        )
