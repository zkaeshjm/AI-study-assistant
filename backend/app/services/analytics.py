from __future__ import annotations

from collections import Counter
from statistics import mean
from typing import Callable
from uuid import UUID

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.models import Document, Query, Quiz, QuizResult
from app.schemas import DashboardPoint, DashboardStats, HistoryItem, UploadResponseDocument
from app.services.users import resolve_user


def build_dashboard_stats(db: Session, user_id: UUID | None, document_chunk_lookup: Callable[[UUID], int]) -> DashboardStats:
    user = resolve_user(db, user_id)

    query_rows = (
        db.query(Query)
        .filter(Query.user_id == user.id)
        .order_by(Query.created_at.desc())
        .all()
    )
    document_rows = (
        db.query(Document)
        .filter(Document.user_id == user.id)
        .order_by(Document.created_at.desc())
        .all()
    )
    quiz_rows = (
        db.query(Quiz)
        .filter(Quiz.user_id == user.id)
        .order_by(Quiz.created_at.desc())
        .all()
    )
    quiz_result_rows = (
        db.query(Quiz, QuizResult)
        .join(QuizResult, QuizResult.quiz_id == Quiz.id)
        .filter(Quiz.user_id == user.id)
        .order_by(Quiz.created_at.desc())
        .all()
    )

    usage_by_day = Counter(row.created_at.date().isoformat() for row in query_rows)
    query_usage = [DashboardPoint(label=label, value=count) for label, count in sorted(usage_by_day.items())]

    quiz_scores = []
    for quiz_row, result_row in quiz_result_rows:
        percentage = round((result_row.score / result_row.total_questions) * 100, 1) if result_row.total_questions else 0.0
        quiz_scores.append(DashboardPoint(label=quiz_row.topic, value=percentage))

    topic_counts = Counter(row.topic for row in quiz_rows)
    topic_breakdown = [DashboardPoint(label=label, value=count) for label, count in topic_counts.most_common(8)]

    recent_queries = [
        HistoryItem(
            id=row.id,
            query_text=row.query_text,
            model_used=row.model_used,
            latency_ms=row.latency_ms,
            created_at=row.created_at,
        )
        for row in query_rows[:12]
    ]

    documents = [
        UploadResponseDocument(
            id=row.id,
            file_name=row.file_name,
            file_path=row.file_path,
            created_at=row.created_at,
            chunk_count=document_chunk_lookup(row.id),
        )
        for row in document_rows
    ]

    latencies = [row.latency_ms for row in query_rows]
    quiz_percentages = [
        round((row.QuizResult.score / row.QuizResult.total_questions) * 100, 1)
        for _, result_row in quiz_result_rows
        if result_row.total_questions
    ]

    return DashboardStats(
        query_usage=query_usage,
        quiz_scores=quiz_scores,
        topic_breakdown=topic_breakdown,
        recent_queries=recent_queries,
        documents=documents,
        totals={
            "queries": float(len(query_rows)),
            "documents": float(len(document_rows)),
            "quizzes": float(len(quiz_rows)),
            "avg_latency_ms": float(round(mean(latencies), 1)) if latencies else 0.0,
            "avg_score": float(round(mean(quiz_percentages), 1)) if quiz_percentages else 0.0,
        },
    )
