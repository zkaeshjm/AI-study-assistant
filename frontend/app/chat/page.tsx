"use client";

import { useMemo, useRef, useState } from "react";
import {
  Bot,
  Languages,
  LoaderCircle,
  Mic,
  SendHorizontal,
  Sparkles,
  Star,
  User,
} from "lucide-react";

import { type AskResponse, type LanguageCode, type SourceChunk, type StudyMode } from "@shared/types";
import { cn } from "@/lib/utils";

const quickPrompts = [
  "Explain the water cycle in simple steps.",
  "What is the difference between photosynthesis and respiration?",
  "Summarize the uploaded notes with examples.",
  "اردو میں 'machine learning' کی وضاحت کریں۔",
];

type ChatTurn = {
  id: string;
  question: string;
  answer: string;
  responseId: string;
  modelUsed: string;
  provider: string;
  route: string;
  latencyMs: number;
  sources: SourceChunk[];
  rating: number | null;
  mode: StudyMode;
  language: LanguageCode;
};

export default function ChatPage() {
  const [question, setQuestion] = useState("");
  const [mode, setMode] = useState<StudyMode>("chat");
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voiceListening, setVoiceListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const latestTurn = turns[0] ?? null;

  const placeholder = useMemo(
    () => (language === "ur" ? "اپنا سوال یہاں لکھیں..." : "Ask a question, topic, or request a study explanation..."),
    [language],
  );

  const startVoiceCapture = () => {
    const speechWindow = window as typeof window & {
      SpeechRecognition?: any;
      webkitSpeechRecognition?: any;
    };
    const SpeechRecognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Voice input is not supported in this browser.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = language === "ur" ? "ur-PK" : "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event: any) => {
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      setQuestion(transcript);
    };
    recognition.onerror = () => {
      setVoiceListening(false);
    };
    recognition.onend = () => {
      setVoiceListening(false);
    };
    recognition.start();
    recognitionRef.current = recognition;
    setVoiceListening(true);
    setError(null);
  };

  const submitQuestion = async () => {
    if (!question.trim() || loading) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query_text: question.trim(),
          mode,
          language,
        }),
      });

      if (!response.ok) {
        const details = await response.text();
        throw new Error(details || "Failed to answer the question.");
      }

      const payload = (await response.json()) as AskResponse;
      setTurns((current) => [
        {
          id: payload.response_id,
          question: question.trim(),
          answer: payload.answer,
          responseId: payload.response_id,
          modelUsed: payload.model_used,
          provider: payload.provider,
          route: payload.route,
          latencyMs: payload.latency_ms,
          sources: payload.sources,
          rating: null,
          mode,
          language,
        },
        ...current,
      ]);
      setQuestion("");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const rateAnswer = async (responseId: string, rating: number) => {
    try {
      const response = await fetch(`/api/responses/${responseId}/rating`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating }),
      });
      if (!response.ok) {
        return;
      }
      setTurns((current) => current.map((turn) => (turn.responseId === responseId ? { ...turn, rating } : turn)));
    } catch {
      // ignore rating errors to keep the chat flow smooth
    }
  };

  const inputDirection = language === "ur" ? "rtl" : "ltr";

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.8fr)]">
      <section className="space-y-6">
        <div className="rounded-[30px] border border-[var(--border)] bg-[var(--surface-strong)] p-5 shadow-glass">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[11px] uppercase tracking-[0.28em] text-[var(--muted)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                Hybrid study chat
              </div>
              <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight">
                Ask anything from your notes or course topic
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--muted)]">
                Use the local Ollama fallback when you are offline and route to NVIDIA NIM for longer or more complex prompts.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setMode("chat")}
                className={cn(
                  "rounded-full border px-4 py-2 text-sm font-medium transition",
                  mode === "chat"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--foreground)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]",
                )}
              >
                Chat
              </button>
              <button
                type="button"
                onClick={() => setMode("topic")}
                className={cn(
                  "rounded-full border px-4 py-2 text-sm font-medium transition",
                  mode === "topic"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--foreground)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]",
                )}
              >
                Topic explanation
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <select
              value={language}
              onChange={(event) => setLanguage(event.target.value as LanguageCode)}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--accent)]"
            >
              <option value="en">English</option>
              <option value="ur">اردو</option>
            </select>
            <button
              type="button"
              onClick={startVoiceCapture}
              className={cn(
                "inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-medium transition",
                voiceListening
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--foreground)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--foreground)]",
              )}
            >
              <Mic className="h-4 w-4" />
              {voiceListening ? "Listening" : "Voice input"}
            </button>
            <button
              type="button"
              onClick={submitQuestion}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-[var(--accent-contrast)] transition hover:translate-y-[-1px] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <SendHorizontal className="h-4 w-4" />}
              {loading ? "Thinking" : "Ask"}
            </button>
          </div>

          <textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder={placeholder}
            dir={inputDirection}
            rows={5}
            className="mt-4 w-full rounded-[24px] border border-[var(--border)] bg-[var(--surface)] px-4 py-4 text-base text-[var(--foreground)] outline-none transition placeholder:text-[var(--muted)] focus:border-[var(--accent)]"
          />

          {error ? (
            <div className="mt-4 rounded-2xl border border-[color:var(--danger)]/30 bg-[color:var(--danger)]/10 px-4 py-3 text-sm text-[var(--foreground)]">
              {error}
            </div>
          ) : null}

          <div className="mt-5 flex flex-wrap gap-2">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => setQuestion(prompt)}
                className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--foreground)]"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {turns.length === 0 ? (
            <div className="rounded-[28px] border border-dashed border-[var(--border)] bg-[var(--surface-strong)] p-8 text-center text-sm text-[var(--muted)] shadow-glass">
              Your answers will appear here. Start with a quick question or switch to topic mode.
            </div>
          ) : null}

          {turns.map((turn) => (
            <article key={turn.id} className="rounded-[28px] border border-[var(--border)] bg-[var(--surface-strong)] p-5 shadow-glass">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[11px] uppercase tracking-[0.26em] text-[var(--muted)]">
                  <Bot className="h-3.5 w-3.5 text-[var(--accent)]" />
                  {turn.provider} · {turn.modelUsed}
                </div>
                <div className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{turn.latencyMs} ms</div>
              </div>

              <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-4">
                <div className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Question</div>
                <div className="mt-2 text-[var(--foreground)]">{turn.question}</div>
              </div>

              <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-4" dir={turn.language === "ur" ? "rtl" : "ltr"}>
                <div className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Answer</div>
                <div className="mt-2 whitespace-pre-wrap leading-7 text-[var(--foreground)]">{turn.answer}</div>
              </div>

              {turn.sources.length > 0 ? (
                <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-4">
                  <div className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Sources</div>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    {turn.sources.map((source) => (
                      <div key={`${source.documentId}-${source.chunkIndex}`} className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-3">
                        <div className="flex items-center justify-between gap-2 text-xs uppercase tracking-[0.22em] text-[var(--muted)]">
                          <span className="truncate">{source.fileName}</span>
                          <span>{source.score.toFixed(3)}</span>
                        </div>
                        <div className="mt-2 text-sm text-[var(--foreground)]">{source.text}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
                  Route: {turn.route}
                </span>
                <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
                  Model: {turn.modelUsed}
                </span>
                {turn.rating ? (
                  <span className="rounded-full border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-1 text-xs uppercase tracking-[0.2em] text-[var(--foreground)]">
                    Rated {turn.rating}/5
                  </span>
                ) : null}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <div className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Rate answer</div>
                {Array.from({ length: 5 }).map((_, index) => {
                  const rating = index + 1;
                  return (
                    <button
                      key={rating}
                      type="button"
                      onClick={() => rateAnswer(turn.responseId, rating)}
                      className={cn(
                        "rounded-full border px-3 py-2 transition",
                        turn.rating && rating <= turn.rating
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--foreground)]"
                          : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--foreground)]",
                      )}
                    >
                      <Star className="h-4 w-4" />
                    </button>
                  );
                })}
              </div>
            </article>
          ))}
        </div>
      </section>

      <aside className="space-y-6">
        <div className="rounded-[30px] border border-[var(--border)] bg-[var(--surface-strong)] p-5 shadow-glass">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
            <User className="h-4 w-4 text-[var(--accent)]" />
            Study tips
          </div>
          <ul className="mt-4 space-y-3 text-sm leading-6 text-[var(--muted)]">
            <li>Ask short prompts when you want a local answer quickly.</li>
            <li>Switch to topic mode for richer explanations and examples.</li>
            <li>Use voice input for mobile or hands-free study sessions.</li>
            <li>Rate answers so your most useful responses stand out in history.</li>
          </ul>
        </div>

        <div className="rounded-[30px] border border-[var(--border)] bg-[var(--surface-strong)] p-5 shadow-glass">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
            <Languages className="h-4 w-4 text-[var(--accent)]" />
            Languages
          </div>
          <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm leading-6 text-[var(--muted)]">
            English and Urdu are both supported. When you choose Urdu, the prompt and voice input switch to an Urdu-friendly flow.
          </div>
        </div>

        {latestTurn ? (
          <div className="rounded-[30px] border border-[var(--border)] bg-[var(--surface-strong)] p-5 shadow-glass">
            <div className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
              <Sparkles className="h-4 w-4 text-[var(--accent)]" />
              Latest answer
            </div>
            <div className="mt-4 text-sm leading-6 text-[var(--muted)]">{latestTurn.answer.slice(0, 320)}{latestTurn.answer.length > 320 ? "..." : ""}</div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
