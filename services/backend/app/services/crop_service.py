"""Crop domain service verifying parent plot and crop ownership."""

from __future__ import annotations

from uuid import UUID

from app.core.errors import NotFoundError
from app.repositories.crop_repo import CropRepository
from app.repositories.plot_repo import PlotRepository
from app.schemas.crop import CropCreate, CropUpdate


class CropService:
    def __init__(self, crop_repo: CropRepository, plot_repo: PlotRepository) -> None:
        self.crop_repo = crop_repo
        self.plot_repo = plot_repo

    def _require_owned_plot(self, plot_id: UUID, owner_id: UUID):
        plot = self.plot_repo.get_by_id_and_owner(plot_id, owner_id)
        if plot is None:
            raise NotFoundError("Plot")
        return plot

    def list_crops_for_plot(self, plot_id: UUID, owner_id: UUID):
        self._require_owned_plot(plot_id, owner_id)
        return self.crop_repo.list_by_plot_and_owner(plot_id, owner_id)

    def get_crop(self, crop_id: UUID, owner_id: UUID):
        crop = self.crop_repo.get_by_id_and_owner(crop_id, owner_id)
        if crop is None:
            raise NotFoundError("Crop")
        return crop

    def create_crop(self, plot_id: UUID, owner_id: UUID, payload: CropCreate):
        self._require_owned_plot(plot_id, owner_id)
        return self.crop_repo.create(plot_id, owner_id, payload.model_dump())

    def update_crop(self, crop_id: UUID, owner_id: UUID, payload: CropUpdate):
        crop = self.get_crop(crop_id, owner_id)
        updates = payload.model_dump(exclude_unset=True)
        if not updates:
            return crop
        return self.crop_repo.update(crop, updates)

    def delete_crop(self, crop_id: UUID, owner_id: UUID) -> None:
        crop = self.get_crop(crop_id, owner_id)
        self.crop_repo.soft_delete(crop)
