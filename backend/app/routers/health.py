from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db
from app.schemas import HealthResponse
from app.services.users import get_or_create_demo_user

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health(request: Request, db: Session = Depends(get_db)) -> HealthResponse:
    settings = get_settings()
    demo_user = get_or_create_demo_user(db)
    rag_service = getattr(request.app.state, "rag", None)
    vector_mode = "faiss" if rag_service and getattr(rag_service, "using_faiss", False) else "numpy"
    model_mode = "hybrid" if settings.nim_api_url else "local"
    return HealthResponse(
        status="ok",
        backend="fastapi",
        model_mode=model_mode,
        vector_mode=vector_mode,
        demo_user_id=demo_user.id,
    )
