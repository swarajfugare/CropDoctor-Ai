"""Follow-up observation CRUD endpoints."""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status

from app.api.v1.deps import get_crop_repo, get_follow_up_repo
from app.core.errors import NotFoundError
from app.core.security import AuthenticatedUser, get_current_user
from app.repositories.crop_repo import CropRepository
from app.repositories.phase5_repo import FollowUpRepository
from app.schemas.common import ErrorResponse
from app.schemas.phase5 import FollowUpCreate, FollowUpResponse, FollowUpUpdate

router = APIRouter(prefix="/follow-ups", tags=["Follow-ups"])


@router.get(
    "",
    response_model=list[FollowUpResponse],
    summary="List farmer's follow-up records",
    responses={401: {"model": ErrorResponse}},
)
def list_follow_ups(
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    repo: Annotated[FollowUpRepository, Depends(get_follow_up_repo)],
    crop_id: Annotated[UUID | None, Query()] = None,
):
    return repo.list_by_owner(current_user.user_id, crop_id=crop_id)


@router.post(
    "",
    response_model=FollowUpResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a follow-up observation for an owned crop",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)
def create_follow_up(
    payload: FollowUpCreate,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    repo: Annotated[FollowUpRepository, Depends(get_follow_up_repo)],
    crop_repo: Annotated[CropRepository, Depends(get_crop_repo)],
):
    if crop_repo.get_by_id_and_owner(payload.crop_id, current_user.user_id) is None:
        raise NotFoundError("Crop")
    data = payload.model_dump()
    cid = data.pop("client_record_id", None)
    if cid is not None and hasattr(repo, "get_by_client_record_id"):
        existing = repo.get_by_client_record_id(current_user.user_id, cid)
        if existing is not None:
            return existing
    return repo.create(current_user.user_id, data)


@router.put(
    "/{follow_up_id}",
    response_model=FollowUpResponse,
    summary="Update an owned follow-up record",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)
def update_follow_up(
    follow_up_id: UUID,
    payload: FollowUpUpdate,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    repo: Annotated[FollowUpRepository, Depends(get_follow_up_repo)],
):
    item = repo.get_by_id_and_owner(follow_up_id, current_user.user_id)
    if item is None:
        raise NotFoundError("Follow-up")
    updates = payload.model_dump(exclude_unset=True)
    return item if not updates else repo.update(item, updates)


@router.delete(
    "/{follow_up_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete an owned follow-up record",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)
def delete_follow_up(
    follow_up_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    repo: Annotated[FollowUpRepository, Depends(get_follow_up_repo)],
) -> Response:
    item = repo.get_by_id_and_owner(follow_up_id, current_user.user_id)
    if item is None:
        raise NotFoundError("Follow-up")
    repo.delete(item)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
