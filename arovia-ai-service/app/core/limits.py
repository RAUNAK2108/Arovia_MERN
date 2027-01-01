"""
Request-size enforcement. Two layers, deliberately both present:

1. A fast-reject on the Content-Length header, before any body is read
   at all — cheap, but trivially bypassed by an attacker who omits
   Content-Length or lies about it (e.g. chunked transfer-encoding).
2. A hard cap enforced while actually reading the body (see
   `read_limited` below, used by the OCR upload route) — this is what
   actually protects the process memory regardless of what the client
   claims up front.

Both exist because relying on Content-Length alone is exactly the kind
of "trust the client's own accounting" mistake this audit is checking
for elsewhere (IDOR, role checks, etc.) — the same principle applies to
resource limits.
"""

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from app.config import settings


class MaxBodySizeMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        content_length = request.headers.get("content-length")
        if content_length is not None:
            try:
                declared_size = int(content_length)
            except ValueError:
                return JSONResponse(status_code=400, content={"detail": "Invalid Content-Length header."})
            if declared_size > settings.MAX_REQUEST_BODY_BYTES:
                return JSONResponse(
                    status_code=413,
                    content={"detail": f"Request body exceeds the {settings.MAX_REQUEST_BODY_BYTES} byte limit."},
                )
        return await call_next(request)


class RequestTooLargeError(Exception):
    pass


async def read_limited(upload_file, *, max_bytes: int, chunk_size: int = 1024 * 1024) -> bytes:
    """
    Reads an UploadFile's contents in bounded chunks, aborting as soon as
    the running total exceeds max_bytes — never buffers the full body
    into memory before deciding it's too large, so a request that lies
    about (or omits) Content-Length still can't force an unbounded read.
    """
    total = bytearray()
    while True:
        chunk = await upload_file.read(chunk_size)
        if not chunk:
            break
        total.extend(chunk)
        if len(total) > max_bytes:
            raise RequestTooLargeError(f"Uploaded file exceeds the {max_bytes} byte limit.")
    return bytes(total)
