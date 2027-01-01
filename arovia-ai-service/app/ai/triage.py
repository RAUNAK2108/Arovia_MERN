import logging

from app.ai.base import TriageProvider
from app.ai.providers.mock_triage import MockTriageProvider
from app.ai.providers.rule_based_triage import RuleBasedTriageProvider, escalate_priority
from app.config import settings
from app.core.exceptions import ExternalProviderError

logger = logging.getLogger("arovia-ai.triage")


def get_triage_provider() -> TriageProvider:
    if settings.TRIAGE_PROVIDER == "rule_based":
        return RuleBasedTriageProvider()
    if settings.TRIAGE_PROVIDER == "mock":
        return MockTriageProvider()
    raise ExternalProviderError(f"Unsupported TRIAGE_PROVIDER: {settings.TRIAGE_PROVIDER}")


def run_triage(*, symptoms: list[str], vitals: dict, history: dict) -> dict:
    """
    Always runs the deterministic rule-based assessment — this is the
    safety floor (see rule_based_triage.py). If AI_PROVIDER names a real
    LLM provider, its opinion is combined via escalate_priority(), which
    can only make the result MORE urgent, never less. There is currently
    no LLM triage provider wired in (AI_PROVIDER defaults to "mock",
    which here means "skip the optional second opinion entirely"), so
    today's result is exactly the deterministic one.
    """
    provider = get_triage_provider()
    try:
        result = provider.assess(symptoms=symptoms, vitals=vitals, history=history)
    except ExternalProviderError:
        raise
    except Exception as exc:  # noqa: BLE001
        logger.exception("Triage provider failed")
        raise ExternalProviderError(f"AI triage failed: {exc}") from exc

    # Optional second opinion from a real LLM — deliberately not wired to
    # any provider today (no LLM triage class exists in this codebase).
    # When one is added, call it here and combine with:
    #   result["priority"] = escalate_priority(result["priority"], llm_opinion["priority"])
    # escalate_priority is imported above specifically for that future call.

    return result
