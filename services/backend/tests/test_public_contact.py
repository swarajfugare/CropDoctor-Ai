"""Phase 6.7 tests for POST /api/v1/public/contact (all email mocked)."""

from __future__ import annotations

import smtplib
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.api.v1 import public as public_mod
from app.core.config import Settings, get_settings
from app.main import create_app


def _make_client(**setting_overrides) -> TestClient:
    public_mod._contact_hits.clear()
    defaults = dict(
        app_env="test",
        smtp_host="smtp.example.com",
        smtp_port=587,
        smtp_username="mailer",
        smtp_password="super-secret-password",
        smtp_from_email="noreply@example.com",
        contact_admin_email="admin@example.com",
        smtp_use_tls=True,
    )
    defaults.update(setting_overrides)
    settings = Settings(**defaults)
    app = create_app(settings)
    app.dependency_overrides[get_settings] = lambda: settings
    return TestClient(app)


def _valid_payload(**overrides) -> dict:
    data = {
        "name": "Ramesh Patil",
        "email": "ramesh@example.org",
        "subject": "Feedback on Marathi library",
        "message": "The Marathi layout is clear and easy to read on mobile.",
        "language": "mr",
        "website": "",
    }
    data.update(overrides)
    return data


def test_contact_valid_submission_mocked_smtp():
    client = _make_client()
    with patch("smtplib.SMTP") as mock_smtp:
        resp = client.post("/api/v1/public/contact", json=_valid_payload())
    assert resp.status_code == 202
    assert resp.json()["status"] == "sent"
    mock_smtp.return_value.__enter__.return_value.send_message.assert_called_once()


def test_contact_validation_errors():
    client = _make_client()
    r1 = client.post("/api/v1/public/contact", json=_valid_payload(email="not-an-email"))
    r2 = client.post("/api/v1/public/contact", json=_valid_payload(message="short"))
    r3 = client.post("/api/v1/public/contact", json=_valid_payload(message="x" * 4001))
    r4 = client.post("/api/v1/public/contact", json={"name": "Only Name"})
    assert (r1.status_code, r2.status_code, r3.status_code, r4.status_code) == (422, 422, 422, 422)


def test_contact_honeypot_blocks_spam():
    client = _make_client()
    with patch("smtplib.SMTP") as mock_smtp:
        resp = client.post("/api/v1/public/contact", json=_valid_payload(website="http://spam.example"))
    assert resp.status_code == 422
    mock_smtp.assert_not_called()


def test_contact_rate_limiting():
    client = _make_client()
    with patch("smtplib.SMTP"):
        for _ in range(5):
            assert client.post("/api/v1/public/contact", json=_valid_payload()).status_code == 202
        assert client.post("/api/v1/public/contact", json=_valid_payload()).status_code == 429


def test_contact_unconfigured_provider_returns_503():
    client = _make_client(smtp_host=None, smtp_from_email=None, contact_admin_email=None)
    resp = client.post("/api/v1/public/contact", json=_valid_payload())
    assert resp.status_code == 503
    assert resp.json()["error"]["code"] == "EMAIL_NOT_CONFIGURED"


def test_contact_smtp_failure_hides_secrets():
    client = _make_client()
    err = smtplib.SMTPAuthenticationError(535, b"super-secret-password")
    with patch("smtplib.SMTP", side_effect=err):
        resp = client.post("/api/v1/public/contact", json=_valid_payload())
    assert resp.status_code == 503
    assert resp.json()["error"]["code"] == "EMAIL_DELIVERY_FAILED"
    assert "super-secret-password" not in resp.text
