"""Pytest fixtures using in-memory repositories (mocked data layer — no live Supabase)."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from decimal import Decimal
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient

from app.api.v1.deps import (
    get_crop_service,
    get_farm_service,
    get_plot_service,
    get_profile_service,
)
from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, get_current_user
from app.main import create_app
from app.services.crop_service import CropService
from app.services.farm_service import FarmService
from app.services.plot_service import PlotService
from app.services.profile_service import ProfileService


@dataclass
class FakeProfile:
    id: UUID
    full_name: str
    phone: str | None = None
    preferred_language: str = "en"
    role: str = "farmer"
    district: str | None = None
    state: str | None = None
    is_active: bool = True
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    updated_at: datetime = field(default_factory=lambda: datetime.now(UTC))


@dataclass
class FakeFarm:
    id: UUID
    owner_id: UUID
    name: str
    village: str | None = None
    district: str | None = None
    state: str | None = None
    approximate_location: str | None = None
    area: Decimal | None = None
    area_unit: str = "acre"
    deleted_at: datetime | None = None
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    updated_at: datetime = field(default_factory=lambda: datetime.now(UTC))


@dataclass
class FakePlot:
    id: UUID
    farm_id: UUID
    owner_id: UUID
    name: str
    area: Decimal | None = None
    area_unit: str = "acre"
    soil_type: str | None = None
    irrigation_type: str | None = None
    deleted_at: datetime | None = None
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    updated_at: datetime = field(default_factory=lambda: datetime.now(UTC))


@dataclass
class FakeCrop:
    id: UUID
    plot_id: UUID
    owner_id: UUID
    crop_name: str
    variety: str | None = None
    sowing_date: date | None = None
    current_stage: str | None = None
    status: str = "active"
    deleted_at: datetime | None = None
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    updated_at: datetime = field(default_factory=lambda: datetime.now(UTC))


class InMemoryProfileRepo:
    def __init__(self) -> None:
        self.items: dict[UUID, FakeProfile] = {}

    def get_by_id(self, user_id: UUID) -> FakeProfile | None:
        return self.items.get(user_id)

    def update(self, profile: FakeProfile, updates: dict) -> FakeProfile:
        for k, v in updates.items():
            setattr(profile, k, v)
        profile.updated_at = datetime.now(UTC)
        return profile


class InMemoryFarmRepo:
    def __init__(self) -> None:
        self.items: dict[UUID, FakeFarm] = {}

    def list_by_owner(self, owner_id: UUID) -> list[FakeFarm]:
        return [f for f in self.items.values() if f.owner_id == owner_id and f.deleted_at is None]

    def get_by_id_and_owner(self, farm_id: UUID, owner_id: UUID) -> FakeFarm | None:
        farm = self.items.get(farm_id)
        if farm and farm.owner_id == owner_id and farm.deleted_at is None:
            return farm
        return None

    def create(self, owner_id: UUID, data: dict) -> FakeFarm:
        farm = FakeFarm(id=uuid4(), owner_id=owner_id, **data)
        self.items[farm.id] = farm
        return farm

    def update(self, farm: FakeFarm, updates: dict) -> FakeFarm:
        for k, v in updates.items():
            setattr(farm, k, v)
        farm.updated_at = datetime.now(UTC)
        return farm

    def soft_delete(self, farm: FakeFarm) -> None:
        now = datetime.now(UTC)
        farm.deleted_at = now
        farm.updated_at = now


class InMemoryPlotRepo:
    def __init__(self) -> None:
        self.items: dict[UUID, FakePlot] = {}

    def list_by_farm_and_owner(self, farm_id: UUID, owner_id: UUID) -> list[FakePlot]:
        return [
            p
            for p in self.items.values()
            if p.farm_id == farm_id and p.owner_id == owner_id and p.deleted_at is None
        ]

    def get_by_id_and_owner(self, plot_id: UUID, owner_id: UUID) -> FakePlot | None:
        plot = self.items.get(plot_id)
        if plot and plot.owner_id == owner_id and plot.deleted_at is None:
            return plot
        return None

    def create(self, farm_id: UUID, owner_id: UUID, data: dict) -> FakePlot:
        plot = FakePlot(id=uuid4(), farm_id=farm_id, owner_id=owner_id, **data)
        self.items[plot.id] = plot
        return plot

    def update(self, plot: FakePlot, updates: dict) -> FakePlot:
        for k, v in updates.items():
            setattr(plot, k, v)
        plot.updated_at = datetime.now(UTC)
        return plot

    def soft_delete(self, plot: FakePlot) -> None:
        now = datetime.now(UTC)
        plot.deleted_at = now
        plot.updated_at = now


class InMemoryCropRepo:
    def __init__(self) -> None:
        self.items: dict[UUID, FakeCrop] = {}

    def list_by_plot_and_owner(self, plot_id: UUID, owner_id: UUID) -> list[FakeCrop]:
        return [
            c
            for c in self.items.values()
            if c.plot_id == plot_id and c.owner_id == owner_id and c.deleted_at is None
        ]

    def get_by_id_and_owner(self, crop_id: UUID, owner_id: UUID) -> FakeCrop | None:
        crop = self.items.get(crop_id)
        if crop and crop.owner_id == owner_id and crop.deleted_at is None:
            return crop
        return None

    def create(self, plot_id: UUID, owner_id: UUID, data: dict) -> FakeCrop:
        crop = FakeCrop(id=uuid4(), plot_id=plot_id, owner_id=owner_id, **data)
        self.items[crop.id] = crop
        return crop

    def update(self, crop: FakeCrop, updates: dict) -> FakeCrop:
        for k, v in updates.items():
            setattr(crop, k, v)
        crop.updated_at = datetime.now(UTC)
        return crop

    def soft_delete(self, crop: FakeCrop) -> None:
        now = datetime.now(UTC)
        crop.deleted_at = now
        crop.updated_at = now


@pytest.fixture
def test_env():
    farmer_a = AuthenticatedUser(
        user_id=uuid4(),
        email="farmer_a@example.com",
        role_claim="authenticated",
    )
    farmer_b = AuthenticatedUser(
        user_id=uuid4(),
        email="farmer_b@example.com",
        role_claim="authenticated",
    )
    profile_repo = InMemoryProfileRepo()
    profile_repo.items[farmer_a.user_id] = FakeProfile(
        id=farmer_a.user_id,
        full_name="Farmer A",
        preferred_language="mr",
        district="Pune",
        state="Maharashtra",
    )
    profile_repo.items[farmer_b.user_id] = FakeProfile(
        id=farmer_b.user_id,
        full_name="Farmer B",
        preferred_language="hi",
        district="Nashik",
        state="Maharashtra",
    )
    farm_repo = InMemoryFarmRepo()
    plot_repo = InMemoryPlotRepo()
    crop_repo = InMemoryCropRepo()

    settings = Settings(
        app_env="test",
        database_url=None,
        supabase_url=None,
        supabase_anon_key=None,
        supabase_jwt_secret=None,
        rate_limit_per_minute=200,
    )
    app = create_app(settings)
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_profile_service] = lambda: ProfileService(profile_repo)
    app.dependency_overrides[get_farm_service] = lambda: FarmService(farm_repo)
    app.dependency_overrides[get_plot_service] = lambda: PlotService(plot_repo, farm_repo)
    app.dependency_overrides[get_crop_service] = lambda: CropService(crop_repo, plot_repo)

    active_user = {"user": farmer_a}
    app.dependency_overrides[get_current_user] = lambda: active_user["user"]

    client = TestClient(app)
    return {
        "app": app,
        "client": client,
        "farmer_a": farmer_a,
        "farmer_b": farmer_b,
        "set_user": lambda u: active_user.__setitem__("user", u),
        "profile_repo": profile_repo,
        "farm_repo": farm_repo,
        "plot_repo": plot_repo,
        "crop_repo": crop_repo,
    }
