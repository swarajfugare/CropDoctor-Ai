"""Crop disease scan analysis, history, and feedback endpoints."""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status

from app.api.v1.deps import get_scan_service
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.common import ErrorResponse
from app.schemas.scan import ScanFeedbackCreate, ScanFeedbackResponse, ScanReportResponse
from app.services.scan_service import ScanService

router = APIRouter(prefix="/scans", tags=["AI Crop Scans"])


@router.post(
    "/analyze",
    response_model=ScanReportResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Analyze a crop leaf image and save scan report",
    description=(
        "Validates farm/plot/crop ownership and image quality (OpenCV). "
        "Runs the trained crop-disease classifier when weights are loaded; "
        "honestly returns `unable_to_identify_reliably` when quality fails, "
        "confidence is below threshold, or no trained model is loaded."
    ),
    responses={
        401: {"model": ErrorResponse},
        404: {"model": ErrorResponse, "description": "Farm, plot, or crop not owned by user"},
        413: {"model": ErrorResponse, "description": "Image exceeds maximum upload size"},
        415: {"model": ErrorResponse, "description": "Unsupported image MIME type"},
    },
)
async def analyze_scan(
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    scan_service: Annotated[ScanService, Depends(get_scan_service)],
    image: Annotated[UploadFile, File(...)],
    farm_id: Annotated[UUID, Form(...)],
    plot_id: Annotated[UUID | None, Form()] = None,
    crop_id: Annotated[UUID | None, Form()] = None,
    client_record_id: Annotated[UUID | None, Form()] = None,
    farmer_notes: Annotated[str | None, Form()] = None,
    language: Annotated[str, Form()] = "en",
) -> ScanReportResponse:
    image_bytes = await image.read()
    return await scan_service.analyze_and_save(
        owner_id=current_user.user_id,
        farm_id=farm_id,
        plot_id=plot_id,
        crop_id=crop_id,
        image_bytes=image_bytes,
        content_type=image.content_type or "",
        client_record_id=client_record_id,
        farmer_notes=farmer_notes,
        language=language if language in ("en", "hi", "mr") else "en",
    )


@router.get(
    "",
    response_model=list[ScanReportResponse],
    summary="List authenticated farmer's scan history",
    responses={401: {"model": ErrorResponse}},
)
async def list_scans(
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    scan_service: Annotated[ScanService, Depends(get_scan_service)],
    farm_id: Annotated[UUID | None, Query()] = None,
    plot_id: Annotated[UUID | None, Query()] = None,
    crop_id: Annotated[UUID | None, Query()] = None,
    language: Annotated[str, Query()] = "en",
) -> list[ScanReportResponse]:
    return await scan_service.list_scans(
        owner_id=current_user.user_id,
        farm_id=farm_id,
        plot_id=plot_id,
        crop_id=crop_id,
        language=language if language in ("en", "hi", "mr") else "en",
    )


@router.get(
    "/{scan_id}",
    response_model=ScanReportResponse,
    summary="Get a single owned scan report with short-lived signed image URL",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)
async def get_scan(
    scan_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    scan_service: Annotated[ScanService, Depends(get_scan_service)],
    language: str = Query(default="en"),
) -> ScanReportResponse:
    return await scan_service.get_scan(
        scan_id=scan_id,
        owner_id=current_user.user_id,
        language=language if language in ("en", "hi", "mr") else "en",
    )


@router.post(
    "/{scan_id}/feedback",
    response_model=ScanFeedbackResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit accuracy/clarity feedback on an owned scan report",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)
async def submit_scan_feedback(
    scan_id: UUID,
    payload: ScanFeedbackCreate,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    scan_service: Annotated[ScanService, Depends(get_scan_service)],
):
    return scan_service.submit_feedback(
        scan_id=scan_id,
        owner_id=current_user.user_id,
        payload=payload,
    )
