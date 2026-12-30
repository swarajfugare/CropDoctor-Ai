"""Pydantic v2 schemas for AI scan analysis, history, and feedback."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

FeedbackType = Literal["helpful", "inaccurate", "unclear", "poor_image", "other"]


class ImageQualitySchema(BaseModel):
    is_acceptable: bool
    width: int
    height: int
    blur_score: float
    mean_brightness: float
    overexposed_ratio: float
    vegetation_ratio: float
    issues: list[str] = Field(default_factory=list)
    guidance: list[str] = Field(default_factory=list)


class DiseaseAdvisorySchema(BaseModel):
    disease_id: UUID | None = None
    crop_name: str
    disease_name: str
    symptoms: str
    prevention: str | None = None
    advisory: str | None = None
    safety_note: str | None = None
    source_url: str | None = None
    reviewed_by: str | None = None
    reviewed_at: datetime | None = None
    language: str = "en"


class ScanReportResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    owner_id: UUID
    farm_id: UUID
    plot_id: UUID | None = None
    crop_id: UUID | None = None
    crop_name: str | None = None
    predicted_issue: str
    confidence: Decimal | None = None
    is_low_confidence: bool
    model_ready: bool
    model_version: str
    review_status: str
    limitations: str
    farmer_notes: str | None = None
    signed_image_url: str | None = None
    image_path: str
    quality: ImageQualitySchema | None = None
    top_predictions: list[dict[str, Any]] = Field(default_factory=list)
    advisory: DiseaseAdvisorySchema | None = None
    created_at: datetime


class ScanFeedbackCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    feedback_type: FeedbackType
    comment: str | None = Field(default=None, max_length=500)


class ScanFeedbackResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    scan_id: UUID
    user_id: UUID
    feedback_type: FeedbackType
    comment: str | None = None
    created_at: datetime
