"use client";

import { Braces, ChevronRight, Cpu, Network, Radar, Zap } from "lucide-react";

export function PipelineStrip({ ingested, anomalies, incidents, actions }: { ingested: number; anomalies: number; incidents: number; actions: number }) {
  const steps = [
    { icon: Radar, label: "Ingest", sub: "5 sources", value: ingested.toLocaleString(), color: "text-blush-300" },
    { icon: Braces, label: "Normalize", sub: "OCSF-lite", value: ingested.toLocaleString(), color: "text-peach-300" },
    { icon: Cpu, label: "Detect", sub: "anomaly ≥ 0.50", value: anomalies.toLocaleString(), color: "text-butter-300" },
    { icon: Network, label: "Correlate", sub: "≥2 systems · ≥2 tactics", value: incidents.toString(), color: "text-coral-300" },
    { icon: Zap, label: "Respond", sub: "SOAR actions", value: actions.toString(), color: "text-lilac-300" },
  ];
  return (
    <div className="grid grid-cols-2 gap-2 rounded-xl border border-ink-800/80 bg-ink-900/30 p-2 md:grid-cols-5">
      {steps.map((st, i) => (
        <div key={st.label} className="relative flex items-center gap-3 rounded-lg bg-ink-950/40 px-3 py-2">
          <st.icon className={`h-4 w-4 shrink-0 ${st.color}`} />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-ink-200">
              {st.label} <span className="font-normal text-ink-500">· {st.sub}</span>
            </p>
            <p className={`font-mono text-sm font-semibold tabular-nums ${st.color}`}>{st.value}</p>
          </div>
          {i < steps.length - 1 && <ChevronRight className="absolute -right-2.5 z-10 hidden h-4 w-4 text-ink-600 md:block" />}
        </div>
      ))}
    </div>
  );
}
