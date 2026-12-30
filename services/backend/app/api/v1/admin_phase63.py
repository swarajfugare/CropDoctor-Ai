"""Phase 6.3 Super Admin endpoints: Scan Review Center & Disease Knowledge Management.

All routes enforce server-side active Super Admin authorization via
`require_super_admin` and write append-only rows to `admin_audit_log` for every
human review and disease knowledge modification.

Safety rules enforced here:
- Original AI predictions (`predicted_issue`, `confidence`, `model_version`,
  `is_low_confidence`) are NEVER overwritten by human review.
- Private scan images are served ONLY via short-lived signed URLs (15 min).
- Disease entries CANNOT be published (`is_published=True`) without a reviewer
  (`reviewed_by`) recorded.
- Zero destructive delete endpoints are exposed.
"""

from datetime import UTC, date, datetime, time
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import ConflictError, NotFoundError, UnprocessableError
from app.db.models import (
    AdminAuditLog,
    Crop,
    DiseaseKnowledge,
    Farm,
    Profile,
    ScanFeedback,
    ScanReport,
)
from app.db.session import get_db
from app.schemas.common import ErrorResponse
from app.services.storage_service import SupabaseStorageService

SIGNED_URL_EXPIRY_SECONDS = 900  # 15 minutes

ReviewAction = Literal[
    "confirm_prediction",
    "correct_classification",
    "mark_inconclusive",
    "flag_poor_quality",
    "request_rescan",
]

ACTION_TO_REVIEW_STATUS: dict[str, str] = {
    "confirm_prediction": "reviewed",
    "correct_classification": "reviewed",
    "mark_inconclusive": "flagged",
    "flag_poor_quality": "flagged",
    "request_rescan": "pending_review",
}

LanguageCode = Literal["en", "hi", "mr"]


# --- Schemas ---


class AdminScanItem(BaseModel):
    id: UUID
    owner_id: UUID
    owner_name: str | None = None
    farm_id: UUID
    farm_name: str | None = None
    crop_id: UUID | None = None
    crop_name: str | None = None
    predicted_issue: str
    confidence: Decimal | None = None
    model_version: str
    is_low_confidence: bool
    review_status: str
    created_at: datetime


class PaginatedAdminScansResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[AdminScanItem]


class ScanFeedbackItem(BaseModel):
    id: UUID
    user_id: UUID
    feedback_type: str
    comment: str | None = None
    created_at: datetime


class ScanReviewHistoryItem(BaseModel):
    id: UUID
    admin_id: UUID | None = None
    action: str
    review_action: str | None = None
    original_predicted_issue: str | None = None
    reviewed_classification: str | None = None
    previous_review_status: str | None = None
    new_review_status: str | None = None
    reviewer_notes: str | None = None
    created_at: datetime


class AdminScanDetailResponse(BaseModel):
    id: UUID
    owner_id: UUID
    owner_name: str | None = None
    farm_id: UUID
    farm_name: str | None = None
    crop_id: UUID | None = None
    crop_name: str | None = None
    image_signed_url: str | None = None
    image_url_expires_in_seconds: int = SIGNED_URL_EXPIRY_SECONDS
    predicted_issue: str
    confidence: Decimal | None = None
    model_version: str
    is_low_confidence: bool
    review_status: str
    farmer_notes: str | None = None
    admin_notes: str | None = None
    inference_meta: dict = Field(default_factory=dict)
    feedback: list[ScanFeedbackItem] = Field(default_factory=list)
    review_history: list[ScanReviewHistoryItem] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class ScanReviewRequest(BaseModel):
    action: ReviewAction
    reviewed_classification: str | None = Field(default=None, max_length=200)
    reviewer_notes: str | None = Field(default=None, max_length=2000)
    expected_review_status: str | None = Field(default=None, max_length=40)


class ScanReviewResultResponse(BaseModel):
    scan_id: UUID
    original_predicted_issue: str
    reviewed_classification: str | None = None
    review_action: ReviewAction
    review_status: str
    reviewer_id: UUID
    audit_log_id: UUID
    reviewed_at: datetime


class AdminDiseaseItem(BaseModel):
    id: UUID
    crop_name: str
    disease_name: str
    symptoms: str
    prevention: str | None = None
    advisory: str | None = None
    source_url: str | None = None
    reviewed_by: str | None = None
    reviewed_at: datetime | None = None
    language: LanguageCode
    is_published: bool
    created_at: datetime
    updated_at: datetime


class PaginatedDiseasesResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[AdminDiseaseItem]


class DiseaseCreateRequest(BaseModel):
    crop_name: str = Field(min_length=1, max_length=120)
    disease_name: str = Field(min_length=1, max_length=160)
    symptoms: str = Field(min_length=1, max_length=4000)
    prevention: str | None = Field(default=None, max_length=4000)
    advisory: str | None = Field(default=None, max_length=4000)
    source_url: str | None = Field(default=None, max_length=500)
    reviewed_by: str | None = Field(default=None, max_length=160)
    language: LanguageCode = "en"
    is_published: bool = False


class DiseaseUpdateRequest(BaseModel):
    crop_name: str | None = Field(default=None, min_length=1, max_length=120)
    disease_name: str | None = Field(default=None, min_length=1, max_length=160)
    symptoms: str | None = Field(default=None, min_length=1, max_length=4000)
    prevention: str | None = Field(default=None, max_length=4000)
    advisory: str | None = Field(default=None, max_length=4000)
    source_url: str | None = Field(default=None, max_length=500)
    reviewed_by: str | None = Field(default=None, max_length=160)
    language: LanguageCode | None = None
    is_published: bool | None = None


def _to_disease_item(row: DiseaseKnowledge) -> AdminDiseaseItem:
    return AdminDiseaseItem(
        id=row.id,
        crop_name=row.crop_name,
        disease_name=row.disease_name,
        symptoms=row.symptoms,
        prevention=row.prevention,
        advisory=row.advisory,
        source_url=row.source_url,
        reviewed_by=row.reviewed_by,
        reviewed_at=row.reviewed_at,
        language=row.language,  # type: ignore[arg-type]
        is_published=row.is_published,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _record_audit(
    db: Session,
    admin_id: UUID,
    action: str,
    target_type: str,
    target_id: UUID,
    metadata: dict,
) -> AdminAuditLog:
    entry = AdminAuditLog(
        id=uuid4(),
        admin_id=admin_id,
        action=action,
        target_type=target_type,
        target_id=target_id,
        metadata_=metadata,
        created_at=datetime.now(UTC),
    )
    db.add(entry)
    return entry


def build_phase63_router(require_super_admin) -> APIRouter:
    """Build router wired to the shared `require_super_admin` dependency."""
    router = APIRouter()

    # --- Scan Review Queue ---

    @router.get(
        "/scans",
        response_model=PaginatedAdminScansResponse,
        summary="Paginated Super Admin scan review queue",
        responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}},
    )
    def list_admin_scans(
        _: Annotated[tuple, Depends(require_super_admin)],
        db: Annotated[Session, Depends(get_db)],
        review_status: Annotated[str | None, Query(max_length=40)] = None,
        crop_name: Annotated[str | None, Query(max_length=120)] = None,
        predicted_issue: Annotated[str | None, Query(max_length=160)] = None,
        q: Annotated[str | None, Query(max_length=120)] = None,
        date_from: Annotated[date | None, Query()] = None,
        date_to: Annotated[date | None, Query()] = None,
        limit: Annotated[int, Query(ge=1, le=100)] = 20,
        offset: Annotated[int, Query(ge=0)] = 0,
    ) -> PaginatedAdminScansResponse:
        if date_from and date_to and date_from > date_to:
            raise UnprocessableError("date_from must not be after date_to")

        query = db.query(ScanReport).filter(ScanReport.deleted_at.is_(None))
        if review_status and review_status.strip():
            query = query.filter(ScanReport.review_status == review_status.strip())
        if predicted_issue and predicted_issue.strip():
            query = query.filter(ScanReport.predicted_issue.ilike(f"%{predicted_issue.strip()}%"))
        if q and q.strip():
            like = f"%{q.strip()}%"
            query = query.filter(
                or_(
                    ScanReport.predicted_issue.ilike(like),
                    ScanReport.model_version.ilike(like),
                )
            )
        if date_from:
            query = query.filter(
                ScanReport.created_at >= datetime.combine(date_from, time.min, tzinfo=UTC)
            )
        if date_to:
            query = query.filter(
                ScanReport.created_at <= datetime.combine(date_to, time.max, tzinfo=UTC)
            )
        if crop_name and crop_name.strip():
            matching_crop_ids = [
                c.id
                for c in db.query(Crop)
                .filter(Crop.crop_name.ilike(f"%{crop_name.strip()}%"))
                .all()
            ]
            if not matching_crop_ids:
                return PaginatedAdminScansResponse(total=0, limit=limit, offset=offset, items=[])
            query = query.filter(ScanReport.crop_id.in_(matching_crop_ids))

        total = query.count()
        rows = query.order_by(ScanReport.created_at.desc()).offset(offset).limit(limit).all()

        items: list[AdminScanItem] = []
        for s in rows:
            owner = db.query(Profile).filter(Profile.id == s.owner_id).first()
            farm = db.query(Farm).filter(Farm.id == s.farm_id).first()
            crop = db.query(Crop).filter(Crop.id == s.crop_id).first() if s.crop_id else None
            items.append(
                AdminScanItem(
                    id=s.id,
                    owner_id=s.owner_id,
                    owner_name=owner.full_name if owner else None,
                    farm_id=s.farm_id,
                    farm_name=farm.name if farm else None,
                    crop_id=s.crop_id,
                    crop_name=crop.crop_name if crop else None,
                    predicted_issue=s.predicted_issue,
                    confidence=s.confidence,
                    model_version=s.model_version,
                    is_low_confidence=s.is_low_confidence,
                    review_status=s.review_status,
                    created_at=s.created_at,
                )
            )
        return PaginatedAdminScansResponse(total=total, limit=limit, offset=offset, items=items)

    @router.get(
        "/scans/{scan_id}",
        response_model=AdminScanDetailResponse,
        summary="Scan detail with short-lived signed image URL and review history",
        responses={
            401: {"model": ErrorResponse},
            403: {"model": ErrorResponse},
            404: {"model": ErrorResponse},
        },
    )
    async def get_admin_scan_detail(
        scan_id: UUID,
        _: Annotated[tuple, Depends(require_super_admin)],
        db: Annotated[Session, Depends(get_db)],
        settings: Annotated[Settings, Depends(get_settings)],
    ) -> AdminScanDetailResponse:
        scan = (
            db.query(ScanReport)
            .filter(ScanReport.id == scan_id, ScanReport.deleted_at.is_(None))
            .first()
        )
        if scan is None:
            raise NotFoundError("Scan report")

        owner = db.query(Profile).filter(Profile.id == scan.owner_id).first()
        farm = db.query(Farm).filter(Farm.id == scan.farm_id).first()
        crop = db.query(Crop).filter(Crop.id == scan.crop_id).first() if scan.crop_id else None
        feedback_rows = (
            db.query(ScanFeedback)
            .filter(ScanFeedback.scan_id == scan.id)
            .order_by(ScanFeedback.created_at.desc())
            .all()
        )
        audit_rows = (
            db.query(AdminAuditLog)
            .filter(
                AdminAuditLog.target_type == "scan_report",
                AdminAuditLog.target_id == scan.id,
            )
            .order_by(AdminAuditLog.created_at.desc())
            .all()
        )

        storage = SupabaseStorageService(settings)
        signed_url = await storage.create_signed_url(
            scan.image_path,
            expires_in_seconds=SIGNED_URL_EXPIRY_SECONDS,
        )

        return AdminScanDetailResponse(
            id=scan.id,
            owner_id=scan.owner_id,
            owner_name=owner.full_name if owner else None,
            farm_id=scan.farm_id,
            farm_name=farm.name if farm else None,
            crop_id=scan.crop_id,
            crop_name=crop.crop_name if crop else None,
            image_signed_url=signed_url,
            image_url_expires_in_seconds=SIGNED_URL_EXPIRY_SECONDS,
            predicted_issue=scan.predicted_issue,
            confidence=scan.confidence,
            model_version=scan.model_version,
            is_low_confidence=scan.is_low_confidence,
            review_status=scan.review_status,
            farmer_notes=scan.farmer_notes,
            admin_notes=scan.admin_notes,
            inference_meta=scan.inference_meta or {},
            feedback=[
                ScanFeedbackItem(
                    id=f.id,
                    user_id=f.user_id,
                    feedback_type=f.feedback_type,
                    comment=f.comment,
                    created_at=f.created_at,
                )
                for f in feedback_rows
            ],
            review_history=[
                ScanReviewHistoryItem(
                    id=a.id,
                    admin_id=a.admin_id,
                    action=a.action,
                    review_action=(a.metadata_ or {}).get("review_action"),
                    original_predicted_issue=(a.metadata_ or {}).get("original_predicted_issue"),
                    reviewed_classification=(a.metadata_ or {}).get("reviewed_classification"),
                    previous_review_status=(a.metadata_ or {}).get("previous_review_status"),
                    new_review_status=(a.metadata_ or {}).get("new_review_status"),
                    reviewer_notes=(a.metadata_ or {}).get("reviewer_notes"),
                    created_at=a.created_at,
                )
                for a in audit_rows
            ],
            created_at=scan.created_at,
            updated_at=scan.updated_at,
        )

    @router.post(
        "/scans/{scan_id}/review",
        response_model=ScanReviewResultResponse,
        summary="Submit an auditable human review without overwriting AI prediction",
        responses={
            401: {"model": ErrorResponse},
            403: {"model": ErrorResponse},
            404: {"model": ErrorResponse},
            409: {"model": ErrorResponse},
            422: {"model": ErrorResponse},
        },
    )
    def review_admin_scan(
        scan_id: UUID,
        payload: ScanReviewRequest,
        admin_ctx: Annotated[tuple, Depends(require_super_admin)],
        db: Annotated[Session, Depends(get_db)],
    ) -> ScanReviewResultResponse:
        user, _profile = admin_ctx
        scan = (
            db.query(ScanReport)
            .filter(ScanReport.id == scan_id, ScanReport.deleted_at.is_(None))
            .first()
        )
        if scan is None:
            raise NotFoundError("Scan report")

        if (
            payload.expected_review_status is not None
            and scan.review_status != payload.expected_review_status
        ):
            raise ConflictError(
                "Scan review status has changed since you loaded this record; refresh and retry."
            )

        classification = (payload.reviewed_classification or "").strip() or None
        if payload.action == "correct_classification" and not classification:
            raise UnprocessableError(
                "reviewed_classification is required when correcting a classification"
            )
        if payload.action == "confirm_prediction" and not classification:
            classification = scan.predicted_issue

        notes = (payload.reviewer_notes or "").strip() or None
        previous_status = scan.review_status
        new_status = ACTION_TO_REVIEW_STATUS[payload.action]

        # NEVER overwrite scan.predicted_issue, scan.confidence, or scan.model_version.
        scan.review_status = new_status
        if notes:
            scan.admin_notes = notes
        scan.updated_at = datetime.now(UTC)

        audit = _record_audit(
            db=db,
            admin_id=user.user_id,
            action=f"scan_review:{payload.action}",
            target_type="scan_report",
            target_id=scan.id,
            metadata={
                "review_action": payload.action,
                "original_predicted_issue": scan.predicted_issue,
                "reviewed_classification": classification,
                "previous_review_status": previous_status,
                "new_review_status": new_status,
                "reviewer_notes": notes,
                "model_version": scan.model_version,
            },
        )
        db.commit()

        return ScanReviewResultResponse(
            scan_id=scan.id,
            original_predicted_issue=scan.predicted_issue,
            reviewed_classification=classification,
            review_action=payload.action,
            review_status=new_status,
            reviewer_id=user.user_id,
            audit_log_id=audit.id,
            reviewed_at=audit.created_at,
        )

    # --- Disease Knowledge Management ---

    @router.get(
        "/diseases",
        response_model=PaginatedDiseasesResponse,
        summary="Paginated list of disease knowledge records",
        responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}},
    )
    def list_admin_diseases(
        _: Annotated[tuple, Depends(require_super_admin)],
        db: Annotated[Session, Depends(get_db)],
        language: Annotated[LanguageCode | None, Query()] = None,
        is_published: Annotated[bool | None, Query()] = None,
        crop_name: Annotated[str | None, Query(max_length=120)] = None,
        q: Annotated[str | None, Query(max_length=120)] = None,
        limit: Annotated[int, Query(ge=1, le=100)] = 20,
        offset: Annotated[int, Query(ge=0)] = 0,
    ) -> PaginatedDiseasesResponse:
        query = db.query(DiseaseKnowledge)
        if language is not None:
            query = query.filter(DiseaseKnowledge.language == language)
        if is_published is not None:
            query = query.filter(DiseaseKnowledge.is_published.is_(is_published))
        if crop_name and crop_name.strip():
            query = query.filter(DiseaseKnowledge.crop_name.ilike(f"%{crop_name.strip()}%"))
        if q and q.strip():
            like = f"%{q.strip()}%"
            query = query.filter(
                or_(
                    DiseaseKnowledge.crop_name.ilike(like),
                    DiseaseKnowledge.disease_name.ilike(like),
                    DiseaseKnowledge.symptoms.ilike(like),
                )
            )
        total = query.count()
        rows = (
            query.order_by(DiseaseKnowledge.updated_at.desc()).offset(offset).limit(limit).all()
        )
        return PaginatedDiseasesResponse(
            total=total,
            limit=limit,
            offset=offset,
            items=[_to_disease_item(r) for r in rows],
        )

    @router.post(
        "/diseases",
        response_model=AdminDiseaseItem,
        status_code=status.HTTP_201_CREATED,
        summary="Create a new disease knowledge entry (draft by default)",
        responses={
            401: {"model": ErrorResponse},
            403: {"model": ErrorResponse},
            409: {"model": ErrorResponse},
            422: {"model": ErrorResponse},
        },
    )
    def create_admin_disease(
        payload: DiseaseCreateRequest,
        admin_ctx: Annotated[tuple, Depends(require_super_admin)],
        db: Annotated[Session, Depends(get_db)],
    ) -> AdminDiseaseItem:
        user, _profile = admin_ctx
        reviewer = (payload.reviewed_by or "").strip() or None
        if payload.is_published and not reviewer:
            raise UnprocessableError(
                "Unreviewed disease knowledge cannot be published. Provide reviewed_by first."
            )

        now = datetime.now(UTC)
        row = DiseaseKnowledge(
            id=uuid4(),
            crop_name=payload.crop_name.strip(),
            disease_name=payload.disease_name.strip(),
            symptoms=payload.symptoms.strip(),
            prevention=(payload.prevention or "").strip() or None,
            advisory=(payload.advisory or "").strip() or None,
            source_url=(payload.source_url or "").strip() or None,
            reviewed_by=reviewer,
            reviewed_at=now if reviewer else None,
            language=payload.language,
            is_published=payload.is_published,
            created_at=now,
            updated_at=now,
        )
        db.add(row)
        _record_audit(
            db=db,
            admin_id=user.user_id,
            action="disease_knowledge:create",
            target_type="disease_knowledge",
            target_id=row.id,
            metadata={
                "crop_name": row.crop_name,
                "disease_name": row.disease_name,
                "language": row.language,
                "is_published": row.is_published,
                "reviewed_by": row.reviewed_by,
            },
        )
        try:
            db.commit()
        except IntegrityError as exc:
            db.rollback()
            raise ConflictError(
                "A disease entry with the same crop, disease name, and language already exists."
            ) from exc
        return _to_disease_item(row)

    @router.get(
        "/diseases/{disease_id}",
        response_model=AdminDiseaseItem,
        summary="Get a single disease knowledge entry",
        responses={
            401: {"model": ErrorResponse},
            403: {"model": ErrorResponse},
            404: {"model": ErrorResponse},
        },
    )
    def get_admin_disease_detail(
        disease_id: UUID,
        _: Annotated[tuple, Depends(require_super_admin)],
        db: Annotated[Session, Depends(get_db)],
    ) -> AdminDiseaseItem:
        row = db.query(DiseaseKnowledge).filter(DiseaseKnowledge.id == disease_id).first()
        if row is None:
            raise NotFoundError("Disease knowledge entry")
        return _to_disease_item(row)

    @router.put(
        "/diseases/{disease_id}",
        response_model=AdminDiseaseItem,
        summary="Update a disease knowledge entry",
        responses={
            401: {"model": ErrorResponse},
            403: {"model": ErrorResponse},
            404: {"model": ErrorResponse},
            409: {"model": ErrorResponse},
            422: {"model": ErrorResponse},
        },
    )
    def update_admin_disease(
        disease_id: UUID,
        payload: DiseaseUpdateRequest,
        admin_ctx: Annotated[tuple, Depends(require_super_admin)],
        db: Annotated[Session, Depends(get_db)],
    ) -> AdminDiseaseItem:
        user, _profile = admin_ctx
        row = db.query(DiseaseKnowledge).filter(DiseaseKnowledge.id == disease_id).first()
        if row is None:
            raise NotFoundError("Disease knowledge entry")

        updates = payload.model_dump(exclude_unset=True)
        for field in (
            "crop_name",
            "disease_name",
            "symptoms",
            "prevention",
            "advisory",
            "source_url",
            "reviewed_by",
            "language",
            "is_published",
        ):
            if field in updates:
                val = updates[field]
                if isinstance(val, str):
                    val = val.strip() or None
                setattr(row, field, val)

        if row.is_published and not row.reviewed_by:
            raise UnprocessableError(
                "Unreviewed disease knowledge cannot be published. Provide reviewed_by first."
            )

        now = datetime.now(UTC)
        if "reviewed_by" in updates and row.reviewed_by:
            row.reviewed_at = now
        row.updated_at = now

        _record_audit(
            db=db,
            admin_id=user.user_id,
            action="disease_knowledge:update",
            target_type="disease_knowledge",
            target_id=row.id,
            metadata={
                "updated_fields": sorted(updates.keys()),
                "is_published": row.is_published,
                "reviewed_by": row.reviewed_by,
                "language": row.language,
            },
        )
        try:
            db.commit()
        except IntegrityError as exc:
            db.rollback()
            raise ConflictError(
                "A disease entry with the same crop, disease name, and language already exists."
            ) from exc
        return _to_disease_item(row)

    return router
