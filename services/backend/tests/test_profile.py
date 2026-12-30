"""Tests for GET/PUT /api/v1/profile (using mocked in-memory repositories)."""

from __future__ import annotations


def test_get_and_update_profile(test_env):
    client = test_env["client"]
    resp = client.get("/api/v1/profile")
    assert resp.status_code == 200
    assert resp.json()["full_name"] == "Farmer A"

    update = client.put(
        "/api/v1/profile",
        json={"full_name": "Updated Farmer A", "preferred_language": "hi", "district": "Satara"},
    )
    assert update.status_code == 200
    data = update.json()
    assert data["full_name"] == "Updated Farmer A"
    assert data["preferred_language"] == "hi"
    assert data["district"] == "Satara"
    assert data["role"] == "farmer"


def test_profile_rejects_role_escalation(test_env):
    resp = test_env["client"].put("/api/v1/profile", json={"role": "super_admin"})
    assert resp.status_code == 422
    assert resp.json()["error"]["code"] == "VALIDATION_ERROR"


def test_inactive_profile_is_forbidden(test_env):
    uid = test_env["farmer_a"].user_id
    test_env["profile_repo"].items[uid].is_active = False
    resp = test_env["client"].get("/api/v1/profile")
    assert resp.status_code == 403
    assert resp.json()["error"]["code"] == "FORBIDDEN"
