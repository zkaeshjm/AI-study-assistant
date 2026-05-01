from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query as QueryParam, Request
from sqlalchemy.orm import Session

from app.db.models import Query
from app.db.session import get_db
from app.schemas import DashboardStats, HistoryItem
from app.services.analytics import build_dashboard_stats
from app.services.users import resolve_user

router = APIRouter(tags=["dashboard"])


@router.get("/stats", response_model=DashboardStats)
def get_stats(request: Request, user_id: UUID | None = None, db: Session = Depends(get_db)) -> DashboardStats:
    rag_service = request.app.state.rag
    return build_dashboard_stats(db, user_id, rag_service.document_chunk_count)


@router.get("/queries/history", response_model=list[HistoryItem])
def get_history(
    user_id: UUID | None = None,
    limit: int = QueryParam(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> list[HistoryItem]:
    user = resolve_user(db, user_id)
    rows = (
        db.query(Query)
        .filter(Query.user_id == user.id)
        .order_by(Query.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        HistoryItem(
            id=row.id,
            query_text=row.query_text,
            model_used=row.model_used,
            latency_ms=row.latency_ms,
            created_at=row.created_at,
        )
        for row in rows
    ]
