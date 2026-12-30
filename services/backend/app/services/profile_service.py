"""Farmer profile domain service."""

from __future__ import annotations

from uuid import UUID

from app.core.errors import ForbiddenError, NotFoundError
from app.repositories.profile_repo import ProfileRepository
from app.schemas.profile import ProfileUpdate


class ProfileService:
    def __init__(self, profile_repo: ProfileRepository) -> None:
        self.profile_repo = profile_repo

    def get_profile(self, user_id: UUID):
        profile = self.profile_repo.get_by_id(user_id)
        if profile is None:
            raise NotFoundError("Profile")
        if not profile.is_active:
            raise ForbiddenError("Account is inactive or suspended")
        return profile

    def update_profile(self, user_id: UUID, payload: ProfileUpdate):
        profile = self.get_profile(user_id)
        updates = payload.model_dump(exclude_unset=True)
        if not updates:
            return profile
        return self.profile_repo.update(profile, updates)
