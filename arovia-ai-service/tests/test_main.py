"""
Security and correctness regression tests for the AI/OCR service.

This was the one genuine gap flagged repeatedly across this project's
audit passes: no automated test suite existed for this service at all
(only manual import/boot smoke checks). This fills that gap, focused on
exactly what the security audit checklist asks for: missing/invalid
authentication, malformed/oversized requests, invalid files, provider
failures, and rate limiting — not a general feature test of OCR quality.

Uses synthetic data only (a generated solid-color PNG, not a real
prescription image) — no real patient data anywhere in this file, per
the audit's explicit instruction.

Run with: pytest tests/ -v
(from the arovia-ai-service directory, with requirements installed)
"""

import io
import os

import pytest
from fastapi.testclient import TestClient

TEST_TOKEN = "test-internal-service-token-0123456789"

# Must be set before `app.config`/`app.main` are imported anywhere (the
# production-secret check in config.py runs at import time), so this
# happens at module load, before any test function or fixture body runs.
os.environ.setdefault("ENVIRONMENT", "development")
os.environ.setdefault("INTERNAL_SERVICE_TOKEN", TEST_TOKEN)
os.environ.setdefault("OCR_PROVIDER", "mock")
os.environ.setdefault("EXTRACTION_PROVIDER", "rule_based")
os.environ.setdefault("TRIAGE_PROVIDER", "rule_based")
os.environ.setdefault("AI_PROVIDER", "mock")
# Small limits so the oversized-body/oversized-image tests don't need to
# actually construct multi-megabyte payloads to exercise the limit path.
os.environ.setdefault("MAX_UPLOAD_SIZE_BYTES", "200000")
os.environ.setdefault("MAX_REQUEST_BODY_BYTES", "200000")

from app.main import app  # noqa: E402  (import after env setup above)

AUTH_HEADERS = {"X-Internal-Token": TEST_TOKEN}


@pytest.fixture()
def client():
    return TestClient(app)


def _tiny_png_bytes(width=10, height=10) -> bytes:
    from PIL import Image

    buf = io.BytesIO()
    Image.new("RGB", (width, height), color=(200, 200, 200)).save(buf, format="PNG")
    return buf.getvalue()


# ---------------------------------------------------------------------
# Health check — unauthenticated by design (container orchestrator probe)
# ---------------------------------------------------------------------

def test_health_check_requires_no_auth(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


# ---------------------------------------------------------------------
# Authentication — every non-health route must require the internal token
# ---------------------------------------------------------------------

PROTECTED_ROUTES = [
    ("post", "/ocr/extract"),
    ("post", "/extraction/prescription"),
    ("post", "/triage/assess"),
    ("post", "/chatbot/reply"),
]


@pytest.mark.parametrize("method,path", PROTECTED_ROUTES)
def test_protected_route_rejects_missing_token(client, method, path):
    res = getattr(client, method)(path, json={})
    assert res.status_code == 401


@pytest.mark.parametrize("method,path", PROTECTED_ROUTES)
def test_protected_route_rejects_wrong_token(client, method, path):
    res = getattr(client, method)(path, json={}, headers={"X-Internal-Token": "wrong-token-value"})
    assert res.status_code == 401


def test_rejects_empty_configured_token_even_if_caller_sends_empty_too(monkeypatch, client):
    # Fails closed: if INTERNAL_SERVICE_TOKEN is unset/empty, every
    # request must be rejected, never silently allowed through.
    from app import main as main_module

    monkeypatch.setattr(main_module.settings, "INTERNAL_SERVICE_TOKEN", "")
    res = client.post("/triage/assess", json={"symptoms": []}, headers={"X-Internal-Token": ""})
    assert res.status_code == 401


# ---------------------------------------------------------------------
# Input validation — malformed / oversized / invalid-type requests
# ---------------------------------------------------------------------

def test_triage_rejects_oversized_symptom_list(client):
    res = client.post(
        "/triage/assess",
        json={"symptoms": ["fever"] * 500},  # Field(max_length=200)
        headers=AUTH_HEADERS,
    )
    assert res.status_code == 422


def test_chatbot_rejects_oversized_message(client):
    res = client.post(
        "/chatbot/reply",
        json={"message": "a" * 5000},  # Field(max_length=4000)
        headers=AUTH_HEADERS,
    )
    assert res.status_code == 422


def test_extraction_rejects_oversized_ocr_text(client):
    res = client.post(
        "/extraction/prescription",
        json={"ocr_text": "a" * 60_000, "document_type": "PRESCRIPTION"},  # max_length=50_000
        headers=AUTH_HEADERS,
    )
    assert res.status_code == 422


def test_triage_rejects_missing_required_shape(client):
    # symptoms must be a list of strings, not a bare string.
    res = client.post("/triage/assess", json={"symptoms": "fever"}, headers=AUTH_HEADERS)
    assert res.status_code == 422


def test_ocr_rejects_unsupported_content_type(client):
    res = client.post(
        "/ocr/extract",
        files={"file": ("note.txt", b"not an image", "text/plain")},
        headers=AUTH_HEADERS,
    )
    assert res.status_code == 415


def test_ocr_rejects_oversized_upload_via_content_length(client):
    # MAX_UPLOAD_SIZE_BYTES / MAX_REQUEST_BODY_BYTES are set to 200_000
    # bytes above — well under this, so the MaxBodySizeMiddleware's
    # Content-Length pre-check rejects it before any body is even read.
    big = b"\xff\xd8\xff" + (b"0" * 300_000)  # fake-JPEG-prefixed, oversized
    res = client.post(
        "/ocr/extract",
        files={"file": ("big.jpg", big, "image/jpeg")},
        headers=AUTH_HEADERS,
    )
    assert res.status_code in (413, 400)


def test_ocr_accepts_a_real_small_image_with_mock_provider(client):
    # OCR_PROVIDER=mock (set above) — exercises the full auth + size +
    # type + read pipeline without requiring the tesseract binary to be
    # installed in whatever environment runs this suite.
    res = client.post(
        "/ocr/extract",
        files={"file": ("photo.png", _tiny_png_bytes(), "image/png")},
        headers=AUTH_HEADERS,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["provider"] == "mock"
    assert "MOCK OCR OUTPUT" in body["text"]


# ---------------------------------------------------------------------
# Tesseract-specific hardening (image dimension cap) — these exercise
# TesseractOCRProvider directly rather than via OCR_PROVIDER=mock, since
# the dimension check lives in that provider, not the route.
# ---------------------------------------------------------------------

def test_tesseract_provider_rejects_malformed_image_bytes():
    # Declares image/png but isn't a real image at all — must fail
    # cleanly via ExternalProviderError (which the route turns into a
    # 502), never crash the process or hang. This is the route-level
    # behavior OCR_PROVIDER=mock can't exercise (the mock provider never
    # actually decodes the bytes), so it's tested directly against the
    # real decode path here instead.
    from app.ai.providers.tesseract import TesseractOCRProvider
    from app.core.exceptions import ExternalProviderError

    provider = TesseractOCRProvider()
    with pytest.raises(ExternalProviderError):
        provider.extract_text(file_bytes=b"this is not actually a png file" * 10, content_type="image/png")


def test_tesseract_provider_rejects_oversized_image_dimensions():
    pytest.importorskip("pytesseract")
    pytest.importorskip("PIL")
    from app.ai.providers.tesseract import TesseractOCRProvider, MAX_PIXELS
    from app.core.exceptions import ExternalProviderError
    from PIL import Image

    # A real (but absurdly oversized) image, well past MAX_PIXELS but
    # still under Pillow's own ~89.5MP DecompressionBombError default —
    # proves the app-level check (not just Pillow's generic one) fires.
    import math
    side = int(math.isqrt(MAX_PIXELS)) + 500
    buf = io.BytesIO()
    Image.new("RGB", (side, side), color=(0, 0, 0)).save(buf, format="PNG")

    provider = TesseractOCRProvider()
    with pytest.raises(ExternalProviderError, match="too large"):
        provider.extract_text(file_bytes=buf.getvalue(), content_type="image/png")


def test_tesseract_provider_rejects_corrupt_pdf():
    pytest.importorskip("pdf2image")
    from app.ai.providers.tesseract import TesseractOCRProvider
    from app.core.exceptions import ExternalProviderError

    provider = TesseractOCRProvider()
    with pytest.raises(ExternalProviderError):
        provider.extract_text(file_bytes=b"%PDF-1.4 not actually a valid pdf", content_type="application/pdf")


# ---------------------------------------------------------------------
# Provider-failure handling — a bad/unconfigured provider must fail
# cleanly (502), never crash the process or silently fabricate output.
# ---------------------------------------------------------------------

def test_unsupported_ocr_provider_name_fails_cleanly(monkeypatch, client):
    from app import config as config_module

    monkeypatch.setattr(config_module.settings, "OCR_PROVIDER", "not-a-real-provider")
    res = client.post(
        "/ocr/extract",
        files={"file": ("photo.png", _tiny_png_bytes(), "image/png")},
        headers=AUTH_HEADERS,
    )
    assert res.status_code == 502


def test_chatbot_mock_provider_never_requires_an_api_key(client):
    # AI_PROVIDER=mock (set above), AI_API_KEY unset entirely — the
    # chatbot must still work. This is the explicit requirement that
    # local/dev functionality never depends on a real provider key.
    res = client.post("/chatbot/reply", json={"message": "What are normal fasting blood sugar levels?"}, headers=AUTH_HEADERS)
    assert res.status_code == 200
    assert "reply" in res.json()


def test_triage_mock_provider_flags_emergency_keywords(client):
    res = client.post(
        "/triage/assess",
        json={"symptoms": ["chest pain", "difficulty breathing"], "vitals": {}, "history": {}},
        headers=AUTH_HEADERS,
    )
    assert res.status_code == 200
    assert res.json()["priority"] == "EMERGENCY"


# ---------------------------------------------------------------------
# Rate limiting — the in-memory per-caller limiter added in this pass
# ---------------------------------------------------------------------

def test_rate_limiter_blocks_after_configured_max(monkeypatch):
    # Rebuild the app with a tiny limit so this test doesn't need to
    # fire hundreds of requests. The app-level middleware stack is fixed
    # at app-creation time, so this constructs a fresh TestClient against
    # a fresh app instance with the limit patched first.
    import importlib

    from app import config as config_module

    monkeypatch.setattr(config_module.settings, "RATE_LIMIT_MAX_REQUESTS", 3)
    monkeypatch.setattr(config_module.settings, "RATE_LIMIT_WINDOW_SECONDS", 60)

    from app import main as main_module
    importlib.reload(main_module)
    local_client = TestClient(main_module.app)

    statuses = []
    for _ in range(5):
        res = local_client.post("/triage/assess", json={"symptoms": []}, headers=AUTH_HEADERS)
        statuses.append(res.status_code)

    assert 429 in statuses
    # Reload back to the real app/settings so later tests in this file
    # (which import `app` at module scope) aren't left against the
    # tiny-limit version.
    monkeypatch.undo()
    importlib.reload(main_module)


def test_rate_limiter_never_blocks_health_checks(monkeypatch):
    import importlib

    from app import config as config_module

    monkeypatch.setattr(config_module.settings, "RATE_LIMIT_MAX_REQUESTS", 1)
    monkeypatch.setattr(config_module.settings, "RATE_LIMIT_WINDOW_SECONDS", 60)

    from app import main as main_module
    importlib.reload(main_module)
    local_client = TestClient(main_module.app)

    for _ in range(10):
        res = local_client.get("/health")
        assert res.status_code == 200

    monkeypatch.undo()
    importlib.reload(main_module)


# ---------------------------------------------------------------------
# Docs/OpenAPI must be disabled outside explicit development mode
# ---------------------------------------------------------------------

def test_docs_disabled_when_environment_is_not_development(monkeypatch):
    import importlib

    from app import config as config_module

    monkeypatch.setattr(config_module.settings, "ENVIRONMENT", "production")
    from app import main as main_module
    importlib.reload(main_module)
    local_client = TestClient(main_module.app)

    assert local_client.get("/docs").status_code == 404
    assert local_client.get("/openapi.json").status_code == 404

    monkeypatch.undo()
    importlib.reload(main_module)
