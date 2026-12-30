"""Read-only Super Admin endpoints (Phases 6.1 & 6.2).

All endpoints enforce server-side Super Admin authorization via
`require_super_admin`, which verifies the Supabase JWT AND checks
`profiles.role == 'super_admin'` and `profiles.is_active == True`.
No destructive operations are exposed in Phases 6.1–6.2.
"""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.v1.deps import get_profile_service
from app.core.config import Settings, get_settings
from app.core.errors import ForbiddenError, NotFoundError
from app.core.security import AuthenticatedUser, ensure_super_admin, get_current_user
from app.db.models import (
    AdminAuditLog,
    AdvisoryContent,
    Crop,
    DiseaseKnowledge,
    Farm,
    Plot,
    Profile,
    ScanReport,
)
from app.db.session import get_db
from app.schemas.common import ErrorResponse
from app.services.ai_adapter import get_ai_adapter
from app.services.profile_service import ProfileService

router = APIRouter(prefix="/admin", tags=["Super Admin"])


class AdminMeResponse(BaseModel):
    user_id: UUID
    email: str | None = None
    full_name: str
    role: str
    is_active: bool


class AdminOverviewResponse(BaseModel):
    total_farmers: int
    total_farms: int
    total_plots: int
    total_crops: int
    total_scans: int
    pending_scan_reviews: int
    published_diseases: int
    approved_advisories: int
    ai_model_ready: bool
    model_version: str | None = None


class AuditLogItemResponse(BaseModel):
    id: UUID
    admin_id: UUID | None = None
    action: str
    target_type: str
    target_id: UUID | None = None
    metadata: dict
    created_at: datetime


def require_super_admin(
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
):
    profile = profile_service.get_profile(current_user.user_id)
    ensure_super_admin(role=profile.role, is_active=profile.is_active)
    if profile.role != "super_admin":
        raise ForbiddenError("Super Admin privileges are required")
    return current_user, profile


@router.get(
    "/me",
    response_model=AdminMeResponse,
    summary="Verify caller is an active Super Admin",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}},
)
def get_admin_me(
    admin_ctx: Annotated[tuple, Depends(require_super_admin)],
) -> AdminMeResponse:
    user, profile = admin_ctx
    return AdminMeResponse(
        user_id=user.user_id,
        email=user.email,
        full_name=profile.full_name,
        role=profile.role,
        is_active=profile.is_active,
    )


@router.get(
    "/overview",
    response_model=AdminOverviewResponse,
    summary="Real platform totals for the Super Admin dashboard",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}},
)
def get_admin_overview(
    _: Annotated[tuple, Depends(require_super_admin)],
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> AdminOverviewResponse:
    ai_ready = False
    model_version: str | None = None
    if settings.ai_model_dir:
        try:
            adapter = get_ai_adapter(settings)
            ai_ready = adapter.model_ready
            model_version = getattr(adapter._engine, "model_version", None) if ai_ready else None
        except Exception:
            ai_ready = False

    return AdminOverviewResponse(
        total_farmers=db.query(Profile).filter(Profile.role == "farmer").count(),
        total_farms=db.query(Farm).filter(Farm.deleted_at.is_(None)).count(),
        total_plots=db.query(Plot).filter(Plot.deleted_at.is_(None)).count(),
        total_crops=db.query(Crop).filter(Crop.deleted_at.is_(None)).count(),
        total_scans=db.query(ScanReport).filter(ScanReport.deleted_at.is_(None)).count(),
        pending_scan_reviews=(
            db.query(ScanReport)
            .filter(
                ScanReport.deleted_at.is_(None),
                ScanReport.review_status == "pending_review",
            )
            .count()
        ),
        published_diseases=(
            db.query(DiseaseKnowledge).filter(DiseaseKnowledge.is_published.is_(True)).count()
        ),
        approved_advisories=(
            db.query(AdvisoryContent).filter(AdvisoryContent.review_status == "approved").count()
        ),
        ai_model_ready=ai_ready,
        model_version=model_version,
    )


@router.get(
    "/audit-logs",
    response_model=list[AuditLogItemResponse],
    summary="Read recent append-only admin audit log entries",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}},
)
def list_audit_logs(
    _: Annotated[tuple, Depends(require_super_admin)],
    db: Annotated[Session, Depends(get_db)],
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[AuditLogItemResponse]:
    rows = db.query(AdminAuditLog).order_by(AdminAuditLog.created_at.desc()).limit(limit).all()
    return [
        AuditLogItemResponse(
            id=r.id,
            admin_id=r.admin_id,
            action=r.action,
            target_type=r.target_type,
            target_id=r.target_id,
            metadata=r.metadata_ or {},
            created_at=r.created_at,
        )
        for r in rows
    ]


# --- Phase 6.2: Read-Only Farmer & Farm Management ---


class AdminFarmerItem(BaseModel):
    id: UUID
    full_name: str
    phone: str | None = None
    preferred_language: str
    district: str | None = None
    state: str | None = None
    is_active: bool
    farm_count: int
    scan_count: int
    created_at: datetime


class PaginatedFarmersResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[AdminFarmerItem]


class AdminCropSummary(BaseModel):
    id: UUID
    plot_id: UUID
    crop_name: str
    variety: str | None = None
    sowing_date: date | None = None
    current_stage: str | None = None
    status: str


class AdminPlotSummary(BaseModel):
    id: UUID
    farm_id: UUID
    name: str
    area: Decimal | None = None
    area_unit: str
    soil_type: str | None = None
    irrigation_type: str | None = None
    crops: list[AdminCropSummary] = []


class AdminFarmSummary(BaseModel):
    id: UUID
    owner_id: UUID
    owner_name: str | None = None
    name: str
    village: str | None = None
    district: str | None = None
    state: str | None = None
    approximate_location: str | None = None
    area: Decimal | None = None
    area_unit: str
    plot_count: int
    crop_count: int
    created_at: datetime


class AdminFarmerDetailResponse(BaseModel):
    id: UUID
    full_name: str
    phone: str | None = None
    preferred_language: str
    district: str | None = None
    state: str | None = None
    is_active: bool
    created_at: datetime
    scan_count: int
    farms: list[AdminFarmSummary] = []


class PaginatedFarmsResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[AdminFarmSummary]


class AdminFarmDetailResponse(BaseModel):
    id: UUID
    owner_id: UUID
    owner_name: str | None = None
    name: str
    village: str | None = None
    district: str | None = None
    state: str | None = None
    approximate_location: str | None = None
    area: Decimal | None = None
    area_unit: str
    created_at: datetime
    plots: list[AdminPlotSummary] = []


@router.get(
    "/farmers",
    response_model=PaginatedFarmersResponse,
    summary="Paginated read-only list of farmer profiles",
    description=(
        "Searches public.profiles (full_name, phone, district, state). "
        "Email lives in auth.users."
    ),
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}},
)
def list_admin_farmers(
    _: Annotated[tuple, Depends(require_super_admin)],
    db: Annotated[Session, Depends(get_db)],
    q: Annotated[str | None, Query(max_length=120)] = None,
    is_active: Annotated[bool | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> PaginatedFarmersResponse:
    query = db.query(Profile).filter(Profile.role == "farmer")
    if is_active is not None:
        query = query.filter(Profile.is_active.is_(is_active))
    if q and q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Profile.full_name.ilike(like),
                Profile.phone.ilike(like),
                Profile.district.ilike(like),
                Profile.state.ilike(like),
            )
        )
    total = query.count()
    rows = query.order_by(Profile.created_at.desc()).offset(offset).limit(limit).all()

    items: list[AdminFarmerItem] = []
    for p in rows:
        farm_count = (
            db.query(Farm).filter(Farm.owner_id == p.id, Farm.deleted_at.is_(None)).count()
        )
        scan_count = (
            db.query(ScanReport)
            .filter(ScanReport.owner_id == p.id, ScanReport.deleted_at.is_(None))
            .count()
        )
        items.append(
            AdminFarmerItem(
                id=p.id,
                full_name=p.full_name,
                phone=p.phone,
                preferred_language=p.preferred_language,
                district=p.district,
                state=p.state,
                is_active=p.is_active,
                farm_count=farm_count,
                scan_count=scan_count,
                created_at=p.created_at,
            )
        )
    return PaginatedFarmersResponse(total=total, limit=limit, offset=offset, items=items)


@router.get(
    "/farmers/{farmer_id}",
    response_model=AdminFarmerDetailResponse,
    summary="Read-only farmer detail with farms and scan count",
    responses={
        401: {"model": ErrorResponse},
        403: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
    },
)
def get_admin_farmer_detail(
    farmer_id: UUID,
    _: Annotated[tuple, Depends(require_super_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> AdminFarmerDetailResponse:
    profile = db.query(Profile).filter(Profile.id == farmer_id, Profile.role == "farmer").first()
    if profile is None:
        raise NotFoundError("Farmer")

    farms = (
        db.query(Farm)
        .filter(Farm.owner_id == farmer_id, Farm.deleted_at.is_(None))
        .order_by(Farm.created_at.desc())
        .all()
    )
    scan_count = (
        db.query(ScanReport)
        .filter(ScanReport.owner_id == farmer_id, ScanReport.deleted_at.is_(None))
        .count()
    )
    farm_summaries: list[AdminFarmSummary] = []
    for f in farms:
        plots = db.query(Plot).filter(Plot.farm_id == f.id, Plot.deleted_at.is_(None)).all()
        plot_ids = [pl.id for pl in plots]
        crop_count = (
            db.query(Crop).filter(Crop.plot_id.in_(plot_ids), Crop.deleted_at.is_(None)).count()
            if plot_ids
            else 0
        )
        farm_summaries.append(
            AdminFarmSummary(
                id=f.id,
                owner_id=f.owner_id,
                owner_name=profile.full_name,
                name=f.name,
                village=f.village,
                district=f.district,
                state=f.state,
                approximate_location=f.approximate_location,
                area=f.area,
                area_unit=f.area_unit,
                plot_count=len(plots),
                crop_count=crop_count,
                created_at=f.created_at,
            )
        )

    return AdminFarmerDetailResponse(
        id=profile.id,
        full_name=profile.full_name,
        phone=profile.phone,
        preferred_language=profile.preferred_language,
        district=profile.district,
        state=profile.state,
        is_active=profile.is_active,
        created_at=profile.created_at,
        scan_count=scan_count,
        farms=farm_summaries,
    )


@router.get(
    "/farms",
    response_model=PaginatedFarmsResponse,
    summary="Paginated read-only list of farms",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}},
)
def list_admin_farms(
    _: Annotated[tuple, Depends(require_super_admin)],
    db: Annotated[Session, Depends(get_db)],
    q: Annotated[str | None, Query(max_length=120)] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> PaginatedFarmsResponse:
    query = db.query(Farm).filter(Farm.deleted_at.is_(None))
    if q and q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Farm.name.ilike(like),
                Farm.village.ilike(like),
                Farm.district.ilike(like),
                Farm.state.ilike(like),
            )
        )
    total = query.count()
    rows = query.order_by(Farm.created_at.desc()).offset(offset).limit(limit).all()

    items: list[AdminFarmSummary] = []
    for f in rows:
        owner = db.query(Profile).filter(Profile.id == f.owner_id).first()
        plots = db.query(Plot).filter(Plot.farm_id == f.id, Plot.deleted_at.is_(None)).all()
        plot_ids = [pl.id for pl in plots]
        crop_count = (
            db.query(Crop).filter(Crop.plot_id.in_(plot_ids), Crop.deleted_at.is_(None)).count()
            if plot_ids
            else 0
        )
        items.append(
            AdminFarmSummary(
                id=f.id,
                owner_id=f.owner_id,
                owner_name=owner.full_name if owner else None,
                name=f.name,
                village=f.village,
                district=f.district,
                state=f.state,
                approximate_location=f.approximate_location,
                area=f.area,
                area_unit=f.area_unit,
                plot_count=len(plots),
                crop_count=crop_count,
                created_at=f.created_at,
            )
        )
    return PaginatedFarmsResponse(total=total, limit=limit, offset=offset, items=items)


@router.get(
    "/farms/{farm_id}",
    response_model=AdminFarmDetailResponse,
    summary="Read-only farm detail with plots and crops",
    responses={
        401: {"model": ErrorResponse},
        403: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
    },
)
def get_admin_farm_detail(
    farm_id: UUID,
    _: Annotated[tuple, Depends(require_super_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> AdminFarmDetailResponse:
    farm = db.query(Farm).filter(Farm.id == farm_id, Farm.deleted_at.is_(None)).first()
    if farm is None:
        raise NotFoundError("Farm")
    owner = db.query(Profile).filter(Profile.id == farm.owner_id).first()
    plots = (
        db.query(Plot)
        .filter(Plot.farm_id == farm.id, Plot.deleted_at.is_(None))
        .order_by(Plot.created_at.desc())
        .all()
    )
    plot_summaries: list[AdminPlotSummary] = []
    for pl in plots:
        crops = (
            db.query(Crop)
            .filter(Crop.plot_id == pl.id, Crop.deleted_at.is_(None))
            .order_by(Crop.created_at.desc())
            .all()
        )
        plot_summaries.append(
            AdminPlotSummary(
                id=pl.id,
                farm_id=pl.farm_id,
                name=pl.name,
                area=pl.area,
                area_unit=pl.area_unit,
                soil_type=pl.soil_type,
                irrigation_type=pl.irrigation_type,
                crops=[
                    AdminCropSummary(
                        id=c.id,
                        plot_id=c.plot_id,
                        crop_name=c.crop_name,
                        variety=c.variety,
                        sowing_date=c.sowing_date,
                        current_stage=c.current_stage,
                        status=c.status,
                    )
                    for c in crops
                ],
            )
        )

    return AdminFarmDetailResponse(
        id=farm.id,
        owner_id=farm.owner_id,
        owner_name=owner.full_name if owner else None,
        name=farm.name,
        village=farm.village,
        district=farm.district,
        state=farm.state,
        approximate_location=farm.approximate_location,
        area=farm.area,
        area_unit=farm.area_unit,
        created_at=farm.created_at,
        plots=plot_summaries,
    )


# Mount Phase 6.3–6.5 admin modules
from app.api.v1.admin_phase63 import build_phase63_router  # noqa: E402
from app.api.v1.admin_phase64 import build_phase64_router  # noqa: E402
from app.api.v1.admin_phase65 import build_phase65_router  # noqa: E402

router.include_router(build_phase63_router(require_super_admin))
router.include_router(build_phase64_router(require_super_admin))
router.include_router(build_phase65_router(require_super_admin))
