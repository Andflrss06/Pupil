from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.db import create_db_and_tables
from app.gemini_client import GeminiClientError
from app.routers import health, progress, sessions, traits


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Run startup tasks (like creating DB tables) before serving requests."""
    create_db_and_tables()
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
app.include_router(sessions.router)
app.include_router(progress.router)
