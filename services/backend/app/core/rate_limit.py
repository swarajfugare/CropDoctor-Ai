"""Rate limiter middleware supporting both In-Memory and Redis backends.

- Single-instance dev/MVP: uses thread-safe `InMemoryRateLimiter`.
- Multi-worker production: set `REDIS_URL` to use `RedisRateLimiter`.
  On Redis outage, behavior is controlled by `RATE_LIMIT_FAIL_OPEN`:
    - True (default): log warning and allow requests.
    - False: fail closed with safe HTTP 503 (`RATE_LIMITER_UNAVAILABLE`).
"""

from __future__ import annotations

import logging
import threading
import time
from collections import defaultdict, deque
from typing import Protocol

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response

from app.core.logging import request_id_ctx

logger = logging.getLogger(__name__)


class RateLimiterBackend(Protocol):
    def allow(self, key: str) -> tuple[bool, int]: ...


class RateLimiterUnavailableError(RuntimeError):
    """Raised when a configured external rate limiter cannot be reached."""


class InMemoryRateLimiter:
    """Thread-safe per-key sliding window counter."""

    def __init__(self, max_requests: int, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str) -> tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= self.max_requests:
                retry_after = max(1, int(self.window_seconds - (now - bucket[0])))
                return False, retry_after
            bucket.append(now)
            return True, 0


class RedisRateLimiter:
    """Redis-backed fixed-window rate limiter with configurable fail-open/closed."""

    def __init__(
        self,
        redis_client,
        max_requests: int,
        window_seconds: int = 60,
        fail_open: bool = True,
    ) -> None:
        self.client = redis_client
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.fail_open = fail_open

    def allow(self, key: str) -> tuple[bool, int]:
        bucket_key = f"cropdoctor:rl:{key}:{int(time.time() // self.window_seconds)}"
        try:
            count = self.client.incr(bucket_key)
            if count == 1:
                self.client.expire(bucket_key, self.window_seconds)
            if count > self.max_requests:
                return False, self.window_seconds
            return True, 0
        except Exception as exc:
            logger.error("Redis rate limiter unavailable: %s", type(exc).__name__)
            if self.fail_open:
                return True, 0
            raise RateLimiterUnavailableError("Rate limiter backend unavailable") from exc


def build_rate_limiter(
    *,
    max_requests_per_minute: int,
    redis_url: str | None = None,
    fail_open: bool = True,
) -> RateLimiterBackend:
    if redis_url and redis_url.strip():
        try:
            import redis  # type: ignore[import-not-found]

            client = redis.from_url(redis_url.strip(), socket_connect_timeout=2, socket_timeout=2)
            return RedisRateLimiter(
                redis_client=client,
                max_requests=max_requests_per_minute,
                window_seconds=60,
                fail_open=fail_open,
            )
        except Exception as exc:
            logger.error("Failed to initialize Redis rate limiter: %s", type(exc).__name__)
            if not fail_open:
                raise RateLimiterUnavailableError("Redis rate limiter unavailable") from exc
    return InMemoryRateLimiter(max_requests=max_requests_per_minute, window_seconds=60)


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Applies per-client IP rate limiting except for lightweight health checks."""

    def __init__(
        self,
        app,
        max_requests_per_minute: int = 60,
        redis_url: str | None = None,
        fail_open: bool = True,
        limiter: RateLimiterBackend | None = None,
    ) -> None:
        super().__init__(app)
        self.limiter: RateLimiterBackend = limiter or build_rate_limiter(
            max_requests_per_minute=max_requests_per_minute,
            redis_url=redis_url,
            fail_open=fail_open,
        )

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        if request.url.path.endswith("/health"):
            return await call_next(request)

        forwarded_for = request.headers.get("x-forwarded-for")
        client_ip = (
            forwarded_for.split(",")[0].strip()
            if forwarded_for
            else (request.client.host if request.client else "unknown")
        )
        try:
            allowed, retry_after = self.limiter.allow(client_ip)
        except RateLimiterUnavailableError:
            return JSONResponse(
                status_code=503,
                content={
                    "error": {
                        "code": "RATE_LIMITER_UNAVAILABLE",
                        "message": "Service temporarily unavailable. Please try again shortly.",
                        "request_id": request_id_ctx.get(),
                    }
                },
            )
        if not allowed:
            return JSONResponse(
                status_code=429,
                headers={"Retry-After": str(retry_after)},
                content={
                    "error": {
                        "code": "RATE_LIMITED",
                        "message": "Too many requests. Please slow down and try again.",
                        "request_id": request_id_ctx.get(),
                    }
                },
            )
        return await call_next(request)
