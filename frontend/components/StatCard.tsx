import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string;
  detail?: string;
  accent?: "teal" | "amber" | "blue" | "rose";
}

const accentClassMap = {
  teal: "from-teal-500/20 to-teal-500/5",
  amber: "from-amber-500/20 to-amber-500/5",
  blue: "from-sky-500/20 to-sky-500/5",
  rose: "from-rose-500/20 to-rose-500/5",
} as const;

export function StatCard({ label, value, detail, accent = "teal" }: StatCardProps) {
  return (
    <div className={cn("rounded-3xl border border-[var(--border)] bg-gradient-to-br p-[1px] shadow-glass", accentClassMap[accent])}>
      <div className="rounded-[23px] bg-[var(--surface)] p-5">
        <div className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">{label}</div>
        <div className="mt-3 text-3xl font-semibold text-[var(--foreground)]">{value}</div>
        {detail ? <div className="mt-2 text-sm text-[var(--muted)]">{detail}</div> : null}
      </div>
    </div>
  );
}
