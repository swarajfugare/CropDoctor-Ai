"""Aggregate API v1 routers."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1 import (
    admin,
    advisories,
    auth,
    crops,
    diary,
    expenses,
    farms,
    follow_ups,
    health,
    plots,
    profile,
    public,
    reports,
    scans,
)

api_v1_router = APIRouter()
api_v1_router.include_router(health.router)
api_v1_router.include_router(public.router)
api_v1_router.include_router(auth.router)
api_v1_router.include_router(profile.router)
api_v1_router.include_router(farms.router)
api_v1_router.include_router(plots.router)
api_v1_router.include_router(crops.router)
api_v1_router.include_router(scans.router)
api_v1_router.include_router(reports.router)
api_v1_router.include_router(advisories.router)
api_v1_router.include_router(follow_ups.router)
api_v1_router.include_router(diary.router)
api_v1_router.include_router(expenses.router)
api_v1_router.include_router(admin.router)
