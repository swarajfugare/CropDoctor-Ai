"""Crop request and response schemas."""

from __future__ import annotations

from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

CropStatus = Literal["planned", "active", "harvested", "archived"]


class CropCreate(BaseModel):
    """Create a crop under a plot owned by the authenticated farmer."""

    model_config = ConfigDict(extra="forbid")

    crop_name: str = Field(min_length=1, max_length=100)
    variety: str | None = Field(default=None, max_length=100)
    sowing_date: date | None = None
    current_stage: str | None = Field(default=None, max_length=100)
    status: CropStatus = "active"


class CropUpdate(BaseModel):
    """Partial update for a crop (owner_id and plot_id are forbidden)."""

    model_config = ConfigDict(extra="forbid")

    crop_name: str | None = Field(default=None, min_length=1, max_length=100)
    variety: str | None = Field(default=None, max_length=100)
    sowing_date: date | None = None
    current_stage: str | None = Field(default=None, max_length=100)
    status: CropStatus | None = None


class CropResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    plot_id: UUID
    owner_id: UUID
    crop_name: str
    variety: str | None = None
    sowing_date: date | None = None
    current_stage: str | None = None
    status: CropStatus
    created_at: datetime
    updated_at: datetime
