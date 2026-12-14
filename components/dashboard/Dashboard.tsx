"use client";

import { Activity, ArrowRight, Gauge, ShieldCheck, Siren } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { TACTIC_ORDER } from "@/lib/stages";
import { useSoc, socStore } from "@/lib/useSoc";
import { fmtAgo } from "@/lib/format";
import { Card, CardHeader, cn, riskText, SeverityBadge, SourceIcons, Sparkline, StatusBadge, TACTIC_HEX } from "../ui";
import { CountUp, Reveal } from "../fx/motion";
import { LogStream } from "./LogStream";
import { ThreatRadar } from "./ThreatRadar";
import { PipelineStrip } from "./PipelineStrip";

export function Dashboard() {
  const s = useSoc();
  const router = useRouter();

  const open = s.incidents.filter((i) => i.status !== "Resolved");
  const active = s.incidents.filter((i) => i.status === "Active");
  const contained = s.incidents.filter((i) => i.status !== "Active");
  const meanRisk = open.length ? Math.round(open.reduce((a, i) => a + i.risk_score, 0) / open.length) : 0;
  const actionsDone = s.incidents.reduce((a, i) => a + i.actions.filter((x) => x.state === "done").length, 0);
  const prioritized = [...open].sort((a, b) => (a.status === b.status ? b.risk_score - a.risk_score : a.status === "Active" ? -1 : 1));
  const recentResolved = s.incidents.filter((i) => i.status === "Resolved").slice(0, 2);

  const tacticCounts = TACTIC_ORDER.map((t) => ({ t, n: s.anomalies.filter((e) => e.mitre_tactic === t).length }));
  const maxT = Math.max(1, ...tacticCounts.map((x) => x.n));

  const goto = (id: string) => {
    socStore.select(id);
    router.push("/investigation");
  };

  return (
    <Reveal className="space-y-5">
      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          icon={Activity}
          label="Logs / sec"
          value={s.logsPerSec}
          sub={`${s.totalLogs.toLocaleString()} events ingested`}
          accent="text-blush-300"
          tint="from-blush-400/25 to-peach-300/10"
        >
          <Sparkline data={s.epsHistory} className="mt-2 h-10 w-full" />
        </Kpi>
        <Kpi
          icon={Siren}
          label="Active Incidents"
          value={active.length}
          sub={active.length ? `${active.filter((i) => i.severity === "Critical").length} critical · awaiting response` : "No active multi-stage attacks"}
          accent={active.length ? "text-coral-300" : "text-ink-100"}
          tint="from-coral-400/25 to-mauve-400/10"
          glow={active.length > 0}
        >
          <div className="mt-3 flex gap-1">
            {(["Critical", "High", "Medium", "Low"] as const).map((sev) => {
              const n = active.filter((i) => i.severity === sev).length;
              return (
                <div key={sev} className="flex-1">
                  <div className={cn("h-1.5 rounded-full", n ? (sev === "Critical" ? "bg-coral-500" : sev === "High" ? "bg-peach-500" : sev === "Medium" ? "bg-butter-400" : "bg-mauve-500") : "bg-ink-800")} />
                  <p className="mt-1 text-[10px] text-ink-500">
                    {sev} <span className="font-mono text-ink-300">{n}</span>
                  </p>
                </div>
              );
            })}
          </div>
        </Kpi>
        <Kpi
          icon={Gauge}
          label="Mean Risk Score"
          value={meanRisk}
          suffix="/100"
          sub={open.length ? `across ${open.length} open incident${open.length > 1 ? "s" : ""} (residual)` : "Baseline posture · no open incidents"}
          accent={open.length ? riskText(meanRisk) : "text-lilac-300"}
          tint="from-peach-300/25 to-butter-300/10"
        >
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink-800">
            <div
              className={cn("h-full rounded-full transition-all duration-700", meanRisk >= 85 ? "bg-coral-500" : meanRisk >= 65 ? "bg-peach-500" : meanRisk >= 40 ? "bg-butter-400" : "bg-lilac-500")}
              style={{ width: `${Math.max(2, meanRisk)}%` }}
            />
          </div>
          <p className="mt-1 font-mono text-[10px] text-ink-500">min(100, avg·40 + tactics·15 + asset)</p>
        </Kpi>
        <Kpi
          icon={ShieldCheck}
          label="Contained Threats"
          value={contained.length}
          sub={`${actionsDone} automated response actions executed`}
          accent="text-lilac-300"
          tint="from-lilac-400/25 to-mauve-400/10"
        >
          <div className="mt-3 flex items-center gap-2 text-[11px] text-ink-400">
            <span className="rounded bg-lilac-500/10 px-1.5 py-0.5 text-lilac-300 ring-1 ring-lilac-500/30">
              {s.incidents.filter((i) => i.status === "Contained").length} contained
            </span>
            <span className="rounded bg-ink-500/10 px-1.5 py-0.5 text-ink-300 ring-1 ring-ink-500/30">
              {s.incidents.filter((i) => i.status === "Resolved").length} resolved
            </span>
          </div>
        </Kpi>
      </div>

      <PipelineStrip
        ingested={s.totalLogs}
        anomalies={s.totalAnomalies}
        incidents={s.incidents.length}
        actions={actionsDone}
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <LogStream />
        </div>

        <div className="space-y-5 xl:col-span-4">
          <Card>
            <CardHeader
              icon={Siren}
              title="Active Incidents"
              subtitle="Prioritized by status & risk"
              right={<span className="font-mono text-xs text-ink-500">{open.length} open</span>}
            />
            <div className="max-h-[430px] space-y-2 overflow-y-auto p-3">
              {prioritized.length === 0 && (
                <div className="rounded-lg border border-dashed border-ink-800 px-4 py-6 text-center">
                  <ShieldCheck className="mx-auto h-8 w-8 text-lilac-500/70" />
                  <p className="mt-2 text-sm text-ink-300">No open multi-stage incidents</p>
                  <p className="mt-1 text-xs text-ink-500">
                    Use <span className="text-coral-300">Simulate Multi-Stage Attack</span> to stream a red-team scenario.
                  </p>
                </div>
              )}
              {prioritized.map((inc) => (
                <button
                  key={inc.id}
                  onClick={() => goto(inc.id)}
                  className={cn(
                    "row-in group block w-full rounded-lg border p-3 text-left transition hover:border-ink-600",
                    inc.status === "Active" ? "glow-red border-coral-500/40 bg-coral-500/[0.06]" : "border-ink-800 bg-ink-900/50",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-ink-400">{inc.id}</span>
                        <SeverityBadge severity={inc.severity} />
                        <StatusBadge status={inc.status} />
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-sm font-medium text-ink-100">{inc.title}</p>
                    </div>
                    <div className="text-right">
                      <p className={cn("font-mono text-2xl font-bold leading-none tabular-nums", riskText(inc.risk_score))}>{inc.risk_score}</p>
                      <p className="text-[10px] text-ink-500">risk</p>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <SourceIcons sources={inc.sources} />
                    <div className="flex items-center gap-1">
                      {inc.tactics.map((t) => (
                        <span key={t} title={t} className="h-2 w-5 rounded-sm" style={{ background: TACTIC_HEX[t] }} />
                      ))}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-ink-500">
                    <span>
                      {inc.events.length} events · {inc.tactics.length} tactics · detected {fmtAgo(inc.detected_at, s.now)}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-ink-600 transition group-hover:translate-x-0.5 group-hover:text-blush-300" />
                  </div>
                </button>
              ))}
              {recentResolved.length > 0 && (
                <div className="pt-1">
                  <p className="px-1 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-ink-600">Recently resolved</p>
                  {recentResolved.map((inc) => (
                    <button
                      key={inc.id}
                      onClick={() => goto(inc.id)}
                      className="mb-1.5 flex w-full items-center gap-2 rounded-md border border-ink-800/70 px-2.5 py-2 text-left opacity-70 transition hover:opacity-100"
                    >
                      <span className="font-mono text-[11px] text-ink-500">{inc.id}</span>
                      <span className="flex-1 truncate text-xs text-ink-300">{inc.classification}</span>
                      <span className="text-[10px] text-ink-500">{fmtAgo(inc.resolved_at ?? inc.detected_at, s.now)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Card>

          <ThreatRadar />

          <Card>
            <CardHeader icon={Activity} title="MITRE ATT&CK Activity" subtitle="Anomalous events by tactic · 45-min correlation window" />
            <div className="space-y-2 p-4">
              {tacticCounts.map(({ t, n }) => (
                <div key={t} className="flex items-center gap-3 text-xs">
                  <span className="w-36 truncate text-ink-400">{t}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink-800/80">
                    <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(n / maxT) * 100}%`, background: TACTIC_HEX[t] }} />
                  </div>
                  <span className="w-6 text-right font-mono tabular-nums text-ink-300">{n}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </Reveal>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  suffix,
  sub,
  accent,
  tint,
  glow,
  children,
}: {
  icon: typeof Activity;
  label: string;
  value: number;
  suffix?: string;
  sub: string;
  accent: string;
  tint: string;
  glow?: boolean;
  children?: ReactNode;
}) {
  return (
    <Card className={cn("group overflow-hidden p-4 transition-transform duration-300 hover:-translate-y-1", glow && "glow-red border-coral-400/40")}>
      <div className={cn("pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br opacity-70 blur-2xl transition-opacity group-hover:opacity-100", tint)} />
      <div className="relative flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-blush-500">{label}</p>
        <span className={cn("grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br ring-1 ring-inset ring-ink-800", tint)}>
          <Icon className={cn("h-4 w-4", accent)} />
        </span>
      </div>
      <p className={cn("relative mt-2 font-display text-[44px] font-semibold leading-none tracking-[-0.04em] tabular-nums", accent)}>
        <CountUp value={value} />
        {suffix && <span className="ml-1 text-base font-medium text-ink-500">{suffix}</span>}
      </p>
      <p className="relative mt-2 truncate text-xs text-ink-400">{sub}</p>
      <div className="relative">{children}</div>
    </Card>
  );
}
