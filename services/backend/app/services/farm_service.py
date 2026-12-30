"""Farm domain service with strict owner scoping."""

from __future__ import annotations

from uuid import UUID

from app.core.errors import NotFoundError
from app.repositories.farm_repo import FarmRepository
from app.schemas.farm import FarmCreate, FarmUpdate


class FarmService:
    def __init__(self, farm_repo: FarmRepository) -> None:
        self.farm_repo = farm_repo

    def list_farms(self, owner_id: UUID):
        return self.farm_repo.list_by_owner(owner_id)

    def get_farm(self, farm_id: UUID, owner_id: UUID):
        farm = self.farm_repo.get_by_id_and_owner(farm_id, owner_id)
        if farm is None:
            raise NotFoundError("Farm")
        return farm

    def create_farm(self, owner_id: UUID, payload: FarmCreate):
        return self.farm_repo.create(owner_id, payload.model_dump())

    def update_farm(self, farm_id: UUID, owner_id: UUID, payload: FarmUpdate):
        farm = self.get_farm(farm_id, owner_id)
        updates = payload.model_dump(exclude_unset=True)
        if not updates:
            return farm
        return self.farm_repo.update(farm, updates)

    def delete_farm(self, farm_id: UUID, owner_id: UUID) -> None:
        farm = self.get_farm(farm_id, owner_id)
        self.farm_repo.soft_delete(farm)
