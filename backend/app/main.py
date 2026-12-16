from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import timedelta

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlmodel import Session as DBSession
from sqlmodel import delete

from app.config import settings
from app.db import create_db_and_tables, engine
from app.gemini_client import GeminiClientError
from app.models import Material, utc_now
from app.routers import health, materials, progress, sessions, traits, transcribe


def _cleanup_stale_materials() -> None:
    """Delete unattached materials older than 24 hours on startup."""
    cutoff = utc_now() - timedelta(hours=24)
    with DBSession(engine) as db:
        db.exec(
            delete(Material).where(
                Material.session_id.is_(None),
                Material.created_at < cutoff,
            )
        )
        db.commit()


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Run startup tasks (tables + stale material cleanup) before serving requests."""
    create_db_and_tables()
    _cleanup_stale_materials()
    yield


app = FastAPI(
    title="Pupil API",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.exception_handler(GeminiClientError)
async def gemini_error_handler(_request: Request, exc: GeminiClientError) -> JSONResponse:
    """Return structured error code + detail when Gemini calls fail."""
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail, "code": exc.code},
    )


app.include_router(health.router)
app.include_router(traits.router)
app.include_router(materials.router)
app.include_router(sessions.router)
app.include_router(progress.router)
app.include_router(transcribe.router)
