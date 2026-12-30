"""Pydantic v2 schemas for Phase 5: Reports, Advisory, Follow-ups, Diary, Expenses."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

ObservedStatus = Literal["improving", "unchanged", "worsening", "resolved", "monitoring"]


# --- Follow-ups ---
class FollowUpCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    crop_id: UUID
    scan_id: UUID | None = None
    client_record_id: UUID | None = None
    notes: str | None = Field(default=None, max_length=1000)
    observed_status: ObservedStatus = "monitoring"


class FollowUpUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    notes: str | None = Field(default=None, max_length=1000)
    observed_status: ObservedStatus | None = None


class FollowUpResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    owner_id: UUID
    crop_id: UUID
    scan_id: UUID | None = None
    image_path: str | None = None
    notes: str | None = None
    observed_status: ObservedStatus
    created_at: datetime
    updated_at: datetime


# --- Farm Diary ---
class DiaryCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    farm_id: UUID
    plot_id: UUID | None = None
    crop_id: UUID | None = None
    client_record_id: UUID | None = None
    activity_type: str = Field(min_length=1, max_length=80)
    notes: str | None = Field(default=None, max_length=1500)
    activity_date: date


class DiaryUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    activity_type: str | None = Field(default=None, min_length=1, max_length=80)
    notes: str | None = Field(default=None, max_length=1500)
    activity_date: date | None = None


class DiaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    owner_id: UUID
    farm_id: UUID
    plot_id: UUID | None = None
    crop_id: UUID | None = None
    activity_type: str
    notes: str | None = None
    activity_date: date
    created_at: datetime
    updated_at: datetime


# --- Expenses ---
class ExpenseCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    farm_id: UUID
    crop_id: UUID | None = None
    client_record_id: UUID | None = None
    category: str = Field(min_length=1, max_length=80)
    amount: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    expense_date: date
    notes: str | None = Field(default=None, max_length=1000)


class ExpenseUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: str | None = Field(default=None, min_length=1, max_length=80)
    amount: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    expense_date: date | None = None
    notes: str | None = Field(default=None, max_length=1000)


class ExpenseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    owner_id: UUID
    farm_id: UUID
    crop_id: UUID | None = None
    category: str
    amount: Decimal
    currency: str
    expense_date: date
    notes: str | None = None
    created_at: datetime
    updated_at: datetime


# --- Reviewed Advisories ---
class AdvisoryItemResponse(BaseModel):
    id: UUID
    disease_id: UUID
    crop_name: str
    disease_name: str
    title: str
    symptoms: str
    prevention: str | None = None
    content: str
    safety_note: str | None = None
    region: str | None = None
    source_url: str | None = None
    reviewed_by: str | None = None
    reviewed_at: datetime | None = None
    review_status: str
    language: str
    updated_at: datetime


# --- Reports & Digital Farm Health Timeline ---
class LabelCount(BaseModel):
    label: str
    count: int


class CategoryAmount(BaseModel):
    category: str
    total: Decimal


class ReportsOverviewResponse(BaseModel):
    total_farms: int
    total_plots: int
    total_crops: int
    total_scans: int
    pending_follow_ups: int
    total_expenses: Decimal
    currency: str = "INR"
    scans_by_farm: list[LabelCount] = Field(default_factory=list)
    scans_by_crop: list[LabelCount] = Field(default_factory=list)
    expenses_by_category: list[CategoryAmount] = Field(default_factory=list)


class ExpenseReportResponse(BaseModel):
    total_amount: Decimal
    currency: str = "INR"
    count: int
    by_category: list[CategoryAmount] = Field(default_factory=list)
    by_month: list[CategoryAmount] = Field(default_factory=list)


class TimelineEvent(BaseModel):
    event_type: Literal["crop_added", "scan", "follow_up", "diary", "expense"]
    title: str
    timestamp: datetime
    description: str | None = None
    record_id: UUID


class CropHealthTimelineResponse(BaseModel):
    crop_id: UUID
    crop_name: str
    variety: str | None = None
    status: str
    sowing_date: date | None = None
    plot_id: UUID
    farm_id: UUID | None = None
    total_scans: int
    total_follow_ups: int
    total_diary_entries: int
    total_expenses: Decimal
    events: list[TimelineEvent] = Field(default_factory=list)
