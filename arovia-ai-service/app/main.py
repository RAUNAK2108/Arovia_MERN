"""
Arovia AI/OCR microservice.

This is deliberately the ONLY place Python still exists in the Arovia
architecture. Everything else — auth, patients, appointments, referrals,
diagnostics, medicines, messaging, business logic of every kind — lives
in the Node/Express + MongoDB backend. This service does OCR, structured
extraction, triage decision-support, and chatbot replies: pure compute,
no database, no user accounts, no HTTP-callable business logic.

It is NOT meant to be reachable from the public internet. It trusts
whichever caller holds INTERNAL_SERVICE_TOKEN — that's the Node backend,
reaching it over an internal network / docker-compose service link.
"""

import logging
import secrets

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from pydantic import BaseModel, Field

from app.ai.extraction import run_extraction
from app.ai.ocr import run_ocr, SUPPORTED_OCR_CONTENT_TYPES
from app.ai.chatbot import run_chatbot
from app.ai.triage import run_triage
from app.config import settings
from app.core.exceptions import ExternalProviderError
from app.core.limits import MaxBodySizeMiddleware, RequestTooLargeError, read_limited
from app.core.ratelimit import InMemoryRateLimiter, build_rate_limit_middleware_kwargs

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("arovia-ai")

# Interactive docs (/docs, /redoc) and the raw OpenAPI schema (/openapi.json)
# are unauthenticated by design (FastAPI serves them before any
# dependency runs) and reveal the full internal API surface. This service
# is meant to live behind a network boundary, not the public internet —
# but as defense in depth, those endpoints are disabled outright unless
# ENVIRONMENT is explicitly set to "development".
_docs_enabled = settings.ENVIRONMENT == "development"
app = FastAPI(
    title="Arovia AI/OCR Service",
    version="1.0.0",
    docs_url="/docs" if _docs_enabled else None,
    redoc_url="/redoc" if _docs_enabled else None,
    openapi_url="/openapi.json" if _docs_enabled else None,
)
app.add_middleware(MaxBodySizeMiddleware)
app.add_middleware(InMemoryRateLimiter, **build_rate_limit_middleware_kwargs())


def require_internal_token(x_internal_token: str | None = Header(default=None)):
    # Fails closed: if no token is configured, every request is rejected
    # rather than silently allowing unauthenticated access. Set
    # INTERNAL_SERVICE_TOKEN in both this service and the Node backend's
    # env to the same value.
    # secrets.compare_digest instead of != — a plain string comparison
    # short-circuits on the first mismatched byte, which leaks timing
    # information an attacker could use to guess the token one byte at a
    # time. Constant-time comparison closes that side channel.
    if (
        not settings.INTERNAL_SERVICE_TOKEN
        or not x_internal_token
        or not secrets.compare_digest(x_internal_token, settings.INTERNAL_SERVICE_TOKEN)
    ):
        raise HTTPException(status_code=401, detail="Invalid or missing internal service token.")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/ocr/extract", dependencies=[Depends(require_internal_token)])
async def ocr_extract(file: UploadFile = File(...)):
    content_type = file.content_type or "application/octet-stream"
    # Reject an unsupported type before spending any read effort on it —
    # the provider would reject it too, but only after buffering the
    # whole thing.
    if content_type not in SUPPORTED_OCR_CONTENT_TYPES:
        raise HTTPException(status_code=415, detail=f"Unsupported file type '{content_type}' for OCR.")

    try:
        # Streamed, hard-capped read — does not trust the middleware's
        # Content-Length check alone (a chunked-transfer request has no
        # Content-Length at all), and never buffers more than the limit
        # into memory regardless of what the client claims.
        file_bytes = await read_limited(file, max_bytes=settings.MAX_UPLOAD_SIZE_BYTES)
    except RequestTooLargeError as exc:
        raise HTTPException(status_code=413, detail=str(exc)) from exc

    try:
        result = run_ocr(file_bytes=file_bytes, content_type=content_type)
    except ExternalProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return {"text": result.text, "confidence": result.confidence, "provider": result.provider}


# Field length caps below are defense-in-depth on top of
# MaxBodySizeMiddleware's overall request-size limit: that middleware
# bounds the whole request body, but a single oversized string field
# inside an otherwise-small JSON payload (close to the body limit) could
# still mean handing a huge string to extraction/triage/chatbot logic —
# these caps reject that before it's processed, with a generous ceiling
# that no legitimate request would ever approach.
class ExtractionRequest(BaseModel):
    ocr_text: str = Field(max_length=50_000)
    document_type: str = Field(max_length=100)
    catalog_names: list[str] = Field(default=[], max_length=1000)


@app.post("/extraction/prescription", dependencies=[Depends(require_internal_token)])
def extraction_prescription(body: ExtractionRequest):
    try:
        result = run_extraction(ocr_text=body.ocr_text, document_type=body.document_type, catalog_names=body.catalog_names)
    except ExternalProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return {"data": result.data, "confidence": result.confidence, "provider": result.provider}


class TriageRequest(BaseModel):
    symptoms: list[str] = Field(default=[], max_length=200)
    vitals: dict = {}
    history: dict = {}


@app.post("/triage/assess", dependencies=[Depends(require_internal_token)])
def triage_assess(body: TriageRequest):
    try:
        return run_triage(symptoms=body.symptoms, vitals=body.vitals, history=body.history)
    except ExternalProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


class ChatbotRequest(BaseModel):
    message: str = Field(max_length=4000)
    context: dict = {}


@app.post("/chatbot/reply", dependencies=[Depends(require_internal_token)])
def chatbot_reply(body: ChatbotRequest):
    try:
        reply = run_chatbot(message=body.message, context=body.context)
    except ExternalProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return {"reply": reply}
