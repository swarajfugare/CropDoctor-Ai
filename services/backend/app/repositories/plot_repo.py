"""Repository for plots with soft-delete and owner scoping."""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy.orm import Session

from app.db.models import Plot


class PlotRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_by_farm_and_owner(self, farm_id: UUID, owner_id: UUID) -> list[Plot]:
        return (
            self.db.query(Plot)
            .filter(
                Plot.farm_id == farm_id,
                Plot.owner_id == owner_id,
                Plot.deleted_at.is_(None),
            )
            .order_by(Plot.created_at.desc())
            .all()
        )

    def get_by_id_and_owner(self, plot_id: UUID, owner_id: UUID) -> Plot | None:
        return (
            self.db.query(Plot)
            .filter(
                Plot.id == plot_id,
                Plot.owner_id == owner_id,
                Plot.deleted_at.is_(None),
            )
            .first()
        )

    def create(self, farm_id: UUID, owner_id: UUID, data: dict) -> Plot:
        plot = Plot(farm_id=farm_id, owner_id=owner_id, **data)
        self.db.add(plot)
        self.db.commit()
        self.db.refresh(plot)
        return plot

    def update(self, plot: Plot, updates: dict) -> Plot:
        for field, value in updates.items():
            setattr(plot, field, value)
        plot.updated_at = datetime.now(UTC)
        self.db.add(plot)
        self.db.commit()
        self.db.refresh(plot)
        return plot

    def soft_delete(self, plot: Plot) -> None:
        now = datetime.now(UTC)
        plot.deleted_at = now
        plot.updated_at = now
        self.db.add(plot)
        self.db.commit()
