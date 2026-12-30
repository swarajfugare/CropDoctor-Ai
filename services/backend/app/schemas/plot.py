"""Plot request and response schemas."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.farm import AreaUnit


class PlotCreate(BaseModel):
    """Create a plot under a farm owned by the authenticated farmer."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=120)
    area: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    area_unit: AreaUnit = "acre"
    soil_type: str | None = Field(default=None, max_length=100)
    irrigation_type: str | None = Field(default=None, max_length=100)


class PlotUpdate(BaseModel):
    """Partial update for a plot (owner_id and farm_id are forbidden)."""

    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=120)
    area: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    area_unit: AreaUnit | None = None
    soil_type: str | None = Field(default=None, max_length=100)
    irrigation_type: str | None = Field(default=None, max_length=100)


class PlotResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    farm_id: UUID
    owner_id: UUID
    name: str
    area: Decimal | None = None
    area_unit: AreaUnit
    soil_type: str | None = None
    irrigation_type: str | None = None
    created_at: datetime
    updated_at: datetime
