"""Lazy SQLAlchemy engine and session management for Supabase PostgreSQL."""

from __future__ import annotations

from collections.abc import Generator

from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.core.errors import ServiceUnavailableError

_engine: Engine | None = None
_session_factory: sessionmaker[Session] | None = None


def _get_session_factory() -> sessionmaker[Session]:
    global _engine, _session_factory
    if _session_factory is not None:
        return _session_factory

    settings = get_settings()
    if not settings.is_database_configured or not settings.database_url:
        raise ServiceUnavailableError(
            code="DATABASE_NOT_CONFIGURED",
            message=(
                "PostgreSQL DATABASE_URL is not configured on this server. "
                "Set DATABASE_URL in .env to enable database operations."
            ),
        )

    db_url = settings.database_url.strip()
    # SQLAlchemy 2.1+ defaults `postgresql://` to psycopg v3; normalize to psycopg2
    if db_url.startswith("postgres://"):
        db_url = "postgresql+psycopg2://" + db_url[len("postgres://") :]
    elif db_url.startswith("postgresql://"):
        db_url = "postgresql+psycopg2://" + db_url[len("postgresql://") :]

    _engine = create_engine(
        db_url,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=5,
    )
    _session_factory = sessionmaker(bind=_engine, autocommit=False, autoflush=False)
    return _session_factory


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a scoped SQLAlchemy Session."""
    session_factory = _get_session_factory()
    db = session_factory()
    try:
        yield db
    finally:
        db.close()
