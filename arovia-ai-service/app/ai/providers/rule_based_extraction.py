"""
Deterministic, rule-based structured extraction for scanned prescriptions.

This deliberately does NOT call an LLM: Arovia's OCR pipeline needs to
work in rural facilities without a paid API key or a live connection to
an external AI vendor, and everything this provider produces is still
gated behind a human-verification step before it's trusted anywhere else
in the app.

This service is stateless and has no database of its own — Node/MongoDB
is the single source of truth for all data, including the medicine
catalog. The caller (the Node backend) supplies the current catalog of
medicine names with each request, fetched from its own MongoDB, rather
than this service querying any database directly. That keeps this
microservice a pure compute step: same input always produces the same
output, nothing to connect, nothing to migrate.

Matching strategy: cross-reference OCR'd tokens against the supplied
catalog names, plus regex patterns for the shorthand Indian
prescriptions commonly use (dosage strengths, OD/BD/TDS/QID frequency
codes, numeric "1-0-1" dosing, dates, doctor names). Nothing here is a
diagnosis or a clinical judgement — it only surfaces what's already
written on the page for a human to confirm.
"""

import logging
import re

from app.ai.base import ExtractionResult, MedicalExtractionProvider

logger = logging.getLogger("arovia-ai.extraction.rule_based")

FREQUENCY_CODES = {
    "od": "once daily", "bd": "twice daily", "bid": "twice daily",
    "tds": "three times daily", "tid": "three times daily",
    "qid": "four times daily", "hs": "at bedtime", "sos": "as needed",
    "stat": "immediately", "prn": "as needed",
}

DOSAGE_PATTERN = re.compile(r"\b\d+(?:\.\d+)?\s?(?:mg|mcg|g|ml)\b", re.IGNORECASE)
NUMERIC_SCHEDULE_PATTERN = re.compile(r"\b\d(?:-\d){2}\b")
DATE_PATTERN = re.compile(r"\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b")
DOCTOR_PATTERN = re.compile(r"\bDr\.?\s+[A-Z][a-zA-Z.]+(?:\s+[A-Z][a-zA-Z.]+)?\b")


class RuleBasedExtractionProvider(MedicalExtractionProvider):
    def extract_medical_data(
        self, *, ocr_text: str, document_type: str, catalog_names: list[str] | None = None
    ) -> ExtractionResult:
        if not ocr_text or not ocr_text.strip():
            return ExtractionResult(
                data={"medicines": [], "note": "OCR produced no readable text from this document."},
                confidence=0.0,
                provider="rule_based",
            )

        if document_type == "PRESCRIPTION":
            data = self._extract_prescription(ocr_text, catalog_names or [])
        else:
            data = self._extract_generic(ocr_text)

        confidence = 0.85 if data.get("medicines") else (0.4 if data else 0.1)
        return ExtractionResult(data=data, confidence=confidence, provider="rule_based")

    def _extract_prescription(self, ocr_text: str, catalog_names: list[str]) -> dict:
        lines = [l.strip() for l in ocr_text.splitlines() if l.strip()]
        matched_names = self._match_catalog_medicines(ocr_text, catalog_names)

        medicines = []
        for name in matched_names:
            context = " ".join(l for l in lines if name.lower() in l.lower())
            dosage = DOSAGE_PATTERN.search(context)
            schedule = NUMERIC_SCHEDULE_PATTERN.search(context)
            frequency = self._match_frequency(context)
            medicines.append({
                "name": name,
                "dosage": dosage.group(0) if dosage else None,
                "schedule": schedule.group(0) if schedule else None,
                "frequency": frequency,
                "source_line": context[:200] if context else None,
            })

        doctor_match = DOCTOR_PATTERN.search(ocr_text)
        date_match = DATE_PATTERN.search(ocr_text)

        return {
            "document_kind": "prescription",
            "medicines": medicines,
            "prescribing_doctor": doctor_match.group(0) if doctor_match else None,
            "date_on_document": date_match.group(0) if date_match else None,
            "unmatched_text_preview": ocr_text[:400],
        }

    def _extract_generic(self, ocr_text: str) -> dict:
        date_match = DATE_PATTERN.search(ocr_text)
        return {
            "document_kind": "other",
            "date_on_document": date_match.group(0) if date_match else None,
            "text_preview": ocr_text[:400],
        }

    def _match_frequency(self, context: str) -> str | None:
        for code, meaning in FREQUENCY_CODES.items():
            if re.search(rf"\b{re.escape(code)}\b", context, re.IGNORECASE):
                return meaning
        return None

    def _match_catalog_medicines(self, ocr_text: str, catalog_names: list[str]) -> list[str]:
        lowered_text = ocr_text.lower()
        matched = sorted({c for c in catalog_names if c and c.lower() in lowered_text})

        # Dedupe overlapping matches: a generic name ("Amoxicillin") and
        # the full catalog product name ("Amoxicillin 500mg") can both
        # match the same line of text — keep only the more specific
        # (longer) one so a single prescription line doesn't produce two
        # entries.
        deduped = [
            name for name in matched
            if not any(name != other and name.lower() in other.lower() for other in matched)
        ]
        return deduped
