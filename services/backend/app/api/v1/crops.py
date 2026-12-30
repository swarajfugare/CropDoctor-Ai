"""Crop endpoints with strict parent plot and crop ownership checks."""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Response, status

from app.api.v1.deps import get_crop_service
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.common import ErrorResponse
from app.schemas.crop import CropCreate, CropResponse, CropUpdate
from app.services.crop_service import CropService

router = APIRouter(tags=["Crops"])


@router.get(
    "/plots/{plot_id}/crops",
    response_model=list[CropResponse],
    summary="List crops belonging to an owned plot",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)
async def list_crops(
    plot_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    crop_service: Annotated[CropService, Depends(get_crop_service)],
):
    return crop_service.list_crops_for_plot(plot_id, current_user.user_id)


@router.post(
    "/plots/{plot_id}/crops",
    response_model=CropResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a crop under an owned plot",
    responses={
        401: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    },
)
async def create_crop(
    plot_id: UUID,
    payload: CropCreate,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    crop_service: Annotated[CropService, Depends(get_crop_service)],
):
    return crop_service.create_crop(plot_id, current_user.user_id, payload)


@router.put(
    "/crops/{crop_id}",
    response_model=CropResponse,
    summary="Update an owned crop",
    responses={
        401: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    },
)
async def update_crop(
    crop_id: UUID,
    payload: CropUpdate,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    crop_service: Annotated[CropService, Depends(get_crop_service)],
):
    return crop_service.update_crop(crop_id, current_user.user_id, payload)


@router.delete(
    "/crops/{crop_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Soft-delete an owned crop",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)
async def delete_crop(
    crop_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    crop_service: Annotated[CropService, Depends(get_crop_service)],
) -> Response:
    crop_service.delete_crop(crop_id, current_user.user_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
