"""Server-side Supabase Storage client for private crop scan images.

Uses `SUPABASE_SERVICE_ROLE_KEY` exclusively on the backend server.
Private scan images are NEVER exposed publicly — access is granted only via
short-lived signed URLs issued after verifying ownership.
"""

from __future__ import annotations

import logging

import httpx

from app.core.config import Settings

logger = logging.getLogger(__name__)


class SupabaseStorageService:
    """Uploads private scan images and creates short-lived signed URLs."""

    def __init__(self, settings: Settings) -> None:
        self.base_url = (settings.supabase_url or "").strip().rstrip("/")
        self.service_key = (settings.supabase_service_role_key or "").strip()
        self.bucket = settings.supabase_storage_bucket_scans

    @property
    def is_configured(self) -> bool:
        return bool(self.base_url and self.service_key)

    def _headers(self, content_type: str | None = None) -> dict[str, str]:
        headers = {
            "Authorization": f"Bearer {self.service_key}",
            "apikey": self.service_key,
        }
        if content_type:
            headers["Content-Type"] = content_type
        return headers

    async def upload_private_image(
        self,
        object_path: str,
        data: bytes,
        content_type: str,
    ) -> bool:
        """Upload image bytes to private bucket. Returns True on success."""
        if not self.is_configured:
            logger.warning("Supabase Storage not configured; skipping remote image upload.")
            return False

        url = f"{self.base_url}/storage/v1/object/{self.bucket}/{object_path}"
        headers = self._headers(content_type=content_type)
        headers["x-upsert"] = "true"
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(url, content=data, headers=headers)
            if resp.status_code in (200, 201):
                return True
            logger.error("Storage upload failed with status %s", resp.status_code)
            return False
        except httpx.HTTPError as exc:
            logger.error("Storage upload error: %s", type(exc).__name__)
            return False

    async def create_signed_url(
        self, object_path: str, expires_in_seconds: int = 900
    ) -> str | None:
        """Generate a short-lived signed URL (default 15 minutes) for a private scan image."""
        if not self.is_configured or not object_path:
            return None

        url = f"{self.base_url}/storage/v1/object/sign/{self.bucket}/{object_path}"
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(
                    url,
                    json={"expiresIn": expires_in_seconds},
                    headers=self._headers(content_type="application/json"),
                )
            if resp.status_code != 200:
                return None
            signed_path = resp.json().get("signedURL")
            if not signed_path:
                return None
            if signed_path.startswith("http"):
                return signed_path
            return f"{self.base_url}/storage/v1{signed_path}"
        except httpx.HTTPError:
            return None
