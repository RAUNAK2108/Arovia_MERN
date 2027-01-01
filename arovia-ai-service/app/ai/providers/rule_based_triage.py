"""
Deterministic, rule-based triage red-flag detection. This is NOT an LLM
and never calls one — it is pure keyword/threshold matching over
structured input, by design: emergency/red-flag safety categorization
must never depend on a probabilistic model's output alone.

This provider is the SAFETY FLOOR. If an LLM-based triage provider is
ever added (see app/ai/triage.py's get_triage_provider), its priority
must be combined with this one via escalate_priority() — an LLM may
raise the urgency the deterministic layer assigned, but must never be
allowed to lower it. That combining logic lives in triage.py, not here,
so this file stays a pure, auditable rule set with no model dependency.
"""

from app.ai.base import TriageProvider

EMERGENCY_KEYWORDS = {
    "chest pain", "difficulty breathing", "unconscious", "unresponsive",
    "severe bleeding", "seizure", "stroke", "not breathing", "severe burn",
    "suicidal", "poisoning", "anaphylaxis", "severe allergic reaction",
    "coughing blood", "blue lips", "blue face",
}
URGENT_KEYWORDS = {
    "high fever", "persistent vomiting", "severe pain", "dehydration",
    "broken bone", "deep cut", "fainting", "confusion", "severe headache",
    "blood in stool", "blood in urine", "severe abdominal pain",
}

# Ordering used to compare/escalate priorities — index 0 is most urgent.
PRIORITY_ORDER = ["EMERGENCY", "URGENT", "ROUTINE", "SELF_CARE"]


def escalate_priority(a: str | None, b: str | None) -> str:
    """Returns whichever of the two priorities is more urgent. Used to
    combine the deterministic red-flag result with any future AI
    suggestion — never lets a less-urgent AI opinion override a
    deterministic red flag."""
    candidates = [p for p in (a, b) if p in PRIORITY_ORDER]
    if not candidates:
        return "ROUTINE"
    return min(candidates, key=PRIORITY_ORDER.index)


class RuleBasedTriageProvider(TriageProvider):
    def assess(self, *, symptoms: list[str], vitals: dict, history: dict) -> dict:
        symptom_text = " ".join(s.lower() for s in symptoms)
        age = history.get("age") if isinstance(history, dict) else None
        temperature_c = vitals.get("temperature_c") if isinstance(vitals, dict) else None
        pulse = vitals.get("pulse") if isinstance(vitals, dict) else None

        matched_emergency = [kw for kw in EMERGENCY_KEYWORDS if kw in symptom_text]
        matched_urgent = [kw for kw in URGENT_KEYWORDS if kw in symptom_text]

        # Vitals-based red flags, independent of keyword matching — a
        # reported temperature or pulse outside safe bounds escalates
        # regardless of what words were used to describe it.
        vitals_flag = None
        if isinstance(temperature_c, (int, float)) and (temperature_c >= 40 or temperature_c <= 35):
            vitals_flag = f"temperature {temperature_c}°C outside safe range"
        if isinstance(pulse, (int, float)) and (pulse >= 150 or pulse <= 40):
            vitals_flag = (vitals_flag + "; " if vitals_flag else "") + f"pulse {pulse} bpm outside safe range"

        # Age-based escalation: infants and the elderly move a ROUTINE
        # case up to URGENT for symptoms that would be routine in a
        # healthy adult — never downgrades an already-EMERGENCY case.
        age_risk = isinstance(age, (int, float)) and (age < 1 or age >= 75)

        if matched_emergency or vitals_flag:
            priority = "EMERGENCY"
            pathway = "Immediate emergency care — refer to the nearest facility capable of emergency response now."
            reasons = matched_emergency + ([vitals_flag] if vitals_flag else [])
        elif matched_urgent or age_risk:
            priority = "URGENT"
            pathway = "See a doctor within 24 hours."
            reasons = matched_urgent + (["age-related risk factor"] if age_risk else [])
        elif symptoms:
            priority = "ROUTINE"
            pathway = "Schedule a routine consultation at the health facility."
            reasons = []
        else:
            priority = "SELF_CARE"
            pathway = "No symptoms reported; self-care and monitoring advised."
            reasons = []

        rationale = (
            "Deterministic rule-based assessment (keyword + vitals + age thresholds, "
            "no AI model involved in the safety categorization). "
            f"Matched signals: {', '.join(reasons) if reasons else 'none'}. "
            "This is decision support only — a qualified health worker or doctor "
            "must confirm this assessment before any action is taken."
        )

        return {
            "priority": priority,
            "recommended_pathway": pathway,
            "rationale": rationale,
            "provider": "rule_based",
            "confidence": None,  # deterministic rules don't have a meaningful confidence score
        }
