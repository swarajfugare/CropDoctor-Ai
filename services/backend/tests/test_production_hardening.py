"""Phase 7.4.1 production hardening tests."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.rate_limit import RateLimiterUnavailableError, RedisRateLimiter
from app.main import create_app


def test_api_docs_hidden_by_default_in_production():
    prod_settings = Settings(
        app_env="production",
        cors_allowed_origins="https://app.example.com",
    )
    client = TestClient(create_app(prod_settings))
    assert client.get("/docs").status_code == 404
    assert client.get("/redoc").status_code == 404
    assert client.get("/openapi.json").status_code == 404


def test_api_docs_can_be_explicitly_enabled_in_production():
    prod_settings = Settings(
        app_env="production",
        cors_allowed_origins="https://app.example.com",
        enable_api_docs=True,
    )
    client = TestClient(create_app(prod_settings))
    assert client.get("/openapi.json").status_code == 200


def test_production_cors_rejects_wildcard_and_http():
    with pytest.raises(ValueError):
        _ = Settings(app_env="production", cors_allowed_origins="*").cors_origins_list
    with pytest.raises(ValueError):
        _ = Settings(
            app_env="production",
            cors_allowed_origins="http://app.example.com",
        ).cors_origins_list
    assert Settings(
        app_env="production",
        cors_allowed_origins="https://app.example.com,https://admin.example.com",
    ).cors_origins_list == ["https://app.example.com", "https://admin.example.com"]


def test_trusted_host_middleware_blocks_disallowed_hosts():
    settings = Settings(
        app_env="production",
        cors_allowed_origins="https://api.example.com",
        trusted_hosts="api.example.com",
    )
    client = TestClient(create_app(settings))
    assert client.get("/api/v1/health", headers={"host": "evil.example"}).status_code == 400
    assert client.get("/api/v1/health", headers={"host": "api.example.com"}).status_code == 200


class _BrokenRedis:
    def incr(self, _key: str):
        raise ConnectionError("redis down")

    def expire(self, _key: str, _ttl: int):
        raise ConnectionError("redis down")


class _WorkingRedis:
    def __init__(self) -> None:
        self.counts: dict[str, int] = {}

    def incr(self, key: str) -> int:
        self.counts[key] = self.counts.get(key, 0) + 1
        return self.counts[key]

    def expire(self, _key: str, _ttl: int) -> None:
        pass


def test_redis_rate_limiter_enforces_limit():
    limiter = RedisRateLimiter(redis_client=_WorkingRedis(), max_requests=2, window_seconds=60)
    assert limiter.allow("1.2.3.4")[0] is True
    assert limiter.allow("1.2.3.4")[0] is True
    allowed, retry = limiter.allow("1.2.3.4")
    assert allowed is False
    assert retry > 0


def test_redis_rate_limiter_fail_open_and_fail_closed():
    open_limiter = RedisRateLimiter(_BrokenRedis(), max_requests=2, fail_open=True)
    assert open_limiter.allow("1.2.3.4") == (True, 0)

    closed_limiter = RedisRateLimiter(_BrokenRedis(), max_requests=2, fail_open=False)
    with pytest.raises(RateLimiterUnavailableError):
        closed_limiter.allow("1.2.3.4")
