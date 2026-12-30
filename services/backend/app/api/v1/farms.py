"""Farm CRUD endpoints scoped to the authenticated farmer."""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Response, status

from app.api.v1.deps import get_farm_service
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.common import ErrorResponse
from app.schemas.farm import FarmCreate, FarmResponse, FarmUpdate
from app.services.farm_service import FarmService

router = APIRouter(prefix="/farms", tags=["Farms"])


@router.get(
    "",
    response_model=list[FarmResponse],
    summary="List authenticated farmer's farms",
    responses={401: {"model": ErrorResponse}},
)
async def list_farms(
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    farm_service: Annotated[FarmService, Depends(get_farm_service)],
):
    return farm_service.list_farms(current_user.user_id)


@router.post(
    "",
    response_model=FarmResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new farm",
    description="Owner ID is derived exclusively from the verified JWT.",
    responses={401: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def create_farm(
    payload: FarmCreate,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    farm_service: Annotated[FarmService, Depends(get_farm_service)],
):
    return farm_service.create_farm(current_user.user_id, payload)


@router.get(
    "/{farm_id}",
    response_model=FarmResponse,
    summary="Get a single owned farm",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)
async def get_farm(
    farm_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    farm_service: Annotated[FarmService, Depends(get_farm_service)],
):
    return farm_service.get_farm(farm_id, current_user.user_id)


@router.put(
    "/{farm_id}",
    response_model=FarmResponse,
    summary="Update an owned farm",
    responses={
        401: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    },
)
async def update_farm(
    farm_id: UUID,
    payload: FarmUpdate,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    farm_service: Annotated[FarmService, Depends(get_farm_service)],
):
    return farm_service.update_farm(farm_id, current_user.user_id, payload)


@router.delete(
    "/{farm_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Soft-delete an owned farm",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)
async def delete_farm(
    farm_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    farm_service: Annotated[FarmService, Depends(get_farm_service)],
) -> Response:
    farm_service.delete_farm(farm_id, current_user.user_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
