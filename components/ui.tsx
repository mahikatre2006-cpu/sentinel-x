"use client";

import { Cloud, Database, Globe, KeyRound, Monitor, type LucideIcon } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { SOURCE_META } from "@/lib/assets";
import type { IncidentStatus, LogSource, MitreTactic, Severity } from "@/lib/types";

export function cn(...c: Array<string | false | null | undefined>): string {
  return c.filter(Boolean).join(" ");
}

export const SOURCE_ICON: Record<LogSource, LucideIcon> = {
  IAM: KeyRound,
  Cloud: Cloud,
  Endpoint: Monitor,
  WebApp: Globe,
  Database: Database,
};

export const SEVERITY_STYLE: Record<Severity, { badge: string; dot: string; text: string; bar: string }> = {
  Critical: { badge: "bg-coral-500/15 text-coral-300 ring-coral-500/40", dot: "bg-coral-500", text: "text-coral-400", bar: "bg-coral-500" },
  High: { badge: "bg-peach-500/15 text-peach-300 ring-peach-500/40", dot: "bg-peach-500", text: "text-peach-400", bar: "bg-peach-500" },
  Medium: { badge: "bg-butter-500/15 text-butter-300 ring-butter-500/40", dot: "bg-butter-400", text: "text-butter-300", bar: "bg-butter-400" },
  Low: { badge: "bg-mauve-500/15 text-mauve-300 ring-mauve-500/40", dot: "bg-mauve-500", text: "text-mauve-400", bar: "bg-mauve-500" },
};

export const TACTIC_STYLE: Record<MitreTactic, string> = {
  "Initial Access": "bg-blush-500/15 text-blush-300 ring-blush-500/40",
  "Credential Access": "bg-mauve-500/15 text-mauve-300 ring-mauve-500/40",
  Execution: "bg-peach-500/15 text-peach-300 ring-peach-500/40",
  "Privilege Escalation": "bg-coral-500/15 text-coral-300 ring-coral-500/40",
  Discovery: "bg-butter-500/15 text-butter-300 ring-butter-500/40",
  "Lateral Movement": "bg-lilac-500/15 text-lilac-300 ring-lilac-500/40",
  Exfiltration: "bg-blush-500/25 text-blush-100 ring-blush-400/60",
};

export const TACTIC_HEX: Record<MitreTactic, string> = {
  "Initial Access": "#ff6a3d",
  "Credential Access": "#ec4899",
  Execution: "#f59e1b",
  "Privilege Escalation": "#e52e20",
  Discovery: "#eab308",
  "Lateral Movement": "#8b5cf6",
  Exfiltration: "#db2777",
};

export function scoreColor(score: number): string {
  if (score >= 0.85) return "bg-coral-500";
  if (score >= 0.65) return "bg-peach-500";
  if (score >= 0.4) return "bg-butter-400";
  if (score >= 0.2) return "bg-mauve-500";
  return "bg-ink-600";
}

export function riskText(risk: number): string {
  if (risk >= 85) return "text-coral-400";
  if (risk >= 65) return "text-peach-400";
  if (risk >= 40) return "text-butter-300";
  return "text-mauve-400";
}

export function Card({ children, className, hud = true }: { children: ReactNode; className?: string; hud?: boolean }) {
  // Cursor-tracking spotlight: cheap CSS-variable update, no re-render.
  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  return (
    <div
      data-reveal
      onMouseMove={onMove}
      className={cn(
        "spotlight rounded-3xl border border-ink-800 bg-ink-900/80 shadow-[0_1px_0_rgba(255,255,255,0.9)_inset,0_20px_44px_-28px_rgba(120,70,30,0.45)] backdrop-blur-md",
        hud && "hud",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({ icon: Icon, title, right, subtitle }: { icon?: LucideIcon; title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-ink-800/80 px-5 py-3.5">
      <div className="flex min-w-0 items-center gap-2.5">
        {Icon && (
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-blush-500/10 ring-1 ring-inset ring-blush-500/20">
            <Icon className="h-4 w-4 text-blush-500" />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-semibold text-ink-50">{title}</h2>
          {subtitle && <p className="truncate text-[12px] text-ink-500">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ring-1 ring-inset", SEVERITY_STYLE[severity].badge, className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", SEVERITY_STYLE[severity].dot, severity === "Critical" && "animate-pulse")} />
      {severity}
    </span>
  );
}

export function StatusBadge({ status }: { status: IncidentStatus }) {
  const s =
    status === "Active"
      ? "bg-coral-500/10 text-coral-300 ring-coral-500/30"
      : status === "Contained"
        ? "bg-lilac-500/10 text-lilac-300 ring-lilac-500/30"
        : "bg-ink-500/10 text-ink-300 ring-ink-500/30";
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset", s)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", status === "Active" ? "animate-pulse bg-coral-400" : status === "Contained" ? "bg-lilac-400" : "bg-ink-400")} />
      {status}
    </span>
  );
}

export function TacticBadge({ tactic, className }: { tactic: MitreTactic; className?: string }) {
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-inset", TACTIC_STYLE[tactic], className)}>
      {tactic}
    </span>
  );
}

export function SourceBadge({ source, compact }: { source: LogSource; compact?: boolean }) {
  const m = SOURCE_META[source];
  const Icon = SOURCE_ICON[source];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset", m.color, m.text, m.ring)} title={`${m.label} · ${m.product}`}>
      <Icon className="h-3 w-3" />
      {!compact && m.label}
    </span>
  );
}

export function SourceIcons({ sources }: { sources: LogSource[] }) {
  return (
    <div className="flex items-center gap-1">
      {sources.map((s) => {
        const Icon = SOURCE_ICON[s];
        const m = SOURCE_META[s];
        return (
          <span key={s} title={`${m.label} · ${m.product}`} className={cn("grid h-6 w-6 place-items-center rounded-md ring-1 ring-inset", m.color, m.text, m.ring)}>
            <Icon className="h-3.5 w-3.5" />
          </span>
        );
      })}
    </div>
  );
}

export function ScoreBar({ score, width = "w-14" }: { score: number; width?: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className={cn("h-1.5 overflow-hidden rounded-full bg-ink-800", width)}>
        <div className={cn("h-full rounded-full transition-all", scoreColor(score))} style={{ width: `${Math.max(4, score * 100)}%` }} />
      </div>
      <span className={cn("font-mono text-[11px] tabular-nums", score >= 0.5 ? "text-ink-100" : "text-ink-500")}>{score.toFixed(2)}</span>
    </div>
  );
}

export function Sparkline({ data, className, stroke = "#ff6a3d" }: { data: number[]; className?: string; stroke?: string }) {
  if (data.length < 2) return <div className={className} />;
  const max = Math.max(...data) * 1.15;
  const min = Math.min(...data) * 0.8;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * 100},${30 - ((v - min) / Math.max(1, max - min)) * 30}`).join(" ");
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={className}>
      <defs>
        <linearGradient id="spark" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.35" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,30 ${pts} 100,30`} fill="url(#spark)" />
      <polyline points={pts} fill="none" stroke={stroke} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Lightweight JSON syntax highlighter for OCSF payloads. */
export function JsonView({ value }: { value: unknown }) {
  const json = JSON.stringify(value, null, 2);
  const parts = json.split(/("(?:\\.|[^"\\])*"(?:\s*:)?|\b-?\d+(?:\.\d+)?(?:e[+-]?\d+)?\b|\btrue\b|\bfalse\b|\bnull\b)/g);
  return (
    <pre className="overflow-auto whitespace-pre-wrap break-all font-mono text-[12px] leading-relaxed text-ink-300">
      {parts.map((p, i) => {
        if (i % 2 === 0) return <span key={i}>{p}</span>;
        let c = "text-butter-300";
        if (p.startsWith('"')) c = p.trimEnd().endsWith(":") ? "text-blush-300" : "text-lilac-300";
        else if (p === "true" || p === "false") c = "text-blush-300";
        else if (p === "null") c = "text-ink-500";
        return (
          <span key={i} className={c}>
            {p}
          </span>
        );
      })}
    </pre>
  );
}
