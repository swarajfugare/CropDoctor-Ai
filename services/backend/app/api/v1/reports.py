"""Reports & Digital Farm Health Timeline endpoints."""

from __future__ import annotations

from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.api.v1.deps import get_reports_repo, get_scan_service
from app.core.errors import AppError, NotFoundError
from app.core.security import AuthenticatedUser, get_current_user
from app.repositories.phase5_repo import ReportsRepository
from app.schemas.common import ErrorResponse
from app.schemas.phase5 import (
    CropHealthTimelineResponse,
    ExpenseReportResponse,
    ReportsOverviewResponse,
)
from app.schemas.scan import ScanReportResponse
from app.services.scan_service import ScanService

router = APIRouter(prefix="/reports", tags=["Reports & Timeline"])


def _validate_date_range(date_from: date | None, date_to: date | None) -> None:
    if date_from is not None and date_to is not None and date_to < date_from:
        raise AppError(
            status_code=422,
            code="INVALID_DATE_RANGE",
            message="End date cannot be earlier than start date.",
        )


@router.get(
    "/overview",
    response_model=ReportsOverviewResponse,
    summary="Real-time farmer reports dashboard summary",
    responses={401: {"model": ErrorResponse}},
)
def get_reports_overview(
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    reports_repo: Annotated[ReportsRepository, Depends(get_reports_repo)],
    date_from: Annotated[date | None, Query()] = None,
    date_to: Annotated[date | None, Query()] = None,
):
    _validate_date_range(date_from, date_to)
    return reports_repo.build_overview(current_user.user_id, date_from=date_from, date_to=date_to)


@router.get(
    "/scans",
    response_model=list[ScanReportResponse],
    summary="Filtered scan reports for farmer dashboard",
    responses={401: {"model": ErrorResponse}},
)
async def get_reports_scans(
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    scan_service: Annotated[ScanService, Depends(get_scan_service)],
    farm_id: Annotated[UUID | None, Query()] = None,
    plot_id: Annotated[UUID | None, Query()] = None,
    crop_id: Annotated[UUID | None, Query()] = None,
    language: Annotated[str, Query()] = "en",
):
    return await scan_service.list_scans(
        owner_id=current_user.user_id,
        farm_id=farm_id,
        plot_id=plot_id,
        crop_id=crop_id,
        language=language if language in ("en", "hi", "mr") else "en",
    )


@router.get(
    "/expenses",
    response_model=ExpenseReportResponse,
    summary="Category-wise and monthly expense summary",
    responses={401: {"model": ErrorResponse}},
)
def get_expense_report(
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    reports_repo: Annotated[ReportsRepository, Depends(get_reports_repo)],
    date_from: Annotated[date | None, Query()] = None,
    date_to: Annotated[date | None, Query()] = None,
):
    _validate_date_range(date_from, date_to)
    return reports_repo.build_expense_report(
        current_user.user_id, date_from=date_from, date_to=date_to
    )


@router.get(
    "/crop-health/{crop_id}",
    response_model=CropHealthTimelineResponse,
    summary="Chronological Digital Farm Health Timeline for an owned crop",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)
def get_crop_health_timeline(
    crop_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    reports_repo: Annotated[ReportsRepository, Depends(get_reports_repo)],
):
    timeline = reports_repo.build_crop_timeline(crop_id=crop_id, owner_id=current_user.user_id)
    if timeline is None:
        raise NotFoundError("Crop")
    return timeline
