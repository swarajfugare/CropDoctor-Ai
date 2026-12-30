"""Authentication inspection endpoint."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.v1.deps import get_profile_service
from app.core.errors import NotFoundError
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.auth import AuthMeResponse
from app.schemas.common import ErrorResponse
from app.services.profile_service import ProfileService

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.get(
    "/me",
    response_model=AuthMeResponse,
    summary="Get current authenticated user identity",
    responses={
        401: {"model": ErrorResponse, "description": "Missing, invalid, or expired JWT"},
        403: {"model": ErrorResponse, "description": "Account is inactive or suspended"},
        503: {"model": ErrorResponse, "description": "Auth or database not configured"},
    },
)
async def get_auth_me(
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
) -> AuthMeResponse:
    try:
        profile = profile_service.get_profile(current_user.user_id)
        return AuthMeResponse(
            user_id=current_user.user_id,
            email=current_user.email,
            role=profile.role,
            is_active=profile.is_active,
            preferred_language=profile.preferred_language,
            full_name=profile.full_name,
            profile_exists=True,
        )
    except NotFoundError:
        return AuthMeResponse(
            user_id=current_user.user_id,
            email=current_user.email,
            profile_exists=False,
        )
