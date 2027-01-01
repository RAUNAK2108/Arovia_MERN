"""
Minimal config for the standalone AI/OCR microservice. Deliberately far
smaller than the old monolith's config — this service has no database,
no auth users, no business settings, just the handful of things that
control which compute provider runs.
"""
import os


class Settings:
    # Defaults to "production" (the safe default) rather than
    # "development" — an operator who forgets to set this gets the
    # locked-down behavior (no /docs, /redoc, /openapi.json), not an
    # accidentally-exposed API schema. Set ENVIRONMENT=development
    # locally to get interactive docs back.
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "production")

    OCR_PROVIDER: str = os.getenv("OCR_PROVIDER", "tesseract")  # mock | tesseract
    EXTRACTION_PROVIDER: str = os.getenv("EXTRACTION_PROVIDER", "rule_based")  # mock | rule_based

    # Triage's red-flag/emergency categorization is ALWAYS rule_based —
    # deliberately not configurable to an LLM-only mode. See
    # app/ai/providers/rule_based_triage.py's module docstring for why.
    TRIAGE_PROVIDER: str = os.getenv("TRIAGE_PROVIDER", "rule_based")  # rule_based | mock

    # Chatbot's conversational layer — this one IS meant to be swapped
    # for a real LLM. NVIDIA NIM, OpenAI, and any other OpenAI-compatible
    # endpoint all work through AI_BASE_URL + AI_MODEL + AI_API_KEY below;
    # AI_PROVIDER picks which provider class to instantiate.
    AI_PROVIDER: str = os.getenv("AI_PROVIDER", "mock")  # mock | openai_compatible
    AI_API_KEY: str | None = os.getenv("AI_API_KEY")
    AI_BASE_URL: str = os.getenv("AI_BASE_URL", "https://integrate.api.nvidia.com/v1")
    AI_MODEL: str = os.getenv("AI_MODEL", "meta/llama-3.1-8b-instruct")
    AI_TIMEOUT_SECONDS: float = float(os.getenv("AI_TIMEOUT_SECONDS", "20"))

    # Shared secret the Node backend must send on every request (see
    # app/security.py) — this service has no user accounts of its own,
    # it trusts whichever caller holds this token, so it should never be
    # exposed to the public internet directly, only reachable from Node.
    INTERNAL_SERVICE_TOKEN: str = os.getenv("INTERNAL_SERVICE_TOKEN", "")

    # Upload/request size limits — enforced here independently of the
    # Node backend's own multer limit (currently 10MB). This service must
    # not rely exclusively on Node to keep an oversized or hostile upload
    # out: Node proxies the raw bytes it received, and a future caller of
    # this service, a misconfigured Node limit, or a direct call (if the
    # network boundary is ever misconfigured) should not be able to hand
    # this process an unbounded body. Same default as Node's multer limit
    # so a legitimate upload is never rejected by one service but not the
    # other.
    MAX_UPLOAD_SIZE_BYTES: int = int(os.getenv("MAX_UPLOAD_SIZE_BYTES", str(10 * 1024 * 1024)))
    # General ceiling on any request body (covers the JSON endpoints too,
    # not just the file upload) — generous for a legitimate triage/
    # chatbot payload, but enough to reject a deliberately oversized body
    # before it is ever parsed.
    MAX_REQUEST_BODY_BYTES: int = int(os.getenv("MAX_REQUEST_BODY_BYTES", str(10 * 1024 * 1024)))

    # Coarse, per-caller-IP rate limit — see app/core/ratelimit.py's
    # docstring for why this exists alongside Node's own per-user AI
    # limiter rather than instead of it. Generous defaults: the expected
    # caller is the Node backend's own request volume, not a direct
    # end-user population, so this exists to catch runaway/misbehaving
    # traffic, not to meter normal usage.
    RATE_LIMIT_MAX_REQUESTS: int = int(os.getenv("RATE_LIMIT_MAX_REQUESTS", "120"))
    RATE_LIMIT_WINDOW_SECONDS: float = float(os.getenv("RATE_LIMIT_WINDOW_SECONDS", "60"))


settings = Settings()

# Fail fast in production rather than booting into a service that would
# either reject every request (missing internal token) or silently run
# an unprotected one (placeholder token). Mirrors the Node backend's
# env.js production checks.
_INSECURE_TOKEN_VALUES = {
    "",
    "secret",
    "changeme",
    "change-me",
    "password",
    "replace-with-a-shared-internal-service-token",
    "change-this-shared-secret",
}

if settings.ENVIRONMENT == "production":
    token = settings.INTERNAL_SERVICE_TOKEN
    if not token or token.lower() in _INSECURE_TOKEN_VALUES or len(token) < 16:
        raise RuntimeError(
            "Refusing to start in production: INTERNAL_SERVICE_TOKEN is missing, a "
            "placeholder value, or too short. Set a real, random value of at least "
            "16 characters, matching the Node backend's AI_SERVICE_TOKEN."
        )

    # Deliberately NOT required merely to boot: the chatbot is the only
    # feature that uses AI_API_KEY, and the user configures that provider
    # separately. But once AI_PROVIDER has been explicitly set away from
    # the default "mock", that IS an explicit request for a real
    # provider — failing fast here is better than the chatbot silently
    # erroring on every request because the key was forgotten.
    if settings.AI_PROVIDER == "openai_compatible" and not settings.AI_API_KEY:
        raise RuntimeError(
            "Refusing to start in production: AI_PROVIDER=openai_compatible was set "
            "explicitly, but AI_API_KEY is empty. Either set a real AI_API_KEY, or "
            "leave AI_PROVIDER unset/'mock' until the chatbot provider is configured."
        )
