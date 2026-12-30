"""Tests for Supabase JWT verification and GET /api/v1/auth/me (mocked secret/env)."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from uuid import uuid4

import jwt
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.errors import ServiceUnavailableError, UnauthorizedError
from app.core.security import SupabaseJWTVerifier
from app.main import create_app

TEST_SECRET = "unit-test-only-hs256-secret-32-bytes-long!"


def _make_token(
    sub: str,
    exp_delta: timedelta = timedelta(minutes=30),
    aud: str = "authenticated",
    secret: str = TEST_SECRET,
) -> str:
    payload = {
        "sub": sub,
        "email": "test@example.com",
        "role": "authenticated",
        "aud": aud,
        "exp": int((datetime.now(UTC) + exp_delta).timestamp()),
    }
    return jwt.encode(payload, secret, algorithm="HS256")


def test_auth_me_returns_verified_user_and_profile(test_env):
    resp = test_env["client"].get("/api/v1/auth/me")
    assert resp.status_code == 200
    data = resp.json()
    assert data["user_id"] == str(test_env["farmer_a"].user_id)
    assert data["email"] == "farmer_a@example.com"
    assert data["role"] == "farmer"
    assert data["preferred_language"] == "mr"
    assert data["profile_exists"] is True


def test_missing_bearer_token_returns_401():
    settings = Settings(app_env="test", supabase_jwt_secret=TEST_SECRET)
    client = TestClient(create_app(settings))
    resp = client.get("/api/v1/auth/me")
    assert resp.status_code == 401
    assert resp.json()["error"]["code"] == "UNAUTHORIZED"


@pytest.mark.asyncio
async def test_verifier_accepts_valid_hs256_token():
    settings = Settings(supabase_jwt_secret=TEST_SECRET)
    verifier = SupabaseJWTVerifier(settings)
    uid = uuid4()
    token = _make_token(str(uid))
    user = await verifier.verify(token)
    assert user.user_id == uid
    assert user.email == "test@example.com"


@pytest.mark.asyncio
async def test_verifier_rejects_expired_token():
    settings = Settings(supabase_jwt_secret=TEST_SECRET)
    verifier = SupabaseJWTVerifier(settings)
    token = _make_token(str(uuid4()), exp_delta=timedelta(seconds=-5))
    with pytest.raises(UnauthorizedError, match="expired"):
        await verifier.verify(token)


@pytest.mark.asyncio
async def test_verifier_rejects_bad_signature_and_wrong_audience():
    settings = Settings(supabase_jwt_secret=TEST_SECRET)
    verifier = SupabaseJWTVerifier(settings)

    bad_sig = _make_token(str(uuid4()), secret="different-secret-key-not-matching-12345")
    with pytest.raises(UnauthorizedError):
        await verifier.verify(bad_sig)

    bad_aud = _make_token(str(uuid4()), aud="wrong-audience")
    with pytest.raises(UnauthorizedError):
        await verifier.verify(bad_aud)


@pytest.mark.asyncio
async def test_verifier_fails_closed_when_unconfigured():
    settings = Settings(supabase_jwt_secret=None, supabase_url=None, supabase_anon_key=None)
    verifier = SupabaseJWTVerifier(settings)
    with pytest.raises(ServiceUnavailableError) as exc_info:
        await verifier.verify("some.jwt.token")
    assert exc_info.value.status_code == 503
