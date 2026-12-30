"""Public read-only endpoints for the CropDoctor AI website (apps/web).

Security guarantees:
- Exposes ONLY published disease knowledge (`is_published == True`) and
  published blog posts (`status == 'published'`).
- Draft, under_review, and archived records are NEVER returned.
- Never exposes farmer profiles, farms, plots, crops, scan reports, or private images.
"""

import re
import time
from collections import defaultdict
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import AppError, NotFoundError, UnprocessableError
from app.db.models import BlogPost, DiseaseKnowledge
from app.db.session import get_db
from app.schemas.common import ErrorResponse
from app.services.email_service import get_email_service

router = APIRouter(prefix="/public", tags=["Public Website"])

LanguageCode = Literal["en", "hi", "mr"]


class PublicDiseaseItem(BaseModel):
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
    updated_at: datetime


class PaginatedPublicDiseasesResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[PublicDiseaseItem]


class PublicBlogItem(BaseModel):
    id: UUID
    slug: str
    language: LanguageCode
    title: str
    summary: str | None = None
    body: str
    cover_image: str | None = None
    published_at: datetime | None = None
    seo_title: str | None = None
    meta_description: str | None = None
    updated_at: datetime


class PaginatedPublicBlogsResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[PublicBlogItem]


@router.get(
    "/diseases",
    response_model=PaginatedPublicDiseasesResponse,
    summary="List published disease knowledge entries for the public website",
)
def list_public_diseases(
    db: Annotated[Session, Depends(get_db)],
    language: Annotated[LanguageCode, Query()] = "mr",
    crop_name: Annotated[str | None, Query(max_length=120)] = None,
    q: Annotated[str | None, Query(max_length=120)] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> PaginatedPublicDiseasesResponse:
    query = db.query(DiseaseKnowledge).filter(
        DiseaseKnowledge.is_published.is_(True),
        DiseaseKnowledge.language == language,
    )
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
    rows = query.order_by(DiseaseKnowledge.updated_at.desc()).offset(offset).limit(limit).all()
    return PaginatedPublicDiseasesResponse(
        total=total,
        limit=limit,
        offset=offset,
        items=[
            PublicDiseaseItem(
                id=r.id,
                crop_name=r.crop_name,
                disease_name=r.disease_name,
                symptoms=r.symptoms,
                prevention=r.prevention,
                advisory=r.advisory,
                source_url=r.source_url,
                reviewed_by=r.reviewed_by,
                reviewed_at=r.reviewed_at,
                language=r.language,  # type: ignore[arg-type]
                updated_at=r.updated_at,
            )
            for r in rows
        ],
    )


@router.get(
    "/diseases/{disease_id}",
    response_model=PublicDiseaseItem,
    summary="Get a single published disease knowledge entry",
    responses={404: {"model": ErrorResponse}},
)
def get_public_disease(
    disease_id: UUID,
    db: Annotated[Session, Depends(get_db)],
) -> PublicDiseaseItem:
    row = (
        db.query(DiseaseKnowledge)
        .filter(DiseaseKnowledge.id == disease_id, DiseaseKnowledge.is_published.is_(True))
        .first()
    )
    if row is None:
        raise NotFoundError("Disease knowledge entry")
    return PublicDiseaseItem(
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
        updated_at=row.updated_at,
    )


@router.get(
    "/blogs",
    response_model=PaginatedPublicBlogsResponse,
    summary="List published educational blog posts for the public website",
)
def list_public_blogs(
    db: Annotated[Session, Depends(get_db)],
    language: Annotated[LanguageCode, Query()] = "mr",
    q: Annotated[str | None, Query(max_length=120)] = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 12,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> PaginatedPublicBlogsResponse:
    query = db.query(BlogPost).filter(
        BlogPost.status == "published",
        BlogPost.language == language,
    )
    if q and q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                BlogPost.title.ilike(like),
                BlogPost.summary.ilike(like),
            )
        )
    total = query.count()
    rows = query.order_by(BlogPost.published_at.desc()).offset(offset).limit(limit).all()
    return PaginatedPublicBlogsResponse(
        total=total,
        limit=limit,
        offset=offset,
        items=[
            PublicBlogItem(
                id=r.id,
                slug=r.slug,
                language=r.language,  # type: ignore[arg-type]
                title=r.title,
                summary=r.summary,
                body=r.body,
                cover_image=r.cover_image,
                published_at=r.published_at,
                seo_title=r.seo_title,
                meta_description=r.meta_description,
                updated_at=r.updated_at,
            )
            for r in rows
        ],
    )


@router.get(
    "/blogs/{slug}",
    response_model=PublicBlogItem,
    summary="Get a single published blog article by slug and language",
    responses={404: {"model": ErrorResponse}},
)
def get_public_blog(
    slug: str,
    db: Annotated[Session, Depends(get_db)],
    language: Annotated[LanguageCode, Query()] = "mr",
) -> PublicBlogItem:
    row = (
        db.query(BlogPost)
        .filter(
            BlogPost.slug == slug.strip().lower(),
            BlogPost.language == language,
            BlogPost.status == "published",
        )
        .first()
    )
    if row is None:
        raise NotFoundError("Blog post")
    return PublicBlogItem(
        id=row.id,
        slug=row.slug,
        language=row.language,  # type: ignore[arg-type]
        title=row.title,
        summary=row.summary,
        body=row.body,
        cover_image=row.cover_image,
        published_at=row.published_at,
        seo_title=row.seo_title,
        meta_description=row.meta_description,
        updated_at=row.updated_at,
    )


# --- Phase 6.7: Public Contact Form Submission ---

_EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")
_CONTACT_RATE_WINDOW_SECONDS = 900  # 15 minutes
_CONTACT_RATE_LIMIT = 5
_contact_hits: dict[str, list[float]] = defaultdict(list)


def _check_contact_rate_limit(client_ip: str) -> None:
    now = time.monotonic()
    cutoff = now - _CONTACT_RATE_WINDOW_SECONDS
    recent = [ts for ts in _contact_hits[client_ip] if ts >= cutoff]
    if len(recent) >= _CONTACT_RATE_LIMIT:
        raise AppError(
            status_code=429,
            code="RATE_LIMITED",
            message="Too many contact submissions. Please wait before trying again.",
        )
    recent.append(now)
    _contact_hits[client_ip] = recent


class ContactSubmitRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=160)
    subject: str = Field(min_length=2, max_length=160)
    message: str = Field(min_length=10, max_length=4000)
    language: LanguageCode = "mr"
    # Hidden honeypot field — must stay empty for legitimate users
    website: str = Field(default="", max_length=200)


class ContactSubmitResponse(BaseModel):
    status: str
    message: str


@router.post(
    "/contact",
    response_model=ContactSubmitResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Submit a public website contact inquiry via server-side email",
    responses={
        422: {"model": ErrorResponse},
        429: {"model": ErrorResponse},
        503: {"model": ErrorResponse},
    },
)
def submit_public_contact(
    payload: ContactSubmitRequest,
    request: Request,
    settings: Annotated[Settings, Depends(get_settings)],
) -> ContactSubmitResponse:
    if payload.website.strip():
        raise UnprocessableError("Submission rejected.")

    email = payload.email.strip()
    if not _EMAIL_RE.match(email):
        raise UnprocessableError("Please provide a valid email address.")

    client_ip = request.client.host if request.client else "unknown"
    _check_contact_rate_limit(client_ip)

    email_service = get_email_service(settings)
    email_service.send_contact_notification(
        sender_name=payload.name.strip(),
        sender_email=email,
        subject=payload.subject.strip(),
        message=payload.message.strip(),
        language=payload.language,
    )
    return ContactSubmitResponse(
        status="sent",
        message="Your message has been delivered to the CropDoctor AI team.",
    )
