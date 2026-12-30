"""Tests for GET /api/v1/health."""

from __future__ import annotations


def test_health_reports_unconfigured_status_honestly(test_env):
    resp = test_env["client"].get("/api/v1/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["database"] == "not_configured"
    assert data["supabase_auth"] == "not_configured"
    assert "X-Request-ID" in resp.headers
