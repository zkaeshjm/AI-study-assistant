from __future__ import annotations

import hashlib
import json
import logging
import socket
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

import requests

from app.core.config import Settings
from app.schemas import Difficulty, LanguageCode, QuizQuestion, SourceChunk, StudyMode
from app.services.cache import CacheService
from app.services.rag import RAGService

logger = logging.getLogger(__name__)


@dataclass(slots=True)
class GenerationOutcome:
    answer: str
    provider: str
    model_used: str
    route: str
    cached: bool
    sources: list[SourceChunk]


class LLMService:
    def __init__(self, settings: Settings, rag_service: RAGService, cache_service: CacheService) -> None:
        self.settings = settings
        self.rag_service = rag_service
        self.cache = cache_service
        self._network_status_cache: tuple[bool, datetime] | None = None

    def _network_available(self) -> bool:
        now = datetime.now(timezone.utc)
        if self._network_status_cache and (now - self._network_status_cache[1]).total_seconds() < 30:
            return self._network_status_cache[0]
        try:
            socket.create_connection(("1.1.1.1", 53), timeout=1.5).close()
            status = True
        except OSError:
            status = False
        self._network_status_cache = (status, now)
        return status

    def _nim_available(self) -> bool:
        return bool(self.settings.nim_api_url and self.settings.nim_api_key and self._network_available())

    def _route_for_question(self, question: str, mode: StudyMode, has_context: bool) -> str:
        lower = question.casefold()
        simple_keywords = {"define", "what is", "short", "example", "summarize"}
        complex_keywords = {
            "analyze",
            "compare",
            "contrast",
            "derive",
            "design",
            "proof",
            "evaluate",
            "step by step",
            "in depth",
            "why",
            "how does",
            "explain",
        }
        word_count = len(question.split())
        is_simple = word_count <= 18 and len(question) <= 120 and not any(keyword in lower for keyword in complex_keywords)
        if mode == StudyMode.topic:
            is_simple = is_simple and has_context
        if not self._nim_available():
            return "local"
        return "local" if is_simple else "nim"

    def _cache_key(self, *, kind: str, payload: dict[str, Any]) -> str:
        raw = json.dumps({"kind": kind, **payload}, sort_keys=True, default=str)
        digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()
        return f"study-assistant:{kind}:{digest}"

    def _system_prompt(self, language: LanguageCode, mode: StudyMode) -> str:
        if language == LanguageCode.ur:
            return (
                "آپ ایک اوپن سورس اسٹڈی اسسٹنٹ ہیں۔ ہمیشہ سادہ، منظم، اور مددگار جواب دیں۔ "
                "جواب میں واضح وضاحت، مرحلہ وار بریک ڈاؤن، اور عملی مثالیں شامل کریں۔"
            )
        if mode == StudyMode.topic:
            return (
                "You are an open-source study assistant. Explain the topic with definition, explanation, real-world examples, and a concise summary."
            )
        return (
            "You are an open-source study assistant. Give a clear explanation, a step-by-step breakdown, and concrete examples."
        )

    def _format_context(self, sources: list[SourceChunk]) -> str:
        if not sources:
            return "No external study notes were retrieved."
        lines = []
        for item in sources:
            lines.append(
                f"[{item.file_name} | chunk {item.chunk_index + 1} | score {item.score:.3f}] {item.text}"
            )
        return "\n".join(lines)

    def _call_nim_chat(self, messages: list[dict[str, str]]) -> str:
        endpoint = f"{self.settings.nim_api_url.rstrip('/')}/chat/completions"
        headers = {
            "Authorization": f"Bearer {self.settings.nim_api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": self.settings.nim_chat_model,
            "messages": messages,
            "temperature": 0.3,
            "max_tokens": 900,
        }
        response = requests.post(endpoint, headers=headers, json=payload, timeout=self.settings.model_timeout_seconds)
        response.raise_for_status()
        data = response.json()
        return data["choices"][0]["message"]["content"].strip()

    def _call_ollama_chat(self, messages: list[dict[str, str]]) -> str:
        endpoint = f"{self.settings.ollama_url.rstrip('/')}/api/chat"
        payload = {"model": self.settings.ollama_chat_model, "messages": messages, "stream": False}
        response = requests.post(endpoint, json=payload, timeout=self.settings.model_timeout_seconds)
        response.raise_for_status()
        data = response.json()
        if "message" in data and isinstance(data["message"], dict):
            return str(data["message"].get("content", "")).strip()
        return str(data.get("response", "")).strip()

    def _template_answer(self, question: str, language: LanguageCode, mode: StudyMode, sources: list[SourceChunk]) -> str:
        context_lines = [item.text for item in sources[:3]]
        context = " ".join(context_lines).strip()
        if language == LanguageCode.ur:
            heading = "مطالعہ کا جواب"
            summary_label = "خلاصہ"
            steps_label = "مرحلہ وار"
            examples_label = "مثالیں"
        else:
            heading = "Study answer"
            summary_label = "Summary"
            steps_label = "Step-by-step"
            examples_label = "Examples"

        pieces = [f"{heading}: {question}"]
        if mode == StudyMode.topic:
            if language == LanguageCode.ur:
                pieces.append(f"{summary_label}: یہ موضوع دستیاب نوٹس کی مدد سے سادہ اور منظم انداز میں سمجھایا گیا ہے۔")
            else:
                pieces.append(f"{summary_label}: The topic is explained using the available study notes and a concise learning structure.")
        else:
            if language == LanguageCode.ur:
                pieces.append(f"{summary_label}: یہ جواب اصل خیال پر فوکس کرتا ہے اور اسے عملی انداز میں بیان کرتا ہے۔")
            else:
                pieces.append(f"{summary_label}: This answer focuses on the most relevant idea and keeps the explanation practical.")
        if context:
            if language == LanguageCode.ur:
                pieces.append(f"متعلقہ نوٹس: {context}")
            else:
                pieces.append(f"Relevant notes: {context}")
        if language == LanguageCode.ur:
            pieces.append(f"{steps_label}: 1) بنیادی خیال پہچانیں۔ 2) اسے چھوٹے حصوں میں تقسیم کریں۔ 3) کسی مثال سے جوڑیں۔")
            pieces.append(f"{examples_label}: درسی تعریف، کلاس روم کی مثال، یا روزمرہ زندگی کا منظر استعمال کریں۔")
        else:
            pieces.append(f"{steps_label}: 1) Identify the core idea. 2) Break it into smaller concepts. 3) Connect it to an example.")
            pieces.append(f"{examples_label}: Use a textbook definition, a classroom analogy, or a real-world scenario.")
        return "\n\n".join(pieces)

    def _build_messages(self, *, question: str, mode: StudyMode, language: LanguageCode, sources: list[SourceChunk]) -> list[dict[str, str]]:
        context_block = self._format_context(sources)
        if language == LanguageCode.ur:
            user_prompt = (
                f"سوال: {question}\n\n"
                f"مطالعہ کے نوٹس:\n{context_block}\n\n"
                "براہِ کرم جواب کو واضح، منظم، اور تعلیمی انداز میں دیں۔"
            )
        elif mode == StudyMode.topic:
            user_prompt = (
                f"Topic: {question}\n\n"
                f"Study notes:\n{context_block}\n\n"
                "Include definition, explanation, real-world examples, and a concise summary."
            )
        else:
            user_prompt = (
                f"Question: {question}\n\n"
                f"Study notes:\n{context_block}\n\n"
                "Include a clear explanation, step-by-step breakdown, and examples."
            )
        return [
            {"role": "system", "content": self._system_prompt(language, mode)},
            {"role": "user", "content": user_prompt},
        ]

    def answer_question(
        self,
        *,
        question: str,
        user_id: str,
        mode: StudyMode,
        language: LanguageCode,
        document_ids: list[str] | None,
    ) -> GenerationOutcome:
        sources = self.rag_service.retrieve(question, user_id=user_id, document_ids=document_ids, top_k=self.settings.max_rag_chunks)
        route = self._route_for_question(question, mode, bool(sources))
        cache_key = self._cache_key(
            kind="ask",
            payload={
                "question": question,
                "user_id": user_id,
                "mode": mode.value,
                "language": language.value,
                "document_ids": document_ids or [],
                "route": route,
                "sources": [item.text for item in sources],
            },
        )
        cached_value = self.cache.get(cache_key)
        if cached_value:
            return GenerationOutcome(
                answer=str(cached_value["answer"]),
                provider=str(cached_value["provider"]),
                model_used=str(cached_value["model_used"]),
                route=str(cached_value["route"]),
                cached=True,
                sources=sources,
            )

        messages = self._build_messages(question=question, mode=mode, language=language, sources=sources)
        provider = "Template"
        model_used = "local"
        answer = self._template_answer(question, language, mode, sources)
        try:
            if route == "nim" and self._nim_available():
                answer = self._call_nim_chat(messages)
                provider = "NIM"
                model_used = "nim"
            else:
                answer = self._call_ollama_chat(messages)
                provider = "Ollama"
                model_used = "local"
        except Exception as exc:
            logger.warning("Model call failed, using template fallback: %s", exc)
            provider = "Template"
            model_used = "local"
            answer = self._template_answer(question, language, mode, sources)

        self.cache.set(
            cache_key,
            {
                "answer": answer,
                "provider": provider,
                "model_used": model_used,
                "route": route,
            },
        )
        return GenerationOutcome(answer=answer, provider=provider, model_used=model_used, route=route, cached=False, sources=sources)

    def _quiz_system_prompt(self, language: LanguageCode) -> str:
        if language == LanguageCode.ur:
            return (
                "آپ ایک کوئز جنریٹر ہیں۔ صرف درست JSON واپس کریں جس میں سوالات ہوں۔ "
                "ہر MCQ میں 4 آپشنز، ایک درست جواب، اور مختصر وضاحت شامل ہو۔"
            )
        return (
            "You are a quiz generator. Return valid JSON only. Include MCQs with four options, one correct answer, and short questions."
        )

    def _quiz_template(self, topic: str, difficulty: Difficulty, question_count: int, language: LanguageCode) -> list[QuizQuestion]:
        questions: list[QuizQuestion] = []
        for index in range(question_count):
            if index % 2 == 0:
                if language == LanguageCode.ur:
                    question_text = f"{topic} کے بارے میں کون سا بیان سب سے درست ہے؟"
                    options = [
                        f"{topic} کا بنیادی تصور",
                        f"{topic} کے بارے میں ایک قریب لیکن غلط خیال",
                        "ایک غیر متعلقہ تعریف",
                        "ایک تاریخی بات جو موضوع سے تعلق نہیں رکھتی",
                    ]
                    correct_answer = f"{topic} کا بنیادی تصور"
                    explanation = f"{topic} کو سمجھنے کے لیے اس کے بنیادی تصور اور عملی استعمال پر توجہ دیں۔"
                else:
                    question_text = f"Which statement best describes {topic} ({difficulty.value})?"
                    options = [
                        f"Core concept of {topic}",
                        f"A related but incorrect idea about {topic}",
                        f"An unrelated definition",
                        f"A historical distraction",
                    ]
                    correct_answer = f"Core concept of {topic}"
                    explanation = f"{topic} is understood by focusing on the core concept and its practical use."
                questions.append(
                    QuizQuestion(
                        id=f"q{index + 1}",
                        type="mcq",
                        question=question_text,
                        options=options,
                        correct_answer=correct_answer,
                        explanation=explanation,
                    )
                )
            else:
                if language == LanguageCode.ur:
                    question_text = f"{topic} کے ایک حقیقی دنیا میں استعمال کی وضاحت کریں۔"
                    correct_answer = f"{topic} کا ایک عملی استعمال"
                    explanation = f"{topic} کا عملی استعمال کسی حقیقی منظر یا مسئلے سے جوڑ کر سمجھایا جانا چاہیے۔"
                else:
                    question_text = f"Explain one real-world use of {topic}."
                    correct_answer = f"A practical application of {topic}"
                    explanation = f"A real-world use of {topic} should connect theory with a concrete scenario."
                questions.append(
                    QuizQuestion(
                        id=f"q{index + 1}",
                        type="short",
                        question=question_text,
                        correct_answer=correct_answer,
                        explanation=explanation,
                    )
                )
        return questions

    def generate_quiz(self, *, topic: str, difficulty: Difficulty, question_count: int, language: LanguageCode) -> list[QuizQuestion]:
        cache_key = self._cache_key(
            kind="quiz",
            payload={"topic": topic, "difficulty": difficulty.value, "question_count": question_count, "language": language.value},
        )
        cached_value = self.cache.get(cache_key)
        if cached_value:
            return [QuizQuestion.model_validate(item) for item in cached_value]

        prompt = (
            f"Topic: {topic}\n"
            f"Difficulty: {difficulty.value}\n"
            f"Question count: {question_count}\n"
            "Return JSON with a top-level key named questions."
        )
        messages = [
            {"role": "system", "content": self._quiz_system_prompt(language)},
            {"role": "user", "content": prompt},
        ]

        try:
            if self._nim_available():
                raw = self._call_nim_chat(messages)
            else:
                raw = self._call_ollama_chat(messages)
            parsed = self._parse_quiz_payload(raw)
            questions = parsed or self._quiz_template(topic, difficulty, question_count, language)
        except Exception as exc:
            logger.warning("Quiz generation failed, using template fallback: %s", exc)
            questions = self._quiz_template(topic, difficulty, question_count, language)

        self.cache.set(cache_key, [question.model_dump() for question in questions])
        return questions

    def _parse_quiz_payload(self, raw: str) -> list[QuizQuestion] | None:
        try:
            payload = json.loads(raw)
        except json.JSONDecodeError:
            match = re.search(r"\{.*\}", raw, flags=re.DOTALL)
            if not match:
                return None
            payload = json.loads(match.group(0))
        questions_data = payload.get("questions") if isinstance(payload, dict) else None
        if not isinstance(questions_data, list):
            return None
        questions: list[QuizQuestion] = []
        for item in questions_data:
            if not isinstance(item, dict):
                continue
            questions.append(QuizQuestion.model_validate(item))
        return questions or None
