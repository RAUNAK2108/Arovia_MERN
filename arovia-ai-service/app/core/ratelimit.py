"""
Minimal in-memory rate limiting for this service's own endpoints.

This service is architecturally only ever called by the Node backend
over an internal network (see main.py's module docstring), and Node
already rate-limits its own AI/OCR-triggering endpoints per
authenticated user. So this is deliberately a second, coarser layer of
defense-in-depth — not the primary control — matching the same
"don't rely exclusively on the other service" principle already applied
to request-size limits (see app/core/limits.py's docstring): a bug or
misconfiguration in Node's limiter, a compromised Node instance, or a
direct call if the network boundary is ever misconfigured, should not
be able to drive unbounded OCR/chatbot/triage load here.

A single process-local in-memory counter is enough for this service's
actual deployment shape (one or a few replicas behind Node, not a
public-facing fleet needing a shared/distributed limiter) and avoids
adding Redis as a new dependency for this otherwise-stateless service,
keeping it the "far smaller than the old monolith's config" minimal
service config.py already describes itself as.
"""

import time
from collections import defaultdict, deque

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from app.config import settings


class InMemoryRateLimiter(BaseHTTPMiddleware):
    def __init__(self, app, *, max_requests: int, window_seconds: float):
        super().__init__(app)
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        # Keyed by caller IP — the expected caller population is "the
        # Node backend container(s)", so this is really a per-caller
        # budget rather than a per-end-user one (Node already does that
        # part). deque per key so expiry is O(1) amortized rather than
        # rescanning a growing list every request.
        self._hits: dict[str, deque] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next):
        # Health checks are deliberately exempt — a container
        # orchestrator polling /health every few seconds must never be
        # the thing that trips this limiter.
        if request.url.path == "/health":
            return await call_next(request)

        key = request.client.host if request.client else "unknown"
        now = time.monotonic()
        hits = self._hits[key]
        while hits and now - hits[0] > self.window_seconds:
            hits.popleft()

        if len(hits) >= self.max_requests:
            return JSONResponse(
                status_code=429,
                content={"detail": "Too many requests to the AI/OCR service from this caller. Please slow down."},
            )

        hits.append(now)
        return await call_next(request)


def build_rate_limit_middleware_kwargs() -> dict:
    return {
        "max_requests": settings.RATE_LIMIT_MAX_REQUESTS,
        "window_seconds": settings.RATE_LIMIT_WINDOW_SECONDS,
    }
