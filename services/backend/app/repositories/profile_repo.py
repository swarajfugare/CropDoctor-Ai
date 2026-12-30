"""Repository for farmer profiles."""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy.orm import Session

from app.db.models import Profile


class ProfileRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, user_id: UUID) -> Profile | None:
        return self.db.query(Profile).filter(Profile.id == user_id).first()

    def update(self, profile: Profile, updates: dict) -> Profile:
        for field, value in updates.items():
            setattr(profile, field, value)
        profile.updated_at = datetime.now(UTC)
        self.db.add(profile)
        self.db.commit()
        self.db.refresh(profile)
        return profile
