"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Brain, FileText, History, LoaderCircle, NotebookPen, TrendingUp } from "lucide-react";

import { StatCard } from "@/components/StatCard";
import { type DashboardStats } from "@shared/types";

const colors = ["#0f766e", "#f59e0b", "#3b82f6", "#ef4444", "#8b5cf6", "#14b8a6"];

function Panel({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[28px] border border-[var(--border)] bg-[var(--surface-strong)] p-5 shadow-glass">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-display text-xl font-semibold">{title}</h3>
          {subtitle ? <p className="mt-1 text-sm text-[var(--muted)]">{subtitle}</p> : null}
        </div>
      </div>
      <div className="mt-5 h-[320px]">{children}</div>
    </section>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function loadStats() {
      try {
        const response = await fetch("/api/stats", { cache: "no-store" });
        if (!response.ok) {
          throw new Error("Failed to load dashboard stats");
        }
        const payload = (await response.json()) as DashboardStats;
        if (!cancelled) {
          setStats(payload);
        }
      } catch {
        if (!cancelled) {
          setStats(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    loadStats();
    return () => {
      cancelled = true;
    };
  }, []);

  const queryUsageData = stats?.query_usage ?? [];
  const topicData = stats?.topic_breakdown ?? [];
  const scoreData = stats?.quiz_scores ?? [];
  const recentDocs = stats?.documents ?? [];

  const pieData = useMemo(
    () => topicData.map((item, index) => ({ ...item, color: colors[index % colors.length] })),
    [topicData],
  );

  if (loading) {
    return (
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="h-32 animate-pulse rounded-[28px] border border-[var(--border)] bg-[var(--surface-strong)]" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Queries"
          value={String(stats?.totals?.queries ?? 0)}
          detail="Questions answered across chat and topic modes"
          accent="teal"
        />
        <StatCard
          label="Uploaded PDFs"
          value={String(stats?.totals?.documents ?? 0)}
          detail="Documents indexed into the local RAG store"
          accent="amber"
        />
        <StatCard
          label="Quizzes Generated"
          value={String(stats?.totals?.quizzes ?? 0)}
          detail="Study checks created from your topics"
          accent="blue"
        />
        <StatCard
          label="Avg Score"
          value={`${Math.round(stats?.totals?.avg_score ?? 0)}%`}
          detail={`Avg response latency ${Math.round(stats?.totals?.avg_latency_ms ?? 0)} ms`}
          accent="rose"
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.35fr_0.95fr]">
        <Panel
          title="Query usage"
          subtitle="Daily activity and recent search patterns"
        >
          {queryUsageData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={queryUsageData} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="rgba(148,163,184,0.15)" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    background: "var(--surface-elevated)",
                    border: "1px solid var(--border)",
                    borderRadius: 20,
                    color: "var(--foreground)",
                  }}
                />
                <Line type="monotone" dataKey="value" stroke="#0f766e" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center rounded-[24px] border border-dashed border-[var(--border)] bg-[var(--surface)] text-center text-sm text-[var(--muted)]">
              Start asking questions to populate the dashboard.
            </div>
          )}
        </Panel>

        <Panel title="Topic breakdown" subtitle="Most-used quiz subjects and study themes">
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="label" innerRadius={72} outerRadius={108} paddingAngle={4}>
                  {pieData.map((entry) => (
                    <Cell key={entry.label} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: "var(--surface-elevated)",
                    border: "1px solid var(--border)",
                    borderRadius: 20,
                    color: "var(--foreground)",
                  }}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center rounded-[24px] border border-dashed border-[var(--border)] bg-[var(--surface)] text-center text-sm text-[var(--muted)]">
              Generate a quiz to build the topic map.
            </div>
          )}
        </Panel>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <Panel title="Quiz performance" subtitle="Score trend across generated quizzes">
          {scoreData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scoreData} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="rgba(148,163,184,0.15)" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    background: "var(--surface-elevated)",
                    border: "1px solid var(--border)",
                    borderRadius: 20,
                    color: "var(--foreground)",
                  }}
                />
                <Bar dataKey="value" radius={[12, 12, 0, 0]} fill="#f59e0b" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center rounded-[24px] border border-dashed border-[var(--border)] bg-[var(--surface)] text-center text-sm text-[var(--muted)]">
              Quiz submissions will appear here.
            </div>
          )}
        </Panel>

        <Panel title="Recent uploads" subtitle="Indexed study material and chunk counts">
          {recentDocs.length > 0 ? (
            <div className="space-y-3 overflow-y-auto pr-1">
              {recentDocs.map((document) => (
                <div key={document.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
                        <FileText className="h-4 w-4 text-[var(--accent)]" />
                        {document.file_name}
                      </div>
                      <div className="mt-1 text-xs text-[var(--muted)]">{document.file_path}</div>
                    </div>
                    <div className="rounded-full border border-[var(--border)] px-3 py-1 text-xs font-medium text-[var(--foreground)]">
                      {document.chunk_count} chunks
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex h-full items-center justify-center rounded-[24px] border border-dashed border-[var(--border)] bg-[var(--surface)] text-center text-sm text-[var(--muted)]">
              Upload PDFs to make the assistant context-aware.
            </div>
          )}
        </Panel>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-[28px] border border-[var(--border)] bg-[var(--surface-strong)] p-5 shadow-glass">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
            <History className="h-4 w-4 text-[var(--accent)]" />
            Recent activity
          </div>
          <div className="mt-4 space-y-3">
            {(stats?.recent_queries ?? []).length > 0 ? (
              stats!.recent_queries.map((item) => (
                <div key={item.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                  <div className="line-clamp-2 text-sm text-[var(--foreground)]">{item.query_text}</div>
                  <div className="mt-2 flex items-center justify-between text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
                    <span>{item.model_used}</span>
                    <span>{item.latency_ms} ms</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-6 text-sm text-[var(--muted)]">
                No history yet. Ask a question to start building your learning log.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-[28px] border border-[var(--border)] bg-[var(--surface-strong)] p-5 shadow-glass">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
            <NotebookPen className="h-4 w-4 text-[var(--accent)]" />
            Learning signals
          </div>
          <div className="mt-4 space-y-4 text-sm text-[var(--muted)]">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <div className="flex items-center gap-2 font-medium text-[var(--foreground)]">
                <Brain className="h-4 w-4 text-[var(--accent)]" />
                Hybrid LLM routing
              </div>
              <p className="mt-2 leading-6">
                Short prompts stay local, while dense or multi-step prompts move to NVIDIA NIM when available.
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <div className="flex items-center gap-2 font-medium text-[var(--foreground)]">
                <TrendingUp className="h-4 w-4 text-[var(--accent)]" />
                RAG + quiz loop
              </div>
              <p className="mt-2 leading-6">
                Upload study notes, generate quizzes from the same domain, and track the score curve over time.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
