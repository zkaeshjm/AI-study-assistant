"use client";

import { usePathname } from "next/navigation";
import { type ReactNode } from "react";
import { History, Languages } from "lucide-react";

import { Sidebar } from "@/components/Sidebar";
import { ThemeToggle } from "@/components/ThemeToggle";

function pageTitle(pathname: string) {
  if (pathname.startsWith("/chat")) return "Chat-Based Study Assistant";
  if (pathname.startsWith("/upload")) return "RAG Document Upload";
  if (pathname.startsWith("/quiz")) return "Quiz Generator";
  if (pathname.startsWith("/dashboard")) return "Learning Dashboard";
  return "AI Study Assistant";
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(15,118,110,0.18),_transparent_34%),radial-gradient(circle_at_top_right,_rgba(245,158,11,0.12),_transparent_28%),linear-gradient(180deg,_var(--background)_0%,_var(--background-alt)_100%)] text-[var(--foreground)]">
      <div className="mx-auto flex min-h-screen w-full max-w-[1600px] lg:px-6 lg:py-6">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden lg:rounded-[32px] lg:border lg:border-[var(--border)] lg:bg-[var(--surface-soft)] lg:shadow-glass">
          <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface-strong)]/90 backdrop-blur-xl">
            <div className="flex flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.32em] text-[var(--muted)]">Hybrid study workspace</div>
                  <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">{pageTitle(pathname)}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <div className="hidden items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs uppercase tracking-[0.24em] text-[var(--muted)] sm:flex">
                    <History className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Sidebar history enabled
                  </div>
                  <ThemeToggle />
                </div>
              </div>
              <div className="flex flex-wrap gap-2 lg:hidden">
                <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
                  <Languages className="h-3.5 w-3.5 text-[var(--accent)]" />
                  Urdu support
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
