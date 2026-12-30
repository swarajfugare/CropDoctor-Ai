"""Phase 6.5 Super Admin endpoints: Educational Blog & Content Management.

Aligned with the existing `public.blog_posts` schema (zero migrations):
  - `id`, `slug`, `language` ('en'|'hi'|'mr'), `title`, `summary`, `body`,
    `cover_image`, `status` ('draft'|'published'|'archived'), `published_at`,
    `seo_title`, `meta_description`, `created_at`, `updated_at`.
  - `UNIQUE (slug, language)`.

Note: `public.blog_posts` has no category, crop_id, or author_id columns.
Reviewer/actor identity is tracked in the append-only `admin_audit_log`.
No DELETE endpoint is exposed in Phase 6.5.
"""

import re
from datetime import UTC, datetime
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ConflictError, NotFoundError, UnprocessableError
from app.db.models import AdminAuditLog, BlogPost
from app.db.session import get_db
from app.schemas.common import ErrorResponse

LanguageCode = Literal["en", "hi", "mr"]
BlogStatus = Literal["draft", "published", "archived"]

SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


class BlogAuditItem(BaseModel):
    id: UUID
    admin_id: UUID | None = None
    action: str
    previous_status: str | None = None
    new_status: str | None = None
    updated_fields: list[str] = Field(default_factory=list)
    created_at: datetime


class AdminBlogItem(BaseModel):
    id: UUID
    slug: str
    language: LanguageCode
    title: str
    summary: str | None = None
    body: str
    cover_image: str | None = None
    status: BlogStatus
    published_at: datetime | None = None
    seo_title: str | None = None
    meta_description: str | None = None
    created_at: datetime
    updated_at: datetime


class AdminBlogDetailResponse(AdminBlogItem):
    audit_history: list[BlogAuditItem] = Field(default_factory=list)


class PaginatedBlogsResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[AdminBlogItem]


class BlogCreateRequest(BaseModel):
    slug: str = Field(min_length=2, max_length=160)
    language: LanguageCode = "en"
    title: str = Field(min_length=1, max_length=200)
    summary: str | None = Field(default=None, max_length=600)
    body: str = Field(min_length=1, max_length=30000)
    cover_image: str | None = Field(default=None, max_length=500)
    status: BlogStatus = "draft"
    seo_title: str | None = Field(default=None, max_length=160)
    meta_description: str | None = Field(default=None, max_length=320)


class BlogUpdateRequest(BaseModel):
    slug: str | None = Field(default=None, min_length=2, max_length=160)
    language: LanguageCode | None = None
    title: str | None = Field(default=None, min_length=1, max_length=200)
    summary: str | None = Field(default=None, max_length=600)
    body: str | None = Field(default=None, min_length=1, max_length=30000)
    cover_image: str | None = Field(default=None, max_length=500)
    status: BlogStatus | None = None
    seo_title: str | None = Field(default=None, max_length=160)
    meta_description: str | None = Field(default=None, max_length=320)


def _normalize_slug(raw: str) -> str:
    slug = raw.strip().lower()
    if not SLUG_RE.match(slug):
        raise UnprocessableError(
            "slug must contain lowercase letters, numbers, and single hyphens only"
        )
    return slug


def _to_item(row: BlogPost) -> AdminBlogItem:
    return AdminBlogItem(
        id=row.id,
        slug=row.slug,
        language=row.language,  # type: ignore[arg-type]
        title=row.title,
        summary=row.summary,
        body=row.body,
        cover_image=row.cover_image,
        status=row.status,  # type: ignore[arg-type]
        published_at=row.published_at,
        seo_title=row.seo_title,
        meta_description=row.meta_description,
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
        target_type="blog_post",
        target_id=target_id,
        metadata_=metadata,
        created_at=datetime.now(UTC),
    )
    db.add(entry)
    return entry


def build_phase65_router(require_super_admin) -> APIRouter:
    """Build blog & content management router wired to `require_super_admin`."""
    router = APIRouter()

    @router.get(
        "/blogs",
        response_model=PaginatedBlogsResponse,
        summary="Paginated list of educational blog posts",
        responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}},
    )
    def list_admin_blogs(
        _: Annotated[tuple, Depends(require_super_admin)],
        db: Annotated[Session, Depends(get_db)],
        language: Annotated[LanguageCode | None, Query()] = None,
        status_filter: Annotated[BlogStatus | None, Query(alias="status")] = None,
        q: Annotated[str | None, Query(max_length=120)] = None,
        limit: Annotated[int, Query(ge=1, le=100)] = 20,
        offset: Annotated[int, Query(ge=0)] = 0,
    ) -> PaginatedBlogsResponse:
        query = db.query(BlogPost)
        if language is not None:
            query = query.filter(BlogPost.language == language)
        if status_filter is not None:
            query = query.filter(BlogPost.status == status_filter)
        if q and q.strip():
            like = f"%{q.strip()}%"
            query = query.filter(
                or_(
                    BlogPost.title.ilike(like),
                    BlogPost.slug.ilike(like),
                    BlogPost.summary.ilike(like),
                )
            )
        total = query.count()
        rows = query.order_by(BlogPost.updated_at.desc()).offset(offset).limit(limit).all()
        return PaginatedBlogsResponse(
            total=total,
            limit=limit,
            offset=offset,
            items=[_to_item(r) for r in rows],
        )

    @router.post(
        "/blogs",
        response_model=AdminBlogItem,
        status_code=status.HTTP_201_CREATED,
        summary="Create a new blog article (draft by default)",
        responses={
            401: {"model": ErrorResponse},
            403: {"model": ErrorResponse},
            409: {"model": ErrorResponse},
            422: {"model": ErrorResponse},
        },
    )
    def create_admin_blog(
        payload: BlogCreateRequest,
        admin_ctx: Annotated[tuple, Depends(require_super_admin)],
        db: Annotated[Session, Depends(get_db)],
    ) -> AdminBlogItem:
        user, _profile = admin_ctx
        slug = _normalize_slug(payload.slug)
        now = datetime.now(UTC)

        row = BlogPost(
            id=uuid4(),
            slug=slug,
            language=payload.language,
            title=payload.title.strip(),
            summary=(payload.summary or "").strip() or None,
            body=payload.body.strip(),
            cover_image=(payload.cover_image or "").strip() or None,
            status=payload.status,
            published_at=now if payload.status == "published" else None,
            seo_title=(payload.seo_title or "").strip() or None,
            meta_description=(payload.meta_description or "").strip() or None,
            created_at=now,
            updated_at=now,
        )
        db.add(row)
        _record_audit(
            db=db,
            admin_id=user.user_id,
            action="blog_post:create",
            target_id=row.id,
            metadata={
                "slug": row.slug,
                "language": row.language,
                "previous_status": None,
                "new_status": row.status,
                "updated_fields": ["slug", "language", "title", "body", "status"],
            },
        )
        try:
            db.commit()
        except IntegrityError as exc:
            db.rollback()
            raise ConflictError(
                "A blog post with the same slug and language already exists."
            ) from exc
        return _to_item(row)

    @router.get(
        "/blogs/{blog_id}",
        response_model=AdminBlogDetailResponse,
        summary="Get a single blog post with audit history",
        responses={
            401: {"model": ErrorResponse},
            403: {"model": ErrorResponse},
            404: {"model": ErrorResponse},
        },
    )
    def get_admin_blog_detail(
        blog_id: UUID,
        _: Annotated[tuple, Depends(require_super_admin)],
        db: Annotated[Session, Depends(get_db)],
    ) -> AdminBlogDetailResponse:
        row = db.query(BlogPost).filter(BlogPost.id == blog_id).first()
        if row is None:
            raise NotFoundError("Blog post")
        audit_rows = (
            db.query(AdminAuditLog)
            .filter(
                AdminAuditLog.target_type == "blog_post",
                AdminAuditLog.target_id == row.id,
            )
            .order_by(AdminAuditLog.created_at.desc())
            .all()
        )
        base = _to_item(row)
        return AdminBlogDetailResponse(
            **base.model_dump(),
            audit_history=[
                BlogAuditItem(
                    id=a.id,
                    admin_id=a.admin_id,
                    action=a.action,
                    previous_status=(a.metadata_ or {}).get("previous_status"),
                    new_status=(a.metadata_ or {}).get("new_status"),
                    updated_fields=(a.metadata_ or {}).get("updated_fields", []),
                    created_at=a.created_at,
                )
                for a in audit_rows
            ],
        )

    @router.put(
        "/blogs/{blog_id}",
        response_model=AdminBlogItem,
        summary="Update a blog article or transition its publication status",
        responses={
            401: {"model": ErrorResponse},
            403: {"model": ErrorResponse},
            404: {"model": ErrorResponse},
            409: {"model": ErrorResponse},
            422: {"model": ErrorResponse},
        },
    )
    def update_admin_blog(
        blog_id: UUID,
        payload: BlogUpdateRequest,
        admin_ctx: Annotated[tuple, Depends(require_super_admin)],
        db: Annotated[Session, Depends(get_db)],
    ) -> AdminBlogItem:
        user, _profile = admin_ctx
        row = db.query(BlogPost).filter(BlogPost.id == blog_id).first()
        if row is None:
            raise NotFoundError("Blog post")

        updates = payload.model_dump(exclude_unset=True)
        previous_status = row.status

        if "slug" in updates and updates["slug"] is not None:
            row.slug = _normalize_slug(updates["slug"])

        for field in (
            "language",
            "title",
            "summary",
            "body",
            "cover_image",
            "status",
            "seo_title",
            "meta_description",
        ):
            if field in updates:
                val = updates[field]
                if isinstance(val, str):
                    val = val.strip() or None
                setattr(row, field, val)

        now = datetime.now(UTC)
        if row.status == "published" and row.published_at is None:
            row.published_at = now
        row.updated_at = now

        action_name = (
            f"blog_post:status_{row.status}"
            if row.status != previous_status
            else "blog_post:update"
        )
        _record_audit(
            db=db,
            admin_id=user.user_id,
            action=action_name,
            target_id=row.id,
            metadata={
                "slug": row.slug,
                "language": row.language,
                "previous_status": previous_status,
                "new_status": row.status,
                "updated_fields": sorted(updates.keys()),
            },
        )
        try:
            db.commit()
        except IntegrityError as exc:
            db.rollback()
            raise ConflictError(
                "A blog post with the same slug and language already exists."
            ) from exc
        return _to_item(row)

    return router
