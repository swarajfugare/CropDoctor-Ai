"""Phase 6.4 Super Admin endpoints: Agricultural Advisory Management Center.

Uses the existing `public.advisory_content` schema without migrations:
  - `id`, `disease_id`, `language` ('en'|'hi'|'mr'), `title`, `content`,
    `safety_note`, `region`, `review_status` ('draft'|'under_review'|'approved'|'archived'),
    `created_at`, `updated_at`.

Workflow guardrails:
  - Farmers only see advisories where `review_status == 'approved'` AND the linked
    `disease_knowledge.is_published == True`.
  - New advisories start as `draft` (or `under_review`); creating directly as
    `approved` is rejected with 422.
  - Transitioning directly from `draft` to `approved` is rejected with 422;
    content must pass through `under_review` first.
  - Every create, edit, and status transition writes an append-only row to
    `admin_audit_log`.
  - No DELETE endpoint is exposed in Phase 6.4.
"""

from datetime import UTC, datetime
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.errors import NotFoundError, UnprocessableError
from app.db.models import AdminAuditLog, AdvisoryContent, DiseaseKnowledge
from app.db.session import get_db
from app.schemas.common import ErrorResponse

LanguageCode = Literal["en", "hi", "mr"]
AdvisoryStatus = Literal["draft", "under_review", "approved", "archived"]

ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "draft": {"draft", "under_review", "archived"},
    "under_review": {"under_review", "draft", "approved", "archived"},
    "approved": {"approved", "draft", "under_review", "archived"},
    "archived": {"archived", "draft"},
}


class AdvisoryAuditItem(BaseModel):
    id: UUID
    admin_id: UUID | None = None
    action: str
    previous_review_status: str | None = None
    new_review_status: str | None = None
    updated_fields: list[str] = Field(default_factory=list)
    created_at: datetime


class AdminAdvisoryItem(BaseModel):
    id: UUID
    disease_id: UUID
    crop_name: str | None = None
    disease_name: str | None = None
    disease_is_published: bool = False
    language: LanguageCode
    title: str
    content: str
    safety_note: str | None = None
    region: str | None = None
    review_status: AdvisoryStatus
    is_visible_to_farmers: bool = False
    created_at: datetime
    updated_at: datetime


class AdminAdvisoryDetailResponse(AdminAdvisoryItem):
    audit_history: list[AdvisoryAuditItem] = Field(default_factory=list)


class PaginatedAdvisoriesResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[AdminAdvisoryItem]


class AdvisoryCreateRequest(BaseModel):
    disease_id: UUID
    language: LanguageCode = "en"
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1, max_length=6000)
    safety_note: str | None = Field(default=None, max_length=2000)
    region: str | None = Field(default=None, max_length=120)
    review_status: AdvisoryStatus = "draft"


class AdvisoryUpdateRequest(BaseModel):
    disease_id: UUID | None = None
    language: LanguageCode | None = None
    title: str | None = Field(default=None, min_length=1, max_length=200)
    content: str | None = Field(default=None, min_length=1, max_length=6000)
    safety_note: str | None = Field(default=None, max_length=2000)
    region: str | None = Field(default=None, max_length=120)
    review_status: AdvisoryStatus | None = None


def _to_item(row: AdvisoryContent, disease: DiseaseKnowledge | None) -> AdminAdvisoryItem:
    disease_pub = bool(disease.is_published) if disease else False
    return AdminAdvisoryItem(
        id=row.id,
        disease_id=row.disease_id,
        crop_name=disease.crop_name if disease else None,
        disease_name=disease.disease_name if disease else None,
        disease_is_published=disease_pub,
        language=row.language,  # type: ignore[arg-type]
        title=row.title,
        content=row.content,
        safety_note=row.safety_note,
        region=row.region,
        review_status=row.review_status,  # type: ignore[arg-type]
        is_visible_to_farmers=(row.review_status == "approved" and disease_pub),
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _record_audit(
    db: Session,
    admin_id: UUID,
    action: str,
    target_id: UUID,
    metadata: dict,
) -> AdminAuditLog:
    entry = AdminAuditLog(
        id=uuid4(),
        admin_id=admin_id,
        action=action,
        target_type="advisory_content",
        target_id=target_id,
        metadata_=metadata,
        created_at=datetime.now(UTC),
    )
    db.add(entry)
    return entry


def build_phase64_router(require_super_admin) -> APIRouter:
    """Build advisory management router wired to `require_super_admin`."""
    router = APIRouter()

    @router.get(
        "/advisories",
        response_model=PaginatedAdvisoriesResponse,
        summary="Paginated list of agricultural advisories",
        responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}},
    )
    def list_admin_advisories(
        _: Annotated[tuple, Depends(require_super_admin)],
        db: Annotated[Session, Depends(get_db)],
        language: Annotated[LanguageCode | None, Query()] = None,
        review_status: Annotated[AdvisoryStatus | None, Query()] = None,
        disease_id: Annotated[UUID | None, Query()] = None,
        crop_name: Annotated[str | None, Query(max_length=120)] = None,
        q: Annotated[str | None, Query(max_length=120)] = None,
        limit: Annotated[int, Query(ge=1, le=100)] = 20,
        offset: Annotated[int, Query(ge=0)] = 0,
    ) -> PaginatedAdvisoriesResponse:
        query = db.query(AdvisoryContent)
        if language is not None:
            query = query.filter(AdvisoryContent.language == language)
        if review_status is not None:
            query = query.filter(AdvisoryContent.review_status == review_status)
        if disease_id is not None:
            query = query.filter(AdvisoryContent.disease_id == disease_id)
        if q and q.strip():
            like = f"%{q.strip()}%"
            query = query.filter(
                or_(
                    AdvisoryContent.title.ilike(like),
                    AdvisoryContent.content.ilike(like),
                    AdvisoryContent.region.ilike(like),
                )
            )
        if crop_name and crop_name.strip():
            matching_ids = [
                d.id
                for d in db.query(DiseaseKnowledge)
                .filter(DiseaseKnowledge.crop_name.ilike(f"%{crop_name.strip()}%"))
                .all()
            ]
            if not matching_ids:
                return PaginatedAdvisoriesResponse(total=0, limit=limit, offset=offset, items=[])
            query = query.filter(AdvisoryContent.disease_id.in_(matching_ids))

        total = query.count()
        rows = query.order_by(AdvisoryContent.updated_at.desc()).offset(offset).limit(limit).all()

        items: list[AdminAdvisoryItem] = []
        for row in rows:
            disease = (
                db.query(DiseaseKnowledge)
                .filter(DiseaseKnowledge.id == row.disease_id)
                .first()
            )
            items.append(_to_item(row, disease))
        return PaginatedAdvisoriesResponse(total=total, limit=limit, offset=offset, items=items)

    @router.post(
        "/advisories",
        response_model=AdminAdvisoryItem,
        status_code=status.HTTP_201_CREATED,
        summary="Create a new agricultural advisory (draft by default)",
        responses={
            401: {"model": ErrorResponse},
            403: {"model": ErrorResponse},
            404: {"model": ErrorResponse},
            422: {"model": ErrorResponse},
        },
    )
    def create_admin_advisory(
        payload: AdvisoryCreateRequest,
        admin_ctx: Annotated[tuple, Depends(require_super_admin)],
        db: Annotated[Session, Depends(get_db)],
    ) -> AdminAdvisoryItem:
        user, _profile = admin_ctx
        if payload.review_status == "approved":
            raise UnprocessableError(
                "New advisories cannot be created directly as approved. Save as draft or "
                "under_review first."
            )
        disease = (
            db.query(DiseaseKnowledge).filter(DiseaseKnowledge.id == payload.disease_id).first()
        )
        if disease is None:
            raise NotFoundError("Disease knowledge entry")

        now = datetime.now(UTC)
        row = AdvisoryContent(
            id=uuid4(),
            disease_id=payload.disease_id,
            language=payload.language,
            title=payload.title.strip(),
            content=payload.content.strip(),
            safety_note=(payload.safety_note or "").strip() or None,
            region=(payload.region or "").strip() or None,
            review_status=payload.review_status,
            created_at=now,
            updated_at=now,
        )
        db.add(row)
        _record_audit(
            db=db,
            admin_id=user.user_id,
            action="advisory_content:create",
            target_id=row.id,
            metadata={
                "disease_id": str(row.disease_id),
                "language": row.language,
                "previous_review_status": None,
                "new_review_status": row.review_status,
                "updated_fields": ["disease_id", "language", "title", "content", "review_status"],
            },
        )
        db.commit()
        return _to_item(row, disease)

    @router.get(
        "/advisories/{advisory_id}",
        response_model=AdminAdvisoryDetailResponse,
        summary="Get a single advisory with linked disease info and audit history",
        responses={
            401: {"model": ErrorResponse},
            403: {"model": ErrorResponse},
            404: {"model": ErrorResponse},
        },
    )
    def get_admin_advisory_detail(
        advisory_id: UUID,
        _: Annotated[tuple, Depends(require_super_admin)],
        db: Annotated[Session, Depends(get_db)],
    ) -> AdminAdvisoryDetailResponse:
        row = db.query(AdvisoryContent).filter(AdvisoryContent.id == advisory_id).first()
        if row is None:
            raise NotFoundError("Advisory")
        disease = (
            db.query(DiseaseKnowledge).filter(DiseaseKnowledge.id == row.disease_id).first()
        )
        audit_rows = (
            db.query(AdminAuditLog)
            .filter(
                AdminAuditLog.target_type == "advisory_content",
                AdminAuditLog.target_id == row.id,
            )
            .order_by(AdminAuditLog.created_at.desc())
            .all()
        )
        base = _to_item(row, disease)
        return AdminAdvisoryDetailResponse(
            **base.model_dump(),
            audit_history=[
                AdvisoryAuditItem(
                    id=a.id,
                    admin_id=a.admin_id,
                    action=a.action,
                    previous_review_status=(a.metadata_ or {}).get("previous_review_status"),
                    new_review_status=(a.metadata_ or {}).get("new_review_status"),
                    updated_fields=(a.metadata_ or {}).get("updated_fields", []),
                    created_at=a.created_at,
                )
                for a in audit_rows
            ],
        )

    @router.put(
        "/advisories/{advisory_id}",
        response_model=AdminAdvisoryItem,
        summary="Update an advisory or transition its review status",
        responses={
            401: {"model": ErrorResponse},
            403: {"model": ErrorResponse},
            404: {"model": ErrorResponse},
            422: {"model": ErrorResponse},
        },
    )
    def update_admin_advisory(
        advisory_id: UUID,
        payload: AdvisoryUpdateRequest,
        admin_ctx: Annotated[tuple, Depends(require_super_admin)],
        db: Annotated[Session, Depends(get_db)],
    ) -> AdminAdvisoryItem:
        user, _profile = admin_ctx
        row = db.query(AdvisoryContent).filter(AdvisoryContent.id == advisory_id).first()
        if row is None:
            raise NotFoundError("Advisory")

        updates = payload.model_dump(exclude_unset=True)
        previous_status = row.review_status
        new_status = updates.get("review_status", previous_status)

        if new_status not in ALLOWED_TRANSITIONS.get(previous_status, set()):
            raise UnprocessableError(
                f"Cannot transition advisory directly from '{previous_status}' to '{new_status}'. "
                "Move it to 'under_review' before approving."
            )

        if "disease_id" in updates and updates["disease_id"] is not None:
            disease = (
                db.query(DiseaseKnowledge)
                .filter(DiseaseKnowledge.id == updates["disease_id"])
                .first()
            )
            if disease is None:
                raise NotFoundError("Disease knowledge entry")
            row.disease_id = updates["disease_id"]
        else:
            disease = (
                db.query(DiseaseKnowledge).filter(DiseaseKnowledge.id == row.disease_id).first()
            )

        for field in ("language", "title", "content", "safety_note", "region", "review_status"):
            if field in updates:
                val = updates[field]
                if isinstance(val, str):
                    val = val.strip() or None
                setattr(row, field, val)

        row.updated_at = datetime.now(UTC)

        action_name = (
            f"advisory_content:status_{row.review_status}"
            if row.review_status != previous_status
            else "advisory_content:update"
        )
        _record_audit(
            db=db,
            admin_id=user.user_id,
            action=action_name,
            target_id=row.id,
            metadata={
                "disease_id": str(row.disease_id),
                "language": row.language,
                "previous_review_status": previous_status,
                "new_review_status": row.review_status,
                "updated_fields": sorted(updates.keys()),
            },
        )
        db.commit()
        return _to_item(row, disease)

    return router
