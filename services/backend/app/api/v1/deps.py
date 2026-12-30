"""FastAPI service dependency providers (easily overridden in tests)."""

from __future__ import annotations

from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.repositories.crop_repo import CropRepository
from app.repositories.farm_repo import FarmRepository
from app.repositories.phase5_repo import (
    AdvisoryRepository,
    DiaryRepository,
    ExpenseRepository,
    FollowUpRepository,
    ReportsRepository,
)
from app.repositories.plot_repo import PlotRepository
from app.repositories.profile_repo import ProfileRepository
from app.repositories.scan_repo import ScanRepository
from app.services.ai_adapter import get_ai_adapter
from app.services.crop_service import CropService
from app.services.farm_service import FarmService
from app.services.plot_service import PlotService
from app.services.profile_service import ProfileService
from app.services.scan_service import ScanService
from app.services.storage_service import SupabaseStorageService


def get_profile_service(db: Annotated[Session, Depends(get_db)]) -> ProfileService:
    return ProfileService(ProfileRepository(db))


def get_farm_service(db: Annotated[Session, Depends(get_db)]) -> FarmService:
    return FarmService(FarmRepository(db))


def get_plot_service(db: Annotated[Session, Depends(get_db)]) -> PlotService:
    return PlotService(PlotRepository(db), FarmRepository(db))


def get_crop_service(db: Annotated[Session, Depends(get_db)]) -> CropService:
    return CropService(CropRepository(db), PlotRepository(db))


def get_scan_service(
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> ScanService:
    return ScanService(
        scan_repo=ScanRepository(db),
        farm_repo=FarmRepository(db),
        plot_repo=PlotRepository(db),
        crop_repo=CropRepository(db),
        storage=SupabaseStorageService(settings),
        ai_adapter=get_ai_adapter(settings),
        settings=settings,
    )


def get_farm_repo(db: Annotated[Session, Depends(get_db)]) -> FarmRepository:
    return FarmRepository(db)


def get_crop_repo(db: Annotated[Session, Depends(get_db)]) -> CropRepository:
    return CropRepository(db)


def get_follow_up_repo(db: Annotated[Session, Depends(get_db)]) -> FollowUpRepository:
    return FollowUpRepository(db)


def get_diary_repo(db: Annotated[Session, Depends(get_db)]) -> DiaryRepository:
    return DiaryRepository(db)


def get_expense_repo(db: Annotated[Session, Depends(get_db)]) -> ExpenseRepository:
    return ExpenseRepository(db)


def get_advisory_repo(db: Annotated[Session, Depends(get_db)]) -> AdvisoryRepository:
    return AdvisoryRepository(db)


def get_reports_repo(db: Annotated[Session, Depends(get_db)]) -> ReportsRepository:
    return ReportsRepository(db)
