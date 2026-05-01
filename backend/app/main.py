from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.logging import configure_logging
from app.db.base import Base
from app.db.models import Document, Query, Quiz, QuizResult, Response, User
from app.db.session import SessionLocal, engine
from app.routers.ai import router as ai_router
from app.routers.dashboard import router as dashboard_router
from app.routers.documents import router as documents_router
from app.routers.health import router as health_router
from app.services.cache import CacheService
from app.services.llm import LLMService
from app.services.rag import RAGService
from app.services.storage import StorageManager
from app.services.users import get_or_create_demo_user

settings = get_settings()
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    configure_logging(settings.app_env)
    storage = StorageManager(settings)
    storage.ensure_directories()

    if settings.auto_create_db:
        Base.metadata.create_all(bind=engine)

    app.state.settings = settings
    app.state.storage = storage
    app.state.cache = CacheService(settings)
    app.state.rag = RAGService(settings)
    app.state.llm = LLMService(settings, app.state.rag, app.state.cache)

    with SessionLocal() as db:
        get_or_create_demo_user(db)

    logger.info("AI Study Assistant backend ready")
    yield


app = FastAPI(title=settings.app_name, version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(health_router)
app.include_router(ai_router)
app.include_router(documents_router)
app.include_router(dashboard_router)


@app.get("/")
def read_root() -> dict[str, str]:
    return {
        "name": settings.app_name,
        "status": "ready",
        "docs": "/docs",
        "health": "/health",
    }
