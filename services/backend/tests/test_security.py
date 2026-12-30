"""Tests for input validation, rate limiting, and admin guard."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.errors import ForbiddenError
from app.core.security import ensure_super_admin
from app.main import create_app


def test_invalid_uuid_and_negative_area_rejected(test_env):
    client = test_env["client"]
    assert client.get("/api/v1/farms/not-a-uuid").status_code == 422
    assert client.post("/api/v1/farms", json={"name": "Bad Area", "area": -5}).status_code == 422
    assert client.put("/api/v1/profile", json={"preferred_language": "fr"}).status_code == 422


def test_rate_limiter_returns_429_when_exceeded():
    settings = Settings(app_env="test", rate_limit_per_minute=2, supabase_jwt_secret="s" * 32)
    client = TestClient(create_app(settings))
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/auth/me").status_code == 401
    limited = client.get("/api/v1/auth/me")
    assert limited.status_code == 429
    assert limited.json()["error"]["code"] == "RATE_LIMITED"
    # Health endpoint stays exempt from rate limiting
    assert client.get("/api/v1/health").status_code == 200


def test_ensure_super_admin_guard():
    ensure_super_admin(role="super_admin", is_active=True)
    with pytest.raises(ForbiddenError):
        ensure_super_admin(role="farmer", is_active=True)
    with pytest.raises(ForbiddenError):
        ensure_super_admin(role="super_admin", is_active=False)
