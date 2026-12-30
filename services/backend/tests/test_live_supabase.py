"""Live Supabase integration tests.

These tests ONLY run when real Supabase credentials and a disposable test
account are configured in environment variables (never mocked):
  - DATABASE_URL
  - SUPABASE_URL
  - SUPABASE_ANON_KEY
  - TEST_USER_EMAIL
  - TEST_USER_PASSWORD

They are automatically skipped otherwise so standard offline unit tests stay
accurate and never claim live Supabase was tested.
"""

from __future__ import annotations

import os
from pathlib import Path

import httpx
import pytest
from dotenv import load_dotenv
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import create_app

_REPO_ROOT_ENV = Path(__file__).resolve().parents[3] / ".env"
if _REPO_ROOT_ENV.is_file():
    load_dotenv(_REPO_ROOT_ENV, override=False)

REQUIRED_ENV_VARS = (
    "DATABASE_URL",
    "SUPABASE_URL",
    "SUPABASE_ANON_KEY",
    "TEST_USER_EMAIL",
    "TEST_USER_PASSWORD",
)


def _is_placeholder(value: str | None) -> bool:
    if not value or not value.strip():
        return True
    lowered = value.lower()
    return "your-" in lowered or "example.com" in lowered or "change-me" in lowered


def _missing_live_config() -> list[str]:
    return [name for name in REQUIRED_ENV_VARS if _is_placeholder(os.getenv(name))]


MISSING = _missing_live_config()

pytestmark = pytest.mark.skipif(
    bool(MISSING),
    reason=f"Live Supabase integration skipped; missing/placeholder env: {', '.join(MISSING)}",
)


def _sign_in_with_supabase(supabase_url: str, anon_key: str, email: str, password: str) -> str:
    resp = httpx.post(
        f"{supabase_url.rstrip('/')}/auth/v1/token?grant_type=password",
        headers={"apikey": anon_key, "Content-Type": "application/json"},
        json={"email": email, "password": password},
        timeout=15.0,
    )
    assert resp.status_code == 200, f"Supabase sign-in failed with status {resp.status_code}"
    token = resp.json().get("access_token")
    assert token, "Supabase sign-in response missing access_token"
    return token


def test_live_supabase_end_to_end_flow():
    get_settings.cache_clear()
    settings = get_settings()
    client = TestClient(create_app(settings))

    # 1. Health reports configured status
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["database"] == "configured"
    assert health.json()["supabase_auth"] == "configured"

    # 2. Real Supabase Auth sign-in
    token = _sign_in_with_supabase(
        os.environ["SUPABASE_URL"],
        os.environ["SUPABASE_ANON_KEY"],
        os.environ["TEST_USER_EMAIL"],
        os.environ["TEST_USER_PASSWORD"],
    )
    headers = {"Authorization": f"Bearer {token}"}

    # 3. Verify /auth/me & profile
    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["profile_exists"] is True

    profile = client.get("/api/v1/profile", headers=headers)
    assert profile.status_code == 200
    original_name = profile.json()["full_name"]

    upd_profile = client.put(
        "/api/v1/profile",
        headers=headers,
        json={"full_name": f"{original_name} (LiveTest)"},
    )
    assert upd_profile.status_code == 200

    farm_id = plot_id = crop_id = None
    try:
        # 4. Farm CRUD
        farm = client.post(
            "/api/v1/farms",
            headers=headers,
            json={"name": "Live Integration Farm", "area": "1.25", "area_unit": "acre"},
        )
        assert farm.status_code == 201
        farm_id = farm.json()["id"]
        assert client.get(f"/api/v1/farms/{farm_id}", headers=headers).status_code == 200

        # 5. Plot CRUD
        plot = client.post(
            f"/api/v1/farms/{farm_id}/plots",
            headers=headers,
            json={"name": "Live Integration Plot"},
        )
        assert plot.status_code == 201
        plot_id = plot.json()["id"]

        # 6. Crop CRUD
        crop = client.post(
            f"/api/v1/plots/{plot_id}/crops",
            headers=headers,
            json={"crop_name": "Tomato", "status": "active"},
        )
        assert crop.status_code == 201
        crop_id = crop.json()["id"]
        assert client.put(
            f"/api/v1/crops/{crop_id}",
            headers=headers,
            json={"current_stage": "vegetative"},
        ).status_code == 200
    finally:
        # Clean up test records (soft-delete) and restore profile name
        if crop_id:
            client.delete(f"/api/v1/crops/{crop_id}", headers=headers)
        if plot_id:
            client.delete(f"/api/v1/plots/{plot_id}", headers=headers)
        if farm_id:
            client.delete(f"/api/v1/farms/{farm_id}", headers=headers)
        client.put("/api/v1/profile", headers=headers, json={"full_name": original_name})
