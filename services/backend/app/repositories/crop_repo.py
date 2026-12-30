"""Repository for crops with soft-delete and owner scoping."""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy.orm import Session

from app.db.models import Crop


class CropRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_by_plot_and_owner(self, plot_id: UUID, owner_id: UUID) -> list[Crop]:
        return (
            self.db.query(Crop)
            .filter(
                Crop.plot_id == plot_id,
                Crop.owner_id == owner_id,
                Crop.deleted_at.is_(None),
            )
            .order_by(Crop.created_at.desc())
            .all()
        )

    def get_by_id_and_owner(self, crop_id: UUID, owner_id: UUID) -> Crop | None:
        return (
            self.db.query(Crop)
            .filter(
                Crop.id == crop_id,
                Crop.owner_id == owner_id,
                Crop.deleted_at.is_(None),
            )
            .first()
        )

    def create(self, plot_id: UUID, owner_id: UUID, data: dict) -> Crop:
        crop = Crop(plot_id=plot_id, owner_id=owner_id, **data)
        self.db.add(crop)
        self.db.commit()
        self.db.refresh(crop)
        return crop

    def update(self, crop: Crop, updates: dict) -> Crop:
        for field, value in updates.items():
            setattr(crop, field, value)
        crop.updated_at = datetime.now(UTC)
        self.db.add(crop)
        self.db.commit()
        self.db.refresh(crop)
        return crop

    def soft_delete(self, crop: Crop) -> None:
        now = datetime.now(UTC)
        crop.deleted_at = now
        crop.updated_at = now
        self.db.add(crop)
        self.db.commit()
