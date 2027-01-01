"""
Mock triage provider appended to the mock providers module. Uses a
transparent rule-of-thumb heuristic (not a real clinical model) so the
triage pipeline is exercisable end-to-end in development without a real
AI backend. Clearly documents that this is not clinically validated.
"""

from app.ai.base import ChatbotProvider, TriageProvider

EMERGENCY_KEYWORDS = {
    "chest pain", "difficulty breathing", "unconscious", "severe bleeding",
    "seizure", "stroke", "not breathing", "severe burn",
}
URGENT_KEYWORDS = {
    "high fever", "persistent vomiting", "severe pain", "dehydration",
    "broken bone", "deep cut",
}


class MockTriageProvider(TriageProvider):
    """
    NOT a validated clinical triage model. Purely a keyword heuristic so
    the AI-assisted triage pipeline (symptoms -> priority -> pathway ->
    human review) can be exercised end-to-end in development. Every
    result must be reviewed by a human before being treated as final,
    exactly as with every other AI provider in this codebase.
    """

    def assess(self, *, symptoms: list[str], vitals: dict, history: dict) -> dict:
        symptom_text = " ".join(s.lower() for s in symptoms)

        if any(kw in symptom_text for kw in EMERGENCY_KEYWORDS):
            priority = "EMERGENCY"
            pathway = "Immediate emergency care — refer to nearest facility capable of emergency response."
        elif any(kw in symptom_text for kw in URGENT_KEYWORDS):
            priority = "URGENT"
            pathway = "See a doctor within 24 hours."
        elif symptoms:
            priority = "ROUTINE"
            pathway = "Schedule a routine consultation at the health facility."
        else:
            priority = "SELF_CARE"
            pathway = "No symptoms reported; self-care and monitoring advised."

        return {
            "priority": priority,
            "recommended_pathway": pathway,
            "rationale": (
                "Mock heuristic based on reported symptom keywords only. "
                "This is NOT a validated clinical triage model — a human "
                "reviewer must confirm this assessment."
            ),
            "provider": "mock",
            "confidence": None,
        }


class MockChatbotProvider(ChatbotProvider):
    def respond(self, *, message: str, context: dict) -> str:
        return (
            "[MOCK CHATBOT] I'm a placeholder assistant — no real AI chatbot "
            "provider is configured. Configure AI_PROVIDER for real responses. "
            f"You said: {message!r}"
        )
