"use client";

import { Pause, Play, ScrollText } from "lucide-react";
import { useState } from "react";
import { fmtClockMs } from "@/lib/format";
import type { LogSource, OCSFEvent } from "@/lib/types";
import { useSoc } from "@/lib/useSoc";
import { JsonDrawer } from "../JsonDrawer";
import { Card, CardHeader, cn, ScoreBar, SOURCE_ICON, TacticBadge } from "../ui";
import { SOURCE_META } from "@/lib/assets";

const SOURCES: Array<LogSource | "All"> = ["All", "IAM", "Cloud", "Endpoint", "WebApp", "Database"];

export function LogStream() {
  const s = useSoc();
  const [paused, setPaused] = useState<OCSFEvent[] | null>(null);
  const [onlyAnom, setOnlyAnom] = useState(false);
  const [src, setSrc] = useState<LogSource | "All">("All");
  const [selected, setSelected] = useState<OCSFEvent | null>(null);

  const base = paused ?? s.logs;
  const rows = base.filter((e) => (!onlyAnom || e.anomaly_score >= 0.5) && (src === "All" || e.source === src)).slice(0, 90);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        icon={ScrollText}
        title="Live Normalized Log Stream"
        subtitle="OCSF-lite · event_id · timestamp · source · actor · src_ip · target · action · status · anomaly_score · mitre_tactic"
        right={
          <div className="flex items-center gap-2">
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-ink-400">
              <input type="checkbox" checked={onlyAnom} onChange={(e) => setOnlyAnom(e.target.checked)} className="h-3.5 w-3.5 accent-coral-500" />
              Anomalies only
            </label>
            <button
              onClick={() => setPaused(paused ? null : s.logs)}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium ring-1 ring-inset",
                paused ? "bg-butter-500/15 text-butter-300 ring-butter-500/40" : "bg-ink-800 text-ink-300 ring-ink-700 hover:bg-ink-700",
              )}
            >
              {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              {paused ? "Resume" : "Pause"}
            </button>
          </div>
        }
      />
      <div className="flex gap-1 overflow-x-auto border-b border-ink-800/80 px-3 py-2 [&>button]:shrink-0">
        {SOURCES.map((x) => {
          const Icon = x === "All" ? null : SOURCE_ICON[x];
          return (
            <button
              key={x}
              onClick={() => setSrc(x)}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium",
                src === x ? "bg-blush-500/15 text-blush-200 ring-1 ring-inset ring-blush-500/40" : "text-ink-400 hover:bg-ink-800",
              )}
            >
              {Icon && <Icon className="h-3 w-3" />}
              {x === "All" ? "All sources" : SOURCE_META[x].label}
            </button>
          );
        })}
      </div>
      <div className="overflow-x-auto">
      <div className="min-w-[820px]">
      <div className="grid grid-cols-[92px_88px_110px_118px_minmax(0,1fr)_96px_70px_88px] gap-2 border-b border-ink-800/80 bg-ink-950/40 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-500">
        <span>Time</span>
        <span>Source</span>
        <span>Actor</span>
        <span>Src IP</span>
        <span>Action → Target</span>
        <span>Tactic</span>
        <span>Status</span>
        <span>Score</span>
      </div>
      <div className="h-[420px] overflow-y-auto font-mono text-[11.5px] sm:h-[520px]">
        {rows.map((e) => {
          const anom = e.anomaly_score >= 0.5 && e.mitre_tactic;
          const Icon = SOURCE_ICON[e.source];
          return (
            <button
              key={e.event_id}
              onClick={() => setSelected(e)}
              className={cn(
                "row-in grid w-full grid-cols-[92px_88px_110px_118px_minmax(0,1fr)_96px_70px_88px] items-center gap-2 border-b border-l-2 border-b-ink-800/40 px-3 py-1.5 text-left transition hover:bg-ink-800/40",
                anom ? "border-l-coral-500 bg-coral-500/[0.07]" : e.anomaly_score >= 0.3 ? "border-l-butter-500/60" : "border-l-transparent",
              )}
            >
              <span className="tabular-nums text-ink-500">{fmtClockMs(e.timestamp)}</span>
              <span className={cn("flex items-center gap-1 font-sans text-[11px] font-medium", SOURCE_META[e.source].text)}>
                <Icon className="h-3 w-3" />
                {SOURCE_META[e.source].label}
              </span>
              <span className="truncate text-ink-300" title={e.actor}>
                {e.actor}
              </span>
              <span className="truncate text-peach-300/90">{e.src_ip}</span>
              <span className="truncate text-ink-200" title={`${e.action} → ${e.target}`}>
                {e.action} <span className="text-ink-500">→ {e.target}</span>
              </span>
              <span className="truncate">{e.mitre_tactic ? <TacticBadge tactic={e.mitre_tactic} className="max-w-full truncate" /> : <span className="text-ink-700">—</span>}</span>
              <span
                className={cn(
                  "text-[11px]",
                  e.status === "success" ? "text-lilac-400/80" : e.status === "blocked" ? "text-butter-300" : e.status === "failure" ? "text-coral-400" : "text-ink-500",
                )}
              >
                {e.status}
              </span>
              <ScoreBar score={e.anomaly_score} width="w-8" />
            </button>
          );
        })}
        {rows.length === 0 && <p className="p-6 text-center font-sans text-sm text-ink-500">{s.ready ? "No events match the filter yet…" : "Connecting to telemetry pipeline…"}</p>}
      </div>
      </div>
      </div>
      <div className="flex items-center justify-between border-t border-ink-800/80 px-3 py-1.5 text-[11px] text-ink-500">
        <span>Tap a row to inspect the raw OCSF payload &amp; signals</span>
        <span className="font-mono">{paused ? "PAUSED" : `${s.logsPerSec} eps`}</span>
      </div>
      <JsonDrawer events={selected ? [selected] : null} onClose={() => setSelected(null)} />
    </Card>
  );
}
