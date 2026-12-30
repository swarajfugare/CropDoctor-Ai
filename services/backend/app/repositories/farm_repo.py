"""Repository for farms with soft-delete and owner scoping."""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy.orm import Session

from app.db.models import Farm


class FarmRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_by_owner(self, owner_id: UUID) -> list[Farm]:
        return (
            self.db.query(Farm)
            .filter(Farm.owner_id == owner_id, Farm.deleted_at.is_(None))
            .order_by(Farm.created_at.desc())
            .all()
        )

    def get_by_id_and_owner(self, farm_id: UUID, owner_id: UUID) -> Farm | None:
        return (
            self.db.query(Farm)
            .filter(
                Farm.id == farm_id,
                Farm.owner_id == owner_id,
                Farm.deleted_at.is_(None),
            )
            .first()
        )

    def create(self, owner_id: UUID, data: dict) -> Farm:
        farm = Farm(owner_id=owner_id, **data)
        self.db.add(farm)
        self.db.commit()
        self.db.refresh(farm)
        return farm

    def update(self, farm: Farm, updates: dict) -> Farm:
        for field, value in updates.items():
            setattr(farm, field, value)
        farm.updated_at = datetime.now(UTC)
        self.db.add(farm)
        self.db.commit()
        self.db.refresh(farm)
        return farm

    def soft_delete(self, farm: Farm) -> None:
        now = datetime.now(UTC)
        farm.deleted_at = now
        farm.updated_at = now
        self.db.add(farm)
        self.db.commit()
