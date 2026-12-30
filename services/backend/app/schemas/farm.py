"""Farm request and response schemas."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

AreaUnit = Literal["acre", "hectare", "guntha", "bigha", "sqft"]


class FarmCreate(BaseModel):
    """Create a farm owned by the authenticated farmer (owner_id is forbidden)."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=120)
    village: str | None = Field(default=None, max_length=100)
    district: str | None = Field(default=None, max_length=100)
    state: str | None = Field(default=None, max_length=100)
    approximate_location: str | None = Field(default=None, max_length=200)
    area: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    area_unit: AreaUnit = "acre"


class FarmUpdate(BaseModel):
    """Partial update for a farm (owner_id is forbidden)."""

    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=120)
    village: str | None = Field(default=None, max_length=100)
    district: str | None = Field(default=None, max_length=100)
    state: str | None = Field(default=None, max_length=100)
    approximate_location: str | None = Field(default=None, max_length=200)
    area: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    area_unit: AreaUnit | None = None


class FarmResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    owner_id: UUID
    name: str
    village: str | None = None
    district: str | None = None
    state: str | None = None
    approximate_location: str | None = None
    area: Decimal | None = None
    area_unit: AreaUnit
    created_at: datetime
    updated_at: datetime
