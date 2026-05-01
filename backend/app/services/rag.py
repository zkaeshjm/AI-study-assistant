from __future__ import annotations

import hashlib
import json
import logging
import math
import re
from dataclasses import asdict, dataclass
from pathlib import Path
from threading import RLock
from typing import Any

import numpy as np

from app.core.config import Settings
from app.schemas import SourceChunk

logger = logging.getLogger(__name__)

try:  # pragma: no cover - optional dependency
    import faiss  # type: ignore

    FAISS_AVAILABLE = True
except Exception:  # pragma: no cover - fallback path
    faiss = None
    FAISS_AVAILABLE = False


@dataclass(slots=True)
class ChunkRecord:
    chunk_id: str
    document_id: str
    user_id: str
    file_name: str
    file_path: str
    chunk_index: int
    text: str


class _HashingEmbedder:
    def __init__(self, dimensions: int = 384) -> None:
        self.dimensions = dimensions

    def encode(self, texts: list[str]) -> np.ndarray:
        vectors = np.zeros((len(texts), self.dimensions), dtype=np.float32)
        for row_index, text in enumerate(texts):
            tokens = re.findall(r"[\w']+", text.casefold())
            for token in tokens:
                digest = hashlib.blake2b(token.encode("utf-8"), digest_size=8).digest()
                bucket = int.from_bytes(digest, byteorder="big") % self.dimensions
                vectors[row_index, bucket] += 1.0
            norm = np.linalg.norm(vectors[row_index])
            if norm:
                vectors[row_index] /= norm
        return vectors


class _SentenceTransformerEmbedder:
    def __init__(self, model_name: str) -> None:
        self.model_name = model_name
        self._model = None
        self._hash_fallback = _HashingEmbedder()
        self.dimensions = 384

    def _load(self) -> None:
        if self._model is not None:
            return
        try:
            from sentence_transformers import SentenceTransformer

            self._model = SentenceTransformer(self.model_name)
            self.dimensions = int(self._model.get_sentence_embedding_dimension())
        except Exception as exc:  # pragma: no cover - startup resilience
            logger.warning("SentenceTransformer unavailable, falling back to hashing embeddings: %s", exc)
            self._model = None

    def encode(self, texts: list[str]) -> np.ndarray:
        self._load()
        if self._model is None:
            return self._hash_fallback.encode(texts)
        try:
            embeddings = self._model.encode(texts, convert_to_numpy=True, normalize_embeddings=True)
            return np.asarray(embeddings, dtype=np.float32)
        except Exception as exc:  # pragma: no cover - runtime resilience
            logger.warning("Embedding inference failed, falling back to hashing embeddings: %s", exc)
            return self._hash_fallback.encode(texts)


class RAGService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.vector_dir = Path(settings.vector_dir)
        self.vector_dir.mkdir(parents=True, exist_ok=True)
        self.index_file = self.vector_dir / "index.faiss"
        self.metadata_file = self.vector_dir / "metadata.json"
        self.embeddings_file = self.vector_dir / "embeddings.npz"
        self.lock = RLock()
        self.metadata: list[ChunkRecord] = []
        self.embeddings: np.ndarray | None = None
        self.index = None
        self.embedder = _SentenceTransformerEmbedder(settings.local_embedding_model)
        self._load_store()

    @property
    def using_faiss(self) -> bool:
        return FAISS_AVAILABLE and self.index is not None

    @property
    def embedding_dimension(self) -> int:
        return self.embedder.dimensions

    def _load_store(self) -> None:
        if self.metadata_file.exists():
            try:
                raw = json.loads(self.metadata_file.read_text(encoding="utf-8"))
                self.metadata = [ChunkRecord(**item) for item in raw]
            except Exception as exc:  # pragma: no cover - startup resilience
                logger.warning("Failed to load vector metadata: %s", exc)
                self.metadata = []
        if FAISS_AVAILABLE and self.index_file.exists():
            try:
                self.index = faiss.read_index(str(self.index_file))
            except Exception as exc:  # pragma: no cover - startup resilience
                logger.warning("Failed to load FAISS index: %s", exc)
                self.index = None
        if not FAISS_AVAILABLE and self.embeddings_file.exists():
            try:
                loaded = np.load(self.embeddings_file, allow_pickle=False)
                self.embeddings = loaded["embeddings"]
            except Exception as exc:  # pragma: no cover - startup resilience
                logger.warning("Failed to load fallback embeddings: %s", exc)
                self.embeddings = None

    def _save_metadata(self) -> None:
        self.metadata_file.write_text(
            json.dumps([asdict(item) for item in self.metadata], ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

    def _save_fallback_embeddings(self) -> None:
        if self.embeddings is None:
            return
        np.savez_compressed(self.embeddings_file, embeddings=self.embeddings)

    def _save_faiss_index(self) -> None:
        if self.index is None or not FAISS_AVAILABLE:
            return
        faiss.write_index(self.index, str(self.index_file))

    def chunk_text(self, text: str, chunk_size: int = 180, overlap: int = 35) -> list[str]:
        words = re.findall(r"\S+", text.replace("\r", " ").replace("\n", " "))
        if not words:
            return []
        if len(words) <= chunk_size:
            return [" ".join(words).strip()]
        chunks: list[str] = []
        step = max(1, chunk_size - overlap)
        for start in range(0, len(words), step):
            chunk = " ".join(words[start : start + chunk_size]).strip()
            if chunk:
                chunks.append(chunk)
            if start + chunk_size >= len(words):
                break
        return chunks

    def extract_pdf_text(self, file_path: str) -> str:
        path = Path(file_path)
        try:
            import fitz  # type: ignore

            document = fitz.open(path)
            page_text = [page.get_text() for page in document]
            extracted = "\n".join(piece for piece in page_text if piece.strip())
            if extracted.strip():
                return extracted
        except Exception as exc:
            logger.info("PyMuPDF extraction failed for %s: %s", path.name, exc)

        try:
            import pdfplumber  # type: ignore

            with pdfplumber.open(str(path)) as pdf:
                extracted = "\n".join((page.extract_text() or "") for page in pdf.pages)
                if extracted.strip():
                    return extracted
        except Exception as exc:
            logger.warning("PDF extraction failed for %s: %s", path.name, exc)

        raise RuntimeError(f"Unable to extract text from PDF: {path.name}")

    def _embed_texts(self, texts: list[str]) -> np.ndarray:
        embeddings = self.embedder.encode(texts)
        if embeddings.ndim == 1:
            embeddings = embeddings.reshape(1, -1)
        return np.asarray(embeddings, dtype=np.float32)

    def add_document(self, *, document_id: str, user_id: str, file_name: str, file_path: str) -> int:
        extracted_text = self.extract_pdf_text(file_path)
        chunks = self.chunk_text(extracted_text)
        if not chunks:
            chunks = [extracted_text.strip()]
        embeddings = self._embed_texts(chunks)

        with self.lock:
            existing_count = len(self.metadata)
            for index, chunk in enumerate(chunks):
                self.metadata.append(
                    ChunkRecord(
                        chunk_id=f"{document_id}:{index}",
                        document_id=document_id,
                        user_id=user_id,
                        file_name=file_name,
                        file_path=file_path,
                        chunk_index=index,
                        text=chunk,
                    )
                )
            if FAISS_AVAILABLE:
                if self.index is None:
                    self.index = faiss.IndexFlatIP(int(embeddings.shape[1]))
                self.index.add(embeddings)
                self._save_faiss_index()
            else:
                self.embeddings = embeddings if self.embeddings is None else np.vstack([self.embeddings, embeddings])
                self._save_fallback_embeddings()
            self._save_metadata()

        return len(chunks)

    def document_chunk_count(self, document_id: str) -> int:
        return sum(1 for item in self.metadata if item.document_id == str(document_id))

    def retrieve(self, query: str, *, user_id: str, document_ids: list[str] | None = None, top_k: int | None = None) -> list[SourceChunk]:
        if not self.metadata:
            return []
        top_k = top_k or self.settings.max_rag_chunks
        query_embedding = self._embed_texts([query])
        candidates: list[tuple[int, float]] = []
        search_k = min(len(self.metadata), max(top_k * 8, 20))

        if FAISS_AVAILABLE and self.index is not None:
            scores, indices = self.index.search(query_embedding, search_k)
            for score, index in zip(scores[0].tolist(), indices[0].tolist()):
                if index >= 0:
                    candidates.append((index, float(score)))
        elif self.embeddings is not None and len(self.embeddings) > 0:
            scores = (self.embeddings @ query_embedding.T).reshape(-1)
            ranked_indices = np.argsort(scores)[::-1][:search_k]
            candidates = [(int(index), float(scores[index])) for index in ranked_indices]
        else:
            return []

        filtered: list[SourceChunk] = []
        document_filter = {str(item) for item in document_ids or []} if document_ids else None
        for index, score in candidates:
            record = self.metadata[index]
            if record.user_id != str(user_id):
                continue
            if document_filter and record.document_id not in document_filter:
                continue
            filtered.append(
                SourceChunk(
                    document_id=record.document_id,
                    file_name=record.file_name,
                    chunk_index=record.chunk_index,
                    score=round(score, 4),
                    text=record.text,
                )
            )
            if len(filtered) >= top_k:
                break
        return filtered
