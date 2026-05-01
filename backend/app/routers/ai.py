from __future__ import annotations

import time
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.db.models import Query, Quiz, QuizResult, Response as QueryResponse
from app.db.session import get_db
from app.schemas import (
    AskRequest,
    AskResponse,
    QuizRequest,
    QuizResponse,
    QuizSubmitRequest,
    QuizSubmitResponse,
    RatingUpdateRequest,
    RatingUpdateResponse,
)
from app.services.quiz import score_quiz
from app.services.users import resolve_user

router = APIRouter(tags=["assistant"])


@router.post("/ask", response_model=AskResponse)
def ask_question(request: Request, payload: AskRequest, db: Session = Depends(get_db)) -> AskResponse:
    user = resolve_user(db, payload.user_id)
    llm_service = request.app.state.llm
    document_ids = [str(document_id) for document_id in payload.document_ids]
    started_at = time.perf_counter()
    outcome = llm_service.answer_question(
        question=payload.query_text,
        user_id=str(user.id),
        mode=payload.mode,
        language=payload.language,
        document_ids=document_ids,
    )
    latency_ms = max(1, int((time.perf_counter() - started_at) * 1000))

    query_row = Query(
        user_id=user.id,
        query_text=payload.query_text,
        model_used=outcome.model_used,
        latency_ms=latency_ms,
    )
    db.add(query_row)
    db.flush()

    response_row = QueryResponse(query_id=query_row.id, answer=outcome.answer, rating=None)
    db.add(response_row)
    db.commit()
    db.refresh(query_row)
    db.refresh(response_row)

    return AskResponse(
        query_id=query_row.id,
        response_id=response_row.id,
        answer=outcome.answer,
        model_used=outcome.model_used,
        provider=outcome.provider,
        route=outcome.route,
        latency_ms=latency_ms,
        cached=outcome.cached,
        sources=outcome.sources,
    )


@router.post("/quiz", response_model=QuizResponse)
def generate_quiz(request: Request, payload: QuizRequest, db: Session = Depends(get_db)) -> QuizResponse:
    user = resolve_user(db, payload.user_id)
    llm_service = request.app.state.llm
    questions = llm_service.generate_quiz(
        topic=payload.topic,
        difficulty=payload.difficulty,
        question_count=payload.question_count,
        language=payload.language,
    )
    quiz_row = Quiz(
        user_id=user.id,
        topic=payload.topic,
        difficulty=payload.difficulty.value,
        payload={
            "topic": payload.topic,
            "difficulty": payload.difficulty.value,
            "language": payload.language.value,
            "questions": [question.model_dump() for question in questions],
        },
    )
    db.add(quiz_row)
    db.commit()
    db.refresh(quiz_row)

    return QuizResponse(
        quiz_id=quiz_row.id,
        topic=quiz_row.topic,
        difficulty=payload.difficulty,
        questions=questions,
    )


@router.post("/quiz/submit", response_model=QuizSubmitResponse)
def submit_quiz(payload: QuizSubmitRequest, db: Session = Depends(get_db)) -> QuizSubmitResponse:
    quiz_row = db.get(Quiz, payload.quiz_id)
    if quiz_row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found")

    questions = list(quiz_row.payload.get("questions", []))
    answer_map = {answer.question_id: answer.answer for answer in payload.answers}
    score_result = score_quiz(questions, answer_map)

    result_row = QuizResult(quiz_id=quiz_row.id, score=score_result.score, total_questions=score_result.total_questions)
    db.add(result_row)
    db.commit()
    db.refresh(result_row)

    percentage = round((score_result.score / score_result.total_questions) * 100, 1) if score_result.total_questions else 0.0
    return QuizSubmitResponse(
        quiz_result_id=result_row.id,
        score=score_result.score,
        total_questions=score_result.total_questions,
        percentage=percentage,
    )


@router.post("/responses/{response_id}/rating", response_model=RatingUpdateResponse)
def rate_response(response_id: UUID, payload: RatingUpdateRequest, db: Session = Depends(get_db)) -> RatingUpdateResponse:
    response_row = db.get(QueryResponse, response_id)
    if response_row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Response not found")
    response_row.rating = payload.rating
    db.commit()
    db.refresh(response_row)
    return RatingUpdateResponse(response_id=response_row.id, rating=response_row.rating or payload.rating)
