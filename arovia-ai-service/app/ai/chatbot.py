import logging

from app.ai.base import ChatbotProvider
from app.ai.providers.mock_triage import MockChatbotProvider
from app.config import settings
from app.core.exceptions import ExternalProviderError

logger = logging.getLogger("arovia-ai.chatbot")


def get_chatbot_provider() -> ChatbotProvider:
    if settings.AI_PROVIDER == "openai_compatible":
        if not settings.AI_API_KEY:
            # Fail open to mock rather than crash the request — a demo
            # environment with no key configured should still work, just
            # without real AI responses.
            logger.warning("AI_PROVIDER=openai_compatible but AI_API_KEY is unset; falling back to mock.")
            return MockChatbotProvider()
        from app.ai.providers.openai_compatible_chatbot import OpenAICompatibleChatbotProvider
        return OpenAICompatibleChatbotProvider()
    if settings.AI_PROVIDER == "mock":
        return MockChatbotProvider()
    raise ExternalProviderError(f"Unsupported AI_PROVIDER for chatbot: {settings.AI_PROVIDER}")


def run_chatbot(*, message: str, context: dict) -> str:
    provider = get_chatbot_provider()
    try:
        return provider.respond(message=message, context=context)
    except ExternalProviderError:
        raise
    except Exception as exc:  # noqa: BLE001
        logger.exception("Chatbot provider failed")
        raise ExternalProviderError(f"AI chatbot failed: {exc}") from exc
