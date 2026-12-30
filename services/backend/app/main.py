"""FastAPI application entry point for CropDoctor AI backend."""

from __future__ import annotations

import logging
import time
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.responses import Response

from app.api.v1.router import api_v1_router
from app.core.config import Settings, get_settings
from app.core.errors import register_error_handlers
from app.core.logging import configure_logging, request_id_ctx
from app.core.rate_limit import RateLimitMiddleware

logger = logging.getLogger(__name__)


def create_app(settings: Settings | None = None) -> FastAPI:
    """Create and configure the FastAPI application instance."""
    cfg = settings or get_settings()
    configure_logging(cfg.log_level)

    expose_docs = cfg.should_expose_api_docs
    app = FastAPI(
        title=cfg.app_name,
        version=cfg.app_version,
        description=(
            "Central REST API for **CropDoctor AI** — managing farmer profiles, "
            "Digital Farm Health Records (farms, plots, crops), and future AI scan, "
            "advisory, offline sync, and Super Admin endpoints.\n\n"
            "### Security\n"
            "- Protected routes require `Authorization: Bearer <supabase_access_jwt>`.\n"
            "- Ownership is enforced on every resource using the verified JWT `sub` claim.\n"
            "- Service-role keys are never returned or exposed by this API."
        ),
        docs_url="/docs" if expose_docs else None,
        redoc_url="/redoc" if expose_docs else None,
        openapi_url="/openapi.json" if expose_docs else None,
        openapi_tags=[
            {"name": "System", "description": "Health and configuration status."},
            {"name": "Authentication", "description": "Verified caller identity inspection."},
            {"name": "Farmer Profile", "description": "Authenticated farmer profile endpoints."},
            {"name": "Farms", "description": "Owner-scoped farm CRUD operations."},
            {"name": "Plots", "description": "Owner-scoped plot CRUD operations."},
            {"name": "Crops", "description": "Owner-scoped crop CRUD operations."},
            {
                "name": "AI Crop Scans",
                "description": "Crop image quality checks, AI screening, history & feedback.",
            },
        ],
    )

    # Trusted Host protection (configurable; restricted in production)
    trusted_hosts = cfg.trusted_hosts_list
    if trusted_hosts and trusted_hosts != ["*"]:
        app.add_middleware(TrustedHostMiddleware, allowed_hosts=trusted_hosts)

    # CORS (production strictly enforces explicit HTTPS origins)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
    )

    # Rate limiting (in-memory by default; Redis-ready when REDIS_URL is set)
    app.add_middleware(
        RateLimitMiddleware,
        max_requests_per_minute=cfg.rate_limit_per_minute,
        redis_url=cfg.redis_url,
        fail_open=cfg.rate_limit_fail_open,
    )

    # Request ID correlation and structured request logging
    @app.middleware("http")
    async def request_context_middleware(request: Request, call_next) -> Response:
        req_id = request.headers.get("x-request-id") or str(uuid4())
        token = request_id_ctx.set(req_id)
        start = time.perf_counter()
        try:
            response = await call_next(request)
            response.headers["X-Request-ID"] = req_id
            elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
            logger.info(
                "%s %s -> %s (%sms)",
                request.method,
                request.url.path,
                response.status_code,
                elapsed_ms,
            )
            return response
        finally:
            request_id_ctx.reset(token)

    register_error_handlers(app)
    app.include_router(api_v1_router, prefix=cfg.api_v1_prefix)

    return app


app = create_app()
