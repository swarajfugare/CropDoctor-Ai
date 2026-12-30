"""Farmer profile schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

SupportedLanguage = Literal["en", "hi", "mr"]
UserRole = Literal["farmer", "super_admin"]


class ProfileUpdate(BaseModel):
    """Editable farmer profile fields. Privileged fields (role, is_active) are forbidden."""

    model_config = ConfigDict(extra="forbid")

    full_name: str | None = Field(default=None, min_length=1, max_length=120)
    phone: str | None = Field(default=None, max_length=25)
    preferred_language: SupportedLanguage | None = None
    district: str | None = Field(default=None, max_length=100)
    state: str | None = Field(default=None, max_length=100)


class ProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    full_name: str
    phone: str | None = None
    preferred_language: SupportedLanguage
    role: UserRole
    district: str | None = None
    state: str | None = None
    is_active: bool
    created_at: datetime
    updated_at: datetime
