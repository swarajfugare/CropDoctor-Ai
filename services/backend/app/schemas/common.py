"""Shared API schemas (health, error envelope, simple messages)."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict


class ErrorDetail(BaseModel):
    code: str
    message: str
    request_id: str | None = None
    details: Any | None = None


class ErrorResponse(BaseModel):
    error: ErrorDetail


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    service: str
    version: str
    environment: str
    database: Literal["configured", "not_configured"]
    supabase_auth: Literal["configured", "not_configured"]
    ai_model: Literal["ready", "not_loaded"] = "not_loaded"
    model_version: str | None = None


class MessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    message: str
