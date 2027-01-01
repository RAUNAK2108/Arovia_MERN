"""
Fast, concise NVIDIA/OpenAI-compatible chatbot provider for Arovia.

Nemotron 3.5 Lightning enables reasoning by default. For short healthcare
information replies, that can consume the output budget before a visible
answer is produced. Disable thinking for this user-facing chat path, while
keeping the safety prompt and validating that a real answer was returned.
"""

import logging

import httpx

from app.ai.base import ChatbotProvider
from app.config import settings
from app.core.exceptions import ExternalProviderError

logger = logging.getLogger("arovia-ai.chatbot.openai_compatible")

SYSTEM_PROMPT = (
    "You are Arovia's healthcare information assistant for a rural/underserved-care "
    "platform. You answer general healthcare-information questions only. "
    "Never diagnose, prescribe, or recommend a specific medication or dosage. "
    "Never invent details about a patient's medical record. "
    "For possible emergencies (including chest pain, difficulty breathing, severe "
    "bleeding, or unconsciousness), immediately advise seeking emergency care. "
    "For questions beyond general information, advise consulting a qualified "
    "health worker or doctor through the app. "
    "Keep answers concise, practical, and in plain language, normally 2-5 sentences. "
    "Respond in the language specified by the user's context when one is given."
)


class OpenAICompatibleChatbotProvider(ChatbotProvider):
    def respond(self, *, message: str, context: dict) -> str:
        if not settings.AI_API_KEY:
            raise ExternalProviderError(
                "AI_API_KEY is not configured; cannot reach the chatbot provider."
            )

        context = context or {}
        language = context.get("language")
        history = context.get("history") or []

        # Bound history so old conversation turns do not add unnecessary
        # latency and token cost. Only accept valid user/assistant roles.
        safe_history = []
        for item in history[-6:]:
            if not isinstance(item, dict):
                continue
            role = item.get("role")
            content = item.get("content")
            if role in ("user", "assistant") and isinstance(content, str) and content.strip():
                safe_history.append({"role": role, "content": content[:3000]})

        messages = [{"role": "system", "content": SYSTEM_PROMPT}]
        if language:
            messages.append(
                {"role": "system", "content": f"Respond in this language: {language}."}
            )
        messages.extend(safe_history)
        messages.append({"role": "user", "content": message.strip()[:4000]})

        try:
            response = httpx.post(
                f"{settings.AI_BASE_URL.rstrip('/')}/chat/completions",
                headers={
                    "Authorization": f"Bearer {settings.AI_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": settings.AI_MODEL,
                    "messages": messages,
                    "temperature": 0.3,
                    "max_tokens": 500,
                    # NVIDIA Nemotron 3.5 Lightning reasons by default.
                    # Disable that for this short conversational path so the
                    # token budget is spent on the visible answer.
                    "chat_template_kwargs": {"enable_thinking": False},
                },
                timeout=settings.AI_TIMEOUT_SECONDS,
            )
            response.raise_for_status()
        except httpx.TimeoutException as exc:
            logger.warning("Chatbot provider timed out after %ss", settings.AI_TIMEOUT_SECONDS)
            raise ExternalProviderError(
                "The AI assistant took too long to respond. Please try again."
            ) from exc
        except httpx.HTTPStatusError as exc:
            # Do not log response body/headers; provider errors can expose
            # request metadata and must never leak the API key.
            logger.error("Chatbot provider returned HTTP %s", exc.response.status_code)
            raise ExternalProviderError(
                "The AI assistant is temporarily unavailable. Please try again."
            ) from exc
        except httpx.HTTPError as exc:
            logger.error("Chatbot provider request failed: %s", type(exc).__name__)
            raise ExternalProviderError(
                "Could not reach the AI assistant right now."
            ) from exc

        try:
            data = response.json()
            choice = data["choices"][0]
            answer = choice["message"].get("content")
            finish_reason = choice.get("finish_reason")
        except (KeyError, IndexError, TypeError, ValueError) as exc:
            logger.error("Chatbot provider returned an unexpected response shape")
            raise ExternalProviderError(
                "The AI assistant returned an unexpected response."
            ) from exc

        if not isinstance(answer, str) or not answer.strip():
            # Never persist None/empty content into the conversation document.
            # The client can show a safe retry message instead of failing with
            # a generic database validation error.
            logger.warning(
                "Chatbot provider returned empty visible content (finish_reason=%s)",
                finish_reason,
            )
            raise ExternalProviderError(
                "The AI assistant did not produce a reply. Please try again."
            )

        return answer.strip()
