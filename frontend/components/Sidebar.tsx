"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  BadgeHelp,
  Brain,
  History,
  LayoutDashboard,
  Languages,
  MessageSquareText,
  UploadCloud,
  Sparkles,
} from "lucide-react";

import { type HistoryItem } from "@shared/types";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ThemeToggle";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/chat", label: "Chat", icon: MessageSquareText },
  { href: "/upload", label: "Upload", icon: UploadCloud },
  { href: "/quiz", label: "Quiz", icon: BadgeHelp },
] as const;

export function Sidebar() {
  const pathname = usePathname();
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function loadHistory() {
      try {
        const response = await fetch("/api/queries/history?limit=6", { cache: "no-store" });
        if (!response.ok) {
          return;
        }
        const payload = (await response.json()) as HistoryItem[];
        if (!cancelled) {
          setHistory(payload);
        }
      } catch {
        // ignore sidebar history failures
      } finally {
        if (!cancelled) {
          setLoadingHistory(false);
        }
      }
    }
    loadHistory();
    return () => {
      cancelled = true;
    };
  }, []);

  const statusLabel = useMemo(() => (loadingHistory ? "Syncing history" : "Ready offline"), [loadingHistory]);

  return (
    <aside className="hidden h-screen w-[290px] shrink-0 border-r border-[var(--border)] bg-[var(--surface-strong)]/85 px-5 py-6 backdrop-blur-xl lg:flex lg:flex-col">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[11px] uppercase tracking-[0.3em] text-[var(--muted)]">
            <Brain className="h-3.5 w-3.5 text-[var(--accent)]" />
            Open Source Hybrid LLM
          </div>
          <h1 className="mt-4 font-display text-2xl font-semibold text-[var(--foreground)]">AI Study Assistant</h1>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
            Study with a local-first assistant that falls back to NVIDIA NIM when the network and keys are available.
          </p>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
        <div>
          <div className="text-[11px] uppercase tracking-[0.3em] text-[var(--muted)]">Mode</div>
          <div className="mt-1 text-sm font-medium text-[var(--foreground)]">Hybrid inference</div>
        </div>
        <ThemeToggle />
      </div>

      <nav className="mt-6 space-y-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium transition",
                active
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--foreground)]"
                  : "border-transparent bg-transparent text-[var(--muted)] hover:border-[var(--border)] hover:bg-[var(--surface)] hover:text-[var(--foreground)]",
              )}
            >
              <Icon className={cn("h-4 w-4", active ? "text-[var(--accent)]" : "text-[var(--muted)]")} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-8 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
          <Sparkles className="h-4 w-4 text-[var(--accent)]" />
          Sidebar history
        </div>
        <p className="mt-2 text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{statusLabel}</p>
        <div className="mt-4 space-y-3">
          {history.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border)] px-3 py-4 text-sm text-[var(--muted)]">
              Recent questions will appear here after you start chatting.
            </div>
          ) : (
            history.map((item: HistoryItem) => (
              <div key={item.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface-strong)] px-3 py-3">
                <div className="line-clamp-2 text-sm text-[var(--foreground)]">{item.query_text}</div>
                <div className="mt-2 flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-[var(--muted)]">
                  <span>{item.model_used}</span>
                  <span>{item.latency_ms} ms</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="mt-auto rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
          <Languages className="h-4 w-4 text-[var(--accent)]" />
          Offline ready
        </div>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
          Switch between English and Urdu, keep studying during network drops, and stay on local models when NIM is unavailable.
        </p>
      </div>
    </aside>
  );
}
