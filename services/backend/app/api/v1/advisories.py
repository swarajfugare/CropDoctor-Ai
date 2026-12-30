"""Reviewed agricultural advisory endpoints (approved & published content only)."""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.api.v1.deps import get_advisory_repo
from app.core.errors import NotFoundError
from app.repositories.phase5_repo import AdvisoryRepository
from app.schemas.common import ErrorResponse
from app.schemas.phase5 import AdvisoryItemResponse

router = APIRouter(prefix="/advisories", tags=["Reviewed Advisories"])


@router.get(
    "",
    response_model=list[AdvisoryItemResponse],
    summary="List reviewed & approved agricultural advisories",
    description="Returns ONLY published disease knowledge with approved advisory content.",
)
def list_advisories(
    advisory_repo: Annotated[AdvisoryRepository, Depends(get_advisory_repo)],
    language: Annotated[str, Query()] = "en",
    crop_name: Annotated[str | None, Query()] = None,
):
    lang = language if language in ("en", "hi", "mr") else "en"
    return advisory_repo.list_approved(language=lang, crop_name=crop_name)


@router.get(
    "/{advisory_id}",
    response_model=AdvisoryItemResponse,
    summary="Get a single reviewed & approved advisory",
    responses={404: {"model": ErrorResponse}},
)
def get_advisory(
    advisory_id: UUID,
    advisory_repo: Annotated[AdvisoryRepository, Depends(get_advisory_repo)],
):
    item = advisory_repo.get_approved_by_id(advisory_id)
    if item is None:
        raise NotFoundError("Advisory")
    return item
