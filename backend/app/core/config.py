from functools import lru_cache
from typing import Any

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = Field(default="AI Study Assistant", alias="APP_NAME")
    app_env: str = Field(default="development", alias="APP_ENV")
    database_url: str = Field(
        default="postgresql://postgres:postgres@localhost:5432/ai_study_assistant",
        alias="DATABASE_URL",
    )
    backend_url: str = Field(default="http://localhost:8000", alias="BACKEND_URL")
    frontend_origin: str = Field(default="http://localhost:3000", alias="FRONTEND_ORIGIN")
    storage_dir: str = Field(default="backend/storage", alias="STORAGE_DIR")
    upload_dir: str = Field(default="backend/storage/uploads", alias="UPLOAD_DIR")
    vector_dir: str = Field(default="backend/storage/vectors", alias="VECTOR_DIR")
    redis_url: str | None = Field(default=None, alias="REDIS_URL")
    nim_api_url: str | None = Field(default=None, alias="NIM_API_URL")
    nim_api_key: str | None = Field(default=None, alias="NIM_API_KEY")
    nim_chat_model: str = Field(default="meta/llama-3.1-8b-instruct", alias="NIM_CHAT_MODEL")
    nim_embeddings_model: str = Field(default="nvidia/nv-embedqa-e5-v5", alias="NIM_EMBEDDINGS_MODEL")
    use_nim_embeddings: bool = Field(default=False, alias="USE_NIM_EMBEDDINGS")
    ollama_url: str = Field(default="http://localhost:11434", alias="OLLAMA_URL")
    ollama_chat_model: str = Field(default="llama3.2:3b-instruct", alias="OLLAMA_CHAT_MODEL")
    ollama_embeddings_model: str = Field(default="nomic-embed-text", alias="OLLAMA_EMBEDDINGS_MODEL")
    model_timeout_seconds: int = Field(default=90, alias="MODEL_TIMEOUT_SECONDS")
    auto_create_db: bool = Field(default=True, alias="AUTO_CREATE_DB")
    max_rag_chunks: int = Field(default=5, alias="MAX_RAG_CHUNKS")
    local_embedding_model: str = Field(
        default="sentence-transformers/all-MiniLM-L6-v2",
        alias="LOCAL_EMBEDDING_MODEL",
    )
    request_cache_ttl_seconds: int = Field(default=300, alias="REQUEST_CACHE_TTL_SECONDS")
    cors_origins: list[str] = Field(
        default_factory=lambda: ["http://localhost:3000", "http://127.0.0.1:3000"],
        alias="CORS_ORIGINS",
    )

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: Any) -> list[str]:
        if value is None:
            return ["http://localhost:3000", "http://127.0.0.1:3000"]
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        if isinstance(value, list):
            return value
        return [str(value)]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
