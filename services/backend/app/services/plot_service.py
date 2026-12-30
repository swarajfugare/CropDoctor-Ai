"""Plot domain service verifying parent farm and plot ownership."""

from __future__ import annotations

from uuid import UUID

from app.core.errors import NotFoundError
from app.repositories.farm_repo import FarmRepository
from app.repositories.plot_repo import PlotRepository
from app.schemas.plot import PlotCreate, PlotUpdate


class PlotService:
    def __init__(self, plot_repo: PlotRepository, farm_repo: FarmRepository) -> None:
        self.plot_repo = plot_repo
        self.farm_repo = farm_repo

    def _require_owned_farm(self, farm_id: UUID, owner_id: UUID):
        farm = self.farm_repo.get_by_id_and_owner(farm_id, owner_id)
        if farm is None:
            raise NotFoundError("Farm")
        return farm

    def list_plots_for_farm(self, farm_id: UUID, owner_id: UUID):
        self._require_owned_farm(farm_id, owner_id)
        return self.plot_repo.list_by_farm_and_owner(farm_id, owner_id)

    def get_plot(self, plot_id: UUID, owner_id: UUID):
        plot = self.plot_repo.get_by_id_and_owner(plot_id, owner_id)
        if plot is None:
            raise NotFoundError("Plot")
        return plot

    def create_plot(self, farm_id: UUID, owner_id: UUID, payload: PlotCreate):
        self._require_owned_farm(farm_id, owner_id)
        return self.plot_repo.create(farm_id, owner_id, payload.model_dump())

    def update_plot(self, plot_id: UUID, owner_id: UUID, payload: PlotUpdate):
        plot = self.get_plot(plot_id, owner_id)
        updates = payload.model_dump(exclude_unset=True)
        if not updates:
            return plot
        return self.plot_repo.update(plot, updates)

    def delete_plot(self, plot_id: UUID, owner_id: UUID) -> None:
        plot = self.get_plot(plot_id, owner_id)
        self.plot_repo.soft_delete(plot)
