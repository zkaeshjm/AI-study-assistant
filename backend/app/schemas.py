from __future__ import annotations

from datetime import datetime
from enum import Enum
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ORMBaseModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class LanguageCode(str, Enum):
    en = "en"
    ur = "ur"


class StudyMode(str, Enum):
    chat = "chat"
    topic = "topic"


class Difficulty(str, Enum):
    easy = "easy"
    medium = "medium"
    hard = "hard"


class QuestionType(str, Enum):
    mcq = "mcq"
    short = "short"


class AskRequest(BaseModel):
    query_text: str = Field(min_length=2)
    user_id: UUID | None = None
    mode: StudyMode = StudyMode.chat
    language: LanguageCode = LanguageCode.en
    document_ids: list[UUID] = Field(default_factory=list)


class SourceChunk(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    document_id: UUID = Field(alias="documentId")
    file_name: str = Field(alias="fileName")
    chunk_index: int = Field(alias="chunkIndex")
    score: float
    text: str


class AskResponse(BaseModel):
    query_id: UUID
    response_id: UUID
    answer: str
    model_used: str
    provider: str
    route: str
    latency_ms: int
    cached: bool = False
    sources: list[SourceChunk] = Field(default_factory=list)


class UploadResponseDocument(BaseModel):
    id: UUID
    file_name: str
    file_path: str
    created_at: datetime
    chunk_count: int


class UploadResponse(BaseModel):
    document: UploadResponseDocument
    message: str


class QuizQuestion(BaseModel):
    id: str
    type: QuestionType
    question: str
    options: list[str] = Field(default_factory=list)
    correct_answer: str | None = None
    explanation: str | None = None


class QuizRequest(BaseModel):
    topic: str = Field(min_length=2)
    difficulty: Difficulty = Difficulty.medium
    question_count: int = Field(default=5, ge=3, le=10)
    language: LanguageCode = LanguageCode.en
    user_id: UUID | None = None


class QuizResponse(BaseModel):
    quiz_id: UUID
    topic: str
    difficulty: Difficulty
    questions: list[QuizQuestion]


class QuizAnswer(BaseModel):
    question_id: str
    answer: str


class QuizSubmitRequest(BaseModel):
    quiz_id: UUID
    answers: list[QuizAnswer] = Field(default_factory=list)


class QuizSubmitResponse(BaseModel):
    quiz_result_id: UUID
    score: int
    total_questions: int
    percentage: float


class RatingUpdateRequest(BaseModel):
    rating: int = Field(ge=1, le=5)


class RatingUpdateResponse(BaseModel):
    response_id: UUID
    rating: int


class HealthResponse(BaseModel):
    status: str
    backend: str
    model_mode: str
    vector_mode: str
    demo_user_id: UUID


class HistoryItem(BaseModel):
    id: UUID
    query_text: str
    model_used: str
    latency_ms: int
    created_at: datetime


class DashboardPoint(BaseModel):
    label: str
    value: float


class DashboardStats(BaseModel):
    query_usage: list[DashboardPoint] = Field(default_factory=list)
    quiz_scores: list[DashboardPoint] = Field(default_factory=list)
    topic_breakdown: list[DashboardPoint] = Field(default_factory=list)
    recent_queries: list[HistoryItem] = Field(default_factory=list)
    documents: list[UploadResponseDocument] = Field(default_factory=list)
    totals: dict[str, float] = Field(default_factory=dict)
