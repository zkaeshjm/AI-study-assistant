"use client";

import { useMemo, useState } from "react";
import { BadgeHelp, CheckCircle2, Brain, Languages, LoaderCircle, RotateCcw, SendHorizontal, Sparkles } from "lucide-react";

import {
  type Difficulty,
  type LanguageCode,
  type QuizQuestion,
  type QuizResponse,
  type QuizSubmitResponse,
} from "@shared/types";
import { cn } from "@/lib/utils";

const difficultyOptions: Array<{ value: Difficulty; label: string }> = [
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];

type QuizAnswerMap = Record<string, string>;

export default function QuizPage() {
  const [topic, setTopic] = useState("Photosynthesis");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [questionCount, setQuestionCount] = useState(5);
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [quiz, setQuiz] = useState<QuizResponse | null>(null);
  const [answers, setAnswers] = useState<QuizAnswerMap>({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<QuizSubmitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const currentQuestions = quiz?.questions ?? [];
  const inputDirection = language === "ur" ? "rtl" : "ltr";

  const answeredCount = useMemo(
    () => Object.values(answers).filter(Boolean).length,
    [answers],
  );

  const generateQuiz = async () => {
    if (!topic.trim() || loading) {
      return;
    }
    setLoading(true);
    setResult(null);
    setError(null);
    try {
      const response = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topic.trim(),
          difficulty,
          question_count: questionCount,
          language,
        }),
      });
      if (!response.ok) {
        const details = await response.text();
        throw new Error(details || "Failed to generate quiz");
      }
      const payload = (await response.json()) as QuizResponse;
      setQuiz(payload);
      setAnswers({});
    } catch (generationError) {
      setError(generationError instanceof Error ? generationError.message : "Quiz generation failed");
    } finally {
      setLoading(false);
    }
  };

  const submitQuiz = async () => {
    if (!quiz || submitting) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/quiz/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quiz_id: quiz.quiz_id,
          answers: Object.entries(answers).map(([question_id, answer]) => ({ question_id, answer })),
        }),
      });
      if (!response.ok) {
        const details = await response.text();
        throw new Error(details || "Unable to submit quiz");
      }
      const payload = (await response.json()) as QuizSubmitResponse;
      setResult(payload);
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Quiz submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[0.98fr_1.02fr]">
      <section className="space-y-6">
        <div className="rounded-[30px] border border-[var(--border)] bg-[var(--surface-strong)] p-5 shadow-glass">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[11px] uppercase tracking-[0.28em] text-[var(--muted)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
            Smart quiz builder
          </div>
          <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight">Generate practice questions</h2>
          <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
            Create MCQs and short-answer questions from a topic, then submit your responses to track progress in PostgreSQL.
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <input
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--accent)]"
              placeholder="Topic, e.g. Photosynthesis"
            />
            <select
              value={language}
              onChange={(event) => setLanguage(event.target.value as LanguageCode)}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--accent)]"
            >
              <option value="en">English</option>
              <option value="ur">اردو</option>
            </select>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <div className="text-[11px] uppercase tracking-[0.24em] text-[var(--muted)]">Difficulty</div>
              <div className="mt-2 flex gap-2">
                {difficultyOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setDifficulty(option.value)}
                    className={cn(
                      "flex-1 rounded-full border px-3 py-2 text-xs font-medium transition",
                      difficulty === option.value
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--foreground)]"
                        : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <div className="text-[11px] uppercase tracking-[0.24em] text-[var(--muted)]">Questions</div>
              <input
                type="range"
                min={3}
                max={10}
                step={1}
                value={questionCount}
                onChange={(event) => setQuestionCount(Number(event.target.value))}
                className="mt-3 w-full accent-[var(--accent)]"
              />
              <div className="mt-2 text-sm font-medium text-[var(--foreground)]">{questionCount} questions</div>
            </label>

            <button
              type="button"
              onClick={generateQuiz}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-[var(--accent-contrast)] transition hover:translate-y-[-1px] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <BadgeHelp className="h-4 w-4" />}
              {loading ? "Generating" : "Generate quiz"}
            </button>

            <button
              type="button"
              onClick={submitQuiz}
              disabled={!quiz || submitting}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm font-semibold text-[var(--foreground)] transition hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <SendHorizontal className="h-4 w-4" />}
              {submitting ? "Submitting" : "Submit"}
            </button>
          </div>

          {error ? (
            <div className="mt-4 rounded-2xl border border-[color:var(--danger)]/30 bg-[color:var(--danger)]/10 px-4 py-3 text-sm text-[var(--foreground)]">
              {error}
            </div>
          ) : null}
        </div>

        <div className="rounded-[30px] border border-[var(--border)] bg-[var(--surface-strong)] p-5 shadow-glass">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
            <Brain className="h-4 w-4 text-[var(--accent)]" />
            Study plan
          </div>
          <div className="mt-4 space-y-3 text-sm leading-6 text-[var(--muted)]">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              Easy quizzes focus on recall. Medium and hard levels lean into understanding and application.
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              Topic prompts can be generated in English or Urdu for bilingual study sessions.
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              Your submissions are scored against the quiz payload stored in PostgreSQL, so results can be tracked later.
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <div className="rounded-[30px] border border-[var(--border)] bg-[var(--surface-strong)] p-5 shadow-glass">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[11px] uppercase tracking-[0.28em] text-[var(--muted)]">Quiz workspace</div>
              <h3 className="mt-2 font-display text-2xl font-semibold">{quiz ? quiz.topic : "No quiz generated yet"}</h3>
            </div>
            <div className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs uppercase tracking-[0.24em] text-[var(--muted)]">
              {quiz ? `${answeredCount}/${currentQuestions.length} answered` : "Ready to generate"}
            </div>
          </div>

          {result ? (
            <div className="mt-5 rounded-[26px] border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-4 py-4">
              <div className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
                <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" />
                Score submitted successfully
              </div>
              <div className="mt-3 text-3xl font-semibold text-[var(--foreground)]">
                {result.score}/{result.total_questions}
              </div>
              <div className="mt-1 text-sm text-[var(--muted)]">{result.percentage}% correct</div>
            </div>
          ) : null}

          <div className="mt-5 space-y-4">
            {currentQuestions.length === 0 ? (
              <div className="rounded-[24px] border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-10 text-center text-sm text-[var(--muted)]">
                Generate a quiz to see MCQs and short-answer prompts here.
              </div>
            ) : (
              currentQuestions.map((question, index) => (
                <article key={question.id} className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] px-4 py-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.24em] text-[var(--muted)]">Question {index + 1}</div>
                      <div className="mt-2 text-base leading-7 text-[var(--foreground)]" dir={inputDirection}>
                        {question.question}
                      </div>
                    </div>
                    <div className="rounded-full border border-[var(--border)] px-3 py-1 text-xs uppercase tracking-[0.24em] text-[var(--muted)]">
                      {question.type}
                    </div>
                  </div>

                  {question.type === "mcq" ? (
                    <div className="mt-4 grid gap-2">
                      {question.options.map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setAnswers((current) => ({ ...current, [question.id]: option }))}
                          className={cn(
                            "rounded-2xl border px-4 py-3 text-left text-sm transition",
                            answers[question.id] === option
                              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--foreground)]"
                              : "border-[var(--border)] bg-[var(--surface-strong)] text-[var(--foreground)] hover:border-[var(--accent)]",
                          )}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <input
                      value={answers[question.id] ?? ""}
                      onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))}
                      dir={inputDirection}
                      className="mt-4 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-strong)] px-4 py-3 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--accent)]"
                      placeholder="Write your short answer here"
                    />
                  )}
                </article>
              ))
            )}
          </div>

          {quiz ? (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <div className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs uppercase tracking-[0.24em] text-[var(--muted)]">
                Difficulty: {quiz.difficulty}
              </div>
              <button
                type="button"
                onClick={() => {
                  setQuiz(null);
                  setAnswers({});
                  setResult(null);
                }}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--foreground)]"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
            </div>
          ) : null}
        </div>

        <div className="rounded-[30px] border border-[var(--border)] bg-[var(--surface-strong)] p-5 shadow-glass">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
            <Languages className="h-4 w-4 text-[var(--accent)]" />
            Quiz language
          </div>
          <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
            Generate in English or Urdu. The interface also keeps the question direction in sync so reading stays comfortable.
          </p>
        </div>
      </section>
    </div>
  );
}
