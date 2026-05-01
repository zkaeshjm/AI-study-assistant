from __future__ import annotations

import re
from dataclasses import dataclass
from difflib import SequenceMatcher
from typing import Any

from app.schemas import QuizQuestion


@dataclass(slots=True)
class QuizScoreResult:
    score: int
    total_questions: int


def normalize_answer(value: str) -> str:
    collapsed = re.sub(r"\s+", " ", value or "").strip().casefold()
    return re.sub(r"[^\w\s]", "", collapsed)


def _matches_mcq(submitted: str, correct: str, options: list[str]) -> bool:
    submitted_norm = normalize_answer(submitted)
    correct_norm = normalize_answer(correct)
    option_map = {
        "a": options[0] if len(options) > 0 else "",
        "b": options[1] if len(options) > 1 else "",
        "c": options[2] if len(options) > 2 else "",
        "d": options[3] if len(options) > 3 else "",
    }
    if submitted_norm == correct_norm:
        return True
    if submitted_norm in option_map and normalize_answer(option_map[submitted_norm]) == correct_norm:
        return True
    return any(normalize_answer(option) == submitted_norm and normalize_answer(option) == correct_norm for option in options)


def _matches_short_answer(submitted: str, correct: str) -> bool:
    submitted_norm = normalize_answer(submitted)
    correct_norm = normalize_answer(correct)
    if not submitted_norm or not correct_norm:
        return False
    if submitted_norm == correct_norm:
        return True
    if submitted_norm in correct_norm or correct_norm in submitted_norm:
        return True
    return SequenceMatcher(None, submitted_norm, correct_norm).ratio() >= 0.78


def score_quiz(questions: list[dict[str, Any]] | list[QuizQuestion], answers: dict[str, str]) -> QuizScoreResult:
    score = 0
    for raw_question in questions:
        question = raw_question.model_dump() if isinstance(raw_question, QuizQuestion) else raw_question
        submitted = answers.get(str(question.get("id", "")), "")
        correct = str(question.get("correct_answer") or "")
        if not correct:
            continue
        if question.get("type") == "mcq":
            if _matches_mcq(submitted, correct, list(question.get("options", []))):
                score += 1
        else:
            if _matches_short_answer(submitted, correct):
                score += 1
    return QuizScoreResult(score=score, total_questions=len(questions))
