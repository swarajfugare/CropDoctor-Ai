"""Authentication schemas."""

from __future__ import annotations

from typing import Literal
from uuid import UUID

from pydantic import BaseModel


class AuthMeResponse(BaseModel):
    user_id: UUID
    email: str | None = None
    role: Literal["farmer", "super_admin"] = "farmer"
    is_active: bool = True
    preferred_language: Literal["en", "hi", "mr"] = "en"
    full_name: str | None = None
    profile_exists: bool = True
