"""Farmer profile endpoints."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.v1.deps import get_profile_service
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.common import ErrorResponse
from app.schemas.profile import ProfileResponse, ProfileUpdate
from app.services.profile_service import ProfileService

router = APIRouter(prefix="/profile", tags=["Farmer Profile"])


@router.get(
    "",
    response_model=ProfileResponse,
    summary="Get authenticated farmer's profile",
    responses={
        401: {"model": ErrorResponse, "description": "Authentication required"},
        403: {"model": ErrorResponse, "description": "Account is inactive or suspended"},
        404: {"model": ErrorResponse, "description": "Profile not found"},
    },
)
async def get_my_profile(
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
):
    return profile_service.get_profile(current_user.user_id)


@router.put(
    "",
    response_model=ProfileResponse,
    summary="Update authenticated farmer's profile",
    description=(
        "Only editable profile fields are accepted. "
        "Role and active status cannot be changed."
    ),
    responses={
        401: {"model": ErrorResponse, "description": "Authentication required"},
        403: {"model": ErrorResponse, "description": "Account is inactive or suspended"},
        404: {"model": ErrorResponse, "description": "Profile not found"},
        422: {"model": ErrorResponse, "description": "Invalid or forbidden field in request body"},
    },
)
async def update_my_profile(
    payload: ProfileUpdate,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
):
    return profile_service.update_profile(current_user.user_id, payload)
