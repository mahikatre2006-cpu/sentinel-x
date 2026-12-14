"use client";

import { Activity, Gauge, ShieldHalf, Siren } from "lucide-react";
import { type ReactNode, useEffect } from "react";
import { SOURCE_META } from "@/lib/assets";
import { fmtClock } from "@/lib/format";
import { useSoc, socStore } from "@/lib/useSoc";
import { cn, riskText, SeverityBadge, SOURCE_ICON, Sparkline, TACTIC_HEX } from "../ui";

/**
 * A miniature, *live* SENTINEL-X console rendered inside the laptop screen.
 * It shares the in-memory engine with /dashboard.
 */
export function LaptopScreen() {
  const s = useSoc();
  useEffect(() => {
    socStore.start();
  }, []);

  const active = s.incidents.filter((i) => i.status === "Active");
  const open = s.incidents.filter((i) => i.status !== "Resolved");
  const meanRisk = open.length ? Math.round(open.reduce((a, i) => a + i.risk_score, 0) / open.length) : 0;
  const top = active[0] ?? s.incidents.find((i) => !i.historical);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#fbf6ef] text-ink-50">
      {/* app bar */}
      <div className="flex items-center gap-2 border-b border-ink-800 bg-ink-900 px-3 py-2">
        <span className="flex gap-1">
          <i className="h-2 w-2 rounded-full bg-coral-500" />
          <i className="h-2 w-2 rounded-full bg-peach-500" />
          <i className="h-2 w-2 rounded-full bg-butter-500" />
        </span>
        <span className="ml-2 grid h-5 w-5 place-items-center rounded-md bg-blush-500">
          <ShieldHalf className="h-3 w-3 text-white" />
        </span>
        <span className="font-display text-[12px] font-semibold tracking-tight">Sentinel-X</span>
        <span className="ml-auto flex items-center gap-1 rounded-full bg-blush-500/10 px-2 py-0.5 text-[9px] font-semibold text-blush-500">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blush-500" /> LIVE
        </span>
        <span className="font-mono text-[9px] text-ink-400">{s.ready ? fmtClock(s.now) : "--:--:--"}</span>
      </div>

      <div className="grid flex-1 grid-cols-12 gap-2 p-2.5">
        {/* KPIs */}
        <Tile className="col-span-4" icon={Activity} label="Logs / sec" value={s.logsPerSec} tone="text-blush-500">
          <Sparkline data={s.epsHistory} className="mt-1 h-6 w-full" />
        </Tile>
        <Tile className="col-span-4" icon={Siren} label="Active incidents" value={active.length} tone={active.length ? "text-coral-600" : "text-ink-50"}>
          <p className="mt-1 text-[8px] text-ink-400">{active.length ? "multi-stage attack in progress" : "no active kill chains"}</p>
        </Tile>
        <Tile className="col-span-4" icon={Gauge} label="Mean risk" value={meanRisk} tone={open.length ? riskText(meanRisk) : "text-lilac-500"}>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-ink-800">
            <div className="h-full rounded-full bg-blush-500 transition-all duration-700" style={{ width: `${Math.max(3, meanRisk)}%` }} />
          </div>
        </Tile>

        {/* log stream */}
        <div className="col-span-7 overflow-hidden rounded-xl border border-ink-800 bg-ink-900">
          <p className="border-b border-ink-800 px-2 py-1 text-[8.5px] font-semibold uppercase tracking-[0.16em] text-blush-500">Normalized log stream</p>
          <div className="space-y-px p-1 font-mono text-[8px]">
            {s.logs.slice(0, 11).map((e) => {
              const Icon = SOURCE_ICON[e.source];
              const anom = e.anomaly_score >= 0.5 && e.mitre_tactic;
              return (
                <div key={e.event_id} className={cn("row-in flex items-center gap-1.5 rounded px-1 py-[2px]", anom && "bg-coral-500/10")}>
                  <Icon className="h-2.5 w-2.5 shrink-0" style={{ color: SOURCE_META[e.source].hex }} />
                  <span className="w-14 shrink-0 truncate text-ink-300">{e.actor}</span>
                  <span className="w-16 shrink-0 truncate text-peach-300">{e.src_ip}</span>
                  <span className="flex-1 truncate text-ink-200">{e.action}</span>
                  <span className={cn("w-6 text-right", anom ? "font-bold text-coral-600" : "text-ink-500")}>{e.anomaly_score.toFixed(2)}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* incident */}
        <div className="col-span-5 flex flex-col overflow-hidden rounded-xl border border-ink-800 bg-ink-900 p-2">
          <p className="text-[8.5px] font-semibold uppercase tracking-[0.16em] text-blush-500">Correlated incident</p>
          {top ? (
            <div className={cn("mt-1.5 flex-1 rounded-lg border p-2", top.status === "Active" ? "glow-red border-coral-500/40 bg-coral-500/5" : "border-ink-800")}>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[8px] text-ink-400">{top.id}</span>
                <SeverityBadge severity={top.severity} className="scale-75 origin-right" />
              </div>
              <p className="mt-1 line-clamp-2 font-display text-[10.5px] font-semibold leading-tight tracking-tight">{top.classification}</p>
              <div className="mt-2 flex items-center gap-1">
                {top.tactics.map((t) => (
                  <span key={t} className="h-1.5 flex-1 rounded-full" style={{ background: TACTIC_HEX[t] }} title={t} />
                ))}
              </div>
              <div className="mt-2 flex items-end justify-between">
                <span className="text-[8px] text-ink-400">
                  {top.events.length} events · {top.sources.length} systems
                </span>
                <span className={cn("font-display text-[22px] font-semibold leading-none", riskText(top.risk_score))}>{top.risk_score}</span>
              </div>
            </div>
          ) : (
            <div className="mt-1.5 grid flex-1 place-items-center rounded-lg border border-dashed border-ink-800 text-center">
              <div>
                <ShieldHalf className="mx-auto h-5 w-5 text-lilac-500" />
                <p className="mt-1 text-[9px] font-semibold">All clear</p>
                <p className="text-[8px] text-ink-400">watching 5 telemetry sources</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Tile({
  className,
  icon: Icon,
  label,
  value,
  tone,
  children,
}: {
  className?: string;
  icon: typeof Activity;
  label: string;
  value: number;
  tone: string;
  children?: ReactNode;
}) {
  return (
    <div className={cn("rounded-xl border border-ink-800 bg-ink-900 p-2", className)}>
      <div className="flex items-center justify-between">
        <span className="text-[8px] font-semibold uppercase tracking-[0.16em] text-blush-500">{label}</span>
        <Icon className="h-3 w-3 text-ink-400" />
      </div>
      <p className={cn("font-display text-[24px] font-semibold leading-tight tracking-tight tabular-nums", tone)}>{value}</p>
      {children}
    </div>
  );
}
