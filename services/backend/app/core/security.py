"""Supabase Auth JWT verification and FastAPI authentication dependencies.

No fake authentication is implemented:
- If `SUPABASE_JWT_SECRET` is set, access tokens are verified locally with HS256
  (signature, expiration, audience, and UUID `sub`).
- Otherwise, if `SUPABASE_URL` and `SUPABASE_ANON_KEY` are set, tokens are
  verified directly against Supabase Auth's `/auth/v1/user` endpoint.
- If neither is configured, protected endpoints fail closed with 503.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Annotated
from uuid import UUID

import httpx
import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError

from app.core.config import Settings, get_settings
from app.core.errors import ForbiddenError, ServiceUnavailableError, UnauthorizedError

bearer_scheme = HTTPBearer(auto_error=False, description="Supabase Auth access JWT")


@dataclass(frozen=True)
class AuthenticatedUser:
    """Verified identity extracted from a validated Supabase Auth JWT."""

    user_id: UUID
    email: str | None
    role_claim: str | None


class SupabaseJWTVerifier:
    """Verifies Supabase access tokens securely using configured credentials."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    async def verify(self, token: str) -> AuthenticatedUser:
        if not token or not token.strip():
            raise UnauthorizedError("Missing authentication token")

        jwt_secret = (self.settings.supabase_jwt_secret or "").strip()
        supabase_url = (self.settings.supabase_url or "").strip().rstrip("/")
        anon_key = (self.settings.supabase_anon_key or "").strip()

        # Inspect only the algorithm header to select the right verifier
        # (no claims are trusted until cryptographic or remote verification succeeds).
        alg: str | None = None
        try:
            alg = jwt.get_unverified_header(token).get("alg")
        except InvalidTokenError:
            alg = None

        if alg == "HS256" and jwt_secret:
            return self._verify_hs256(token, jwt_secret)

        if supabase_url and anon_key:
            return await self._verify_remote(token, supabase_url, anon_key)

        if jwt_secret:
            return self._verify_hs256(token, jwt_secret)

        raise ServiceUnavailableError(
            code="AUTH_NOT_CONFIGURED",
            message=(
                "Supabase authentication is not configured on this server. "
                "Set SUPABASE_JWT_SECRET or SUPABASE_URL + SUPABASE_ANON_KEY."
            ),
        )

    def _verify_hs256(self, token: str, secret: str) -> AuthenticatedUser:
        try:
            payload = jwt.decode(
                token,
                secret,
                algorithms=["HS256"],
                audience=self.settings.supabase_jwt_audience,
                options={"require": ["exp", "sub"]},
            )
        except jwt.ExpiredSignatureError as exc:
            raise UnauthorizedError("Authentication token has expired") from exc
        except InvalidTokenError as exc:
            raise UnauthorizedError("Invalid authentication token") from exc

        sub = payload.get("sub")
        try:
            user_id = UUID(str(sub))
        except (TypeError, ValueError) as exc:
            raise UnauthorizedError("Invalid user identifier in token") from exc

        return AuthenticatedUser(
            user_id=user_id,
            email=payload.get("email"),
            role_claim=payload.get("role"),
        )

    async def _verify_remote(
        self,
        token: str,
        supabase_url: str,
        anon_key: str,
    ) -> AuthenticatedUser:
        endpoint = f"{supabase_url}/auth/v1/user"
        headers = {
            "Authorization": f"Bearer {token}",
            "apikey": anon_key,
        }
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.get(endpoint, headers=headers)
        except httpx.HTTPError as exc:
            raise ServiceUnavailableError(
                code="AUTH_PROVIDER_UNAVAILABLE",
                message="Unable to reach Supabase Auth to verify token",
            ) from exc

        if response.status_code in (401, 403):
            raise UnauthorizedError("Invalid or expired authentication token")
        if response.status_code != 200:
            raise ServiceUnavailableError(
                code="AUTH_PROVIDER_ERROR",
                message="Authentication verification failed unexpectedly",
            )

        data = response.json()
        try:
            user_id = UUID(str(data.get("id")))
        except (TypeError, ValueError) as exc:
            raise UnauthorizedError("Invalid user response from auth provider") from exc

        return AuthenticatedUser(
            user_id=user_id,
            email=data.get("email"),
            role_claim=data.get("role"),
        )


def get_jwt_verifier(
    settings: Annotated[Settings, Depends(get_settings)],
) -> SupabaseJWTVerifier:
    return SupabaseJWTVerifier(settings)


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    verifier: Annotated[SupabaseJWTVerifier, Depends(get_jwt_verifier)],
) -> AuthenticatedUser:
    """FastAPI dependency returning the verified caller derived from the Bearer JWT."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise UnauthorizedError("Bearer authentication token is required")
    return await verifier.verify(credentials.credentials)


def ensure_super_admin(role: str, is_active: bool) -> None:
    """Server-side guard for future admin-only operations."""
    if not is_active:
        raise ForbiddenError("Account is inactive or suspended")
    if role != "super_admin":
        raise ForbiddenError("Super Admin privileges are required")
