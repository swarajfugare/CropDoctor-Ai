"""Health-check endpoint (reports configuration status honestly)."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.schemas.common import HealthResponse
from app.services.ai_adapter import get_ai_adapter

router = APIRouter(tags=["System"])


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Service health and configuration status",
    description=(
        "Returns liveness status and indicates whether database, Supabase Auth, "
        "and trained AI model weights are loaded. Never exposes secret values."
    ),
)
async def health_check(
    settings: Annotated[Settings, Depends(get_settings)],
) -> HealthResponse:
    ai_ready = False
    model_version: str | None = None
    if settings.ai_model_dir:
        try:
            adapter = get_ai_adapter(settings)
            ai_ready = adapter.model_ready
            model_version = getattr(adapter._engine, "model_version", None) if ai_ready else None
        except Exception:
            ai_ready = False

    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
        database="configured" if settings.is_database_configured else "not_configured",
        supabase_auth="configured" if settings.is_supabase_auth_configured else "not_configured",
        ai_model="ready" if ai_ready else "not_loaded",
        model_version=model_version,
    )
