"""
AI provider abstractions. Business logic (services, Celery tasks) depends
ONLY on these interfaces, never on a concrete vendor SDK — so swapping
providers is a config change (AI_PROVIDER / OCR_PROVIDER env vars), not a
code change.

Per the medical-safety requirement: AI output here is always assistive.
Nothing in this module or its callers may write extracted/triage data
directly into a patient's trusted record without a human verification
step (see DocumentExtraction.is_human_verified / effective_data).
"""

import abc
from dataclasses import dataclass


@dataclass
class OCRResult:
    text: str
    confidence: float | None
    provider: str


@dataclass
class ExtractionResult:
    data: dict
    confidence: float | None
    provider: str


class OCRProvider(abc.ABC):
    @abc.abstractmethod
    def extract_text(self, *, file_bytes: bytes, content_type: str) -> OCRResult:
        """Run OCR on a document's raw bytes and return recognized text."""


class MedicalExtractionProvider(abc.ABC):
    @abc.abstractmethod
    def extract_medical_data(self, *, ocr_text: str, document_type: str) -> ExtractionResult:
        """
        Turn raw OCR text into structured medical fields (medicines,
        dosages, diagnoses mentioned, dates, lab values, etc).
        MUST NOT fabricate values not present in the source text.
        """


class TriageProvider(abc.ABC):
    """Interface used by the Triage module (Phase 4)."""

    @abc.abstractmethod
    def assess(self, *, symptoms: list[str], vitals: dict, history: dict) -> dict:
        """Return a priority + recommended care pathway. Advisory only —
        never a final clinical decision."""


class ChatbotProvider(abc.ABC):
    """Interface used by the AI Chatbot module (Phase 5+)."""

    @abc.abstractmethod
    def respond(self, *, message: str, context: dict) -> str:
        """Generate a chatbot reply. Must not fabricate patient data —
        callers are responsible for injecting only authorized, real data
        into `context`."""
