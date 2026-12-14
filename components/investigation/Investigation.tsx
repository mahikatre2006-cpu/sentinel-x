"use client";

import { Clock, GitBranch, ListOrdered, ShieldCheck, Siren, Workflow } from "lucide-react";
import { SOURCE_META } from "@/lib/assets";
import { fmtAgo, fmtDateTime, fmtDuration } from "@/lib/format";
import { useSoc, socStore } from "@/lib/useSoc";
import { Card, CardHeader, cn, SeverityBadge, SourceIcons, StatusBadge, TACTIC_HEX } from "../ui";
import { Reveal, Scramble } from "../fx/motion";
import { AttackGraph } from "./AttackGraph";
import { RiskGauge } from "./RiskGauge";
import { NotesPanel, ResponsePanel } from "./ResponsePanel";
import { Timeline } from "./Timeline";
import { XaiPanel } from "./XaiPanel";

export function Investigation() {
  const s = useSoc();
  const inc = s.incidents.find((i) => i.id === s.selectedIncidentId) ?? s.incidents[0];

  if (!s.ready) return <p className="p-10 text-center text-sm text-ink-500">Loading investigation workspace…</p>;
  if (!inc) return <p className="p-10 text-center text-sm text-ink-500">No incidents yet — launch a scenario from the top bar.</p>;

  const r = inc.risk;
  const reduced = inc.risk_score < inc.base_risk;

  return (
    <Reveal key={inc.id} deps={[inc.id]} className="space-y-5">
      {/* Incident switcher */}
      <div data-reveal className="flex gap-2 overflow-x-auto pb-1">
        {s.incidents.map((i) => (
          <button
            key={i.id}
            onClick={() => socStore.select(i.id)}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-left transition",
              i.id === inc.id
                ? "border-blush-300/50 bg-gradient-to-r from-blush-400/15 to-peach-300/5 shadow-[0_10px_24px_-14px_#ff6a3d]"
                : "border-ink-800 bg-ink-900/50 hover:-translate-y-0.5 hover:border-ink-600",
            )}
          >
            <span className={cn("h-2 w-2 rounded-full", i.status === "Active" ? "animate-pulse bg-coral-500" : i.status === "Contained" ? "bg-lilac-400" : "bg-ink-500")} />
            <span className="font-mono text-xs text-ink-300">{i.id}</span>
            <span className="max-w-48 truncate text-xs text-ink-400">{i.classification}</span>
          </button>
        ))}
      </div>

      {/* Header */}
      <Card className={cn("p-5", inc.status === "Active" && "glow-red border-coral-500/40")}>
        <div className="flex flex-wrap items-start gap-6">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm text-ink-400">{inc.id}</span>
              <SeverityBadge severity={inc.severity} />
              <StatusBadge status={inc.status} />
              {inc.historical && <span className="rounded bg-ink-800 px-1.5 py-0.5 text-[10px] text-ink-400">historical</span>}
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink-50">
              <Scramble text={inc.title} duration={1} />
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-400">
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" /> Detected {inc.historical ? fmtDateTime(inc.detected_at) : fmtAgo(inc.detected_at, s.now)}
              </span>
              <span className="flex items-center gap-1.5">
                <GitBranch className="h-3.5 w-3.5" /> {inc.events.length} events · dwell {fmtDuration(Date.parse(inc.last_seen) - Date.parse(inc.first_seen))}
              </span>
              {inc.contained_at && (
                <span className="flex items-center gap-1.5 text-lilac-300">
                  <ShieldCheck className="h-3.5 w-3.5" /> Contained in {fmtDuration(Date.parse(inc.contained_at) - Date.parse(inc.detected_at))}
                </span>
              )}
              <span>Assignee: <span className="text-ink-200">{inc.assignee}</span></span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <SourceIcons sources={inc.sources} />
              <span className="text-[11px] text-ink-500">{inc.sources.map((x) => SOURCE_META[x].product).join(" · ")}</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-1">
              {inc.tactics.map((t, i) => (
                <span key={t} className="flex items-center gap-1">
                  <span className="rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-50" style={{ background: `${TACTIC_HEX[t]}40`, boxShadow: `inset 0 0 0 1px ${TACTIC_HEX[t]}80` }}>
                    {t}
                  </span>
                  {i < inc.tactics.length - 1 && <span className="text-ink-600">→</span>}
                </span>
              ))}
            </div>
          </div>

          {/* Risk score */}
          <div className="flex w-full max-w-md items-center gap-4 rounded-xl border border-ink-800 bg-ink-950/60 p-4">
            <RiskGauge value={inc.risk_score} base={inc.base_risk} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-ink-500">risk formula</p>
                {reduced && (
                  <p className="font-mono text-[10px] text-lilac-300">
                    <span className="text-ink-500 line-through">{inc.base_risk}</span> → {inc.risk_score} residual
                  </p>
                )}
              </div>
            <div className="mt-2 space-y-1 font-mono text-[11px]">
              <Row label={`avg anomaly ${r.avgAnomaly.toFixed(2)} × 40`} value={r.anomalyPoints.toFixed(1)} />
              <Row label={`${r.uniqueTactics} unique tactics × 15`} value={r.tacticPoints.toString()} />
              <Row label={`asset criticality (${r.criticalAsset})`} value={r.assetCriticality.toString()} />
              <div className="flex justify-between border-t border-ink-800 pt-1 text-ink-300">
                <span>min(100, Σ)</span>
                <span className="font-semibold">{r.total}</span>
              </div>
            </div>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-8">
          <Card className="overflow-hidden">
            <CardHeader
              icon={Workflow}
              title="Reconstructed Attack Chain"
              subtitle="Swim-lanes per system · edges labelled with the pivot entity that stitched each hop · click a node for raw OCSF JSON"
              right={
                inc.status === "Active" ? (
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-coral-300">
                    <Siren className="h-3.5 w-3.5 animate-pulse" /> LIVE
                  </span>
                ) : null
              }
            />
            <div className="grid-bg">
              <AttackGraph inc={inc} />
            </div>
          </Card>
          <Card>
            <CardHeader icon={ListOrdered} title="Chronological Timeline" subtitle={`${inc.events.length} correlated anomalous events`} />
            <Timeline inc={inc} />
          </Card>
        </div>
        <div className="space-y-5 xl:col-span-4">
          <XaiPanel inc={inc} />
          <ResponsePanel inc={inc} />
          <NotesPanel inc={inc} />
        </div>
      </div>
    </Reveal>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-ink-500">
      <span>{label}</span>
      <span className="text-ink-300">+{value}</span>
    </div>
  );
}
