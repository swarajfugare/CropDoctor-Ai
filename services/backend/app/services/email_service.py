"""Provider-based SMTP email service for public website contact notifications.

Credentials are read exclusively from server-side environment variables.
Never pretends delivery succeeded when SMTP is unconfigured or fails.
"""

from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage

from app.core.config import Settings
from app.core.errors import ServiceUnavailableError

logger = logging.getLogger(__name__)


class EmailService:
    """Delivers transactional emails via configured SMTP server."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    @property
    def is_configured(self) -> bool:
        return self.settings.is_email_configured

    def send_contact_notification(
        self,
        *,
        sender_name: str,
        sender_email: str,
        subject: str,
        message: str,
        language: str,
    ) -> None:
        if not self.is_configured:
            raise ServiceUnavailableError(
                code="EMAIL_NOT_CONFIGURED",
                message="Email delivery service is not currently configured.",
            )

        msg = EmailMessage()
        msg["From"] = str(self.settings.smtp_from_email)
        msg["To"] = str(self.settings.contact_admin_email)
        msg["Reply-To"] = sender_email
        msg["Subject"] = f"[CropDoctor AI Contact] {subject}"
        msg.set_content(
            f"Name: {sender_name}\n"
            f"Email: {sender_email}\n"
            f"Language: {language}\n"
            f"Subject: {subject}\n\n"
            f"{message}\n"
        )

        try:
            with smtplib.SMTP(
                host=str(self.settings.smtp_host),
                port=self.settings.smtp_port,
                timeout=15,
            ) as smtp:
                if self.settings.smtp_use_tls:
                    smtp.starttls()
                if self.settings.smtp_username and self.settings.smtp_password:
                    smtp.login(self.settings.smtp_username, self.settings.smtp_password)
                smtp.send_message(msg)
        except (smtplib.SMTPException, OSError) as exc:
            logger.error("Contact email delivery failed: %s", type(exc).__name__)
            raise ServiceUnavailableError(
                code="EMAIL_DELIVERY_FAILED",
                message="Unable to deliver your message right now. Please try again later.",
            ) from exc


def get_email_service(settings: Settings) -> EmailService:
    return EmailService(settings)
