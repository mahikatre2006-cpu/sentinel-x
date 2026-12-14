"use client";

import { useState } from "react";
import { fmtClockMs, fmtDelta } from "@/lib/format";
import type { Incident, OCSFEvent } from "@/lib/types";
import { JsonDrawer } from "../JsonDrawer";
import { ScoreBar, SourceBadge, TACTIC_HEX, TacticBadge } from "../ui";

export function Timeline({ inc }: { inc: Incident }) {
  const [sel, setSel] = useState<OCSFEvent | null>(null);
  const t0 = Date.parse(inc.events[0]?.timestamp ?? inc.first_seen);
  return (
    <div className="relative px-4 py-3">
      <div className="absolute bottom-5 left-[27px] top-5 w-px bg-gradient-to-b from-ink-700 via-ink-800 to-transparent" />
      <ol className="space-y-1">
        {inc.events.map((e, i) => {
          const color = e.mitre_tactic ? TACTIC_HEX[e.mitre_tactic] : "#8f8578";
          const top = e.metadata.signals?.slice().sort((a, b) => b.weight - a.weight)[0];
          return (
            <li key={e.event_id}>
              <button onClick={() => setSel(e)} className="row-in group flex w-full items-start gap-3 rounded-lg px-1 py-2 text-left hover:bg-ink-800/40">
                <span className="relative z-10 mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full ring-4 ring-ink-950" style={{ background: `${color}33`, border: `1px solid ${color}` }}>
                  <span className="font-mono text-[9px] font-bold text-ink-100">{i + 1}</span>
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] text-ink-400">{fmtClockMs(e.timestamp)}</span>
                    <span className="font-mono text-[10px] text-ink-600">{i === 0 ? "T0" : fmtDelta(Date.parse(e.timestamp) - t0)}</span>
                    <SourceBadge source={e.source} />
                    {e.mitre_tactic && <TacticBadge tactic={e.mitre_tactic} />}
                    {e.metadata.mitre_technique && <span className="font-mono text-[10px] text-ink-500">{e.metadata.mitre_technique}</span>}
                  </div>
                  <p className="mt-1 truncate font-mono text-xs text-ink-200">
                    {e.action} <span className="text-ink-500">· {e.actor} @ {e.src_ip} → {e.target}</span>
                  </p>
                  {top && <p className="mt-0.5 truncate text-[11px] text-ink-500">↳ {top.label}: {top.detail}</p>}
                </div>
                <ScoreBar score={e.anomaly_score} width="w-10" />
              </button>
            </li>
          );
        })}
      </ol>
      <JsonDrawer events={sel ? [sel] : null} onClose={() => setSel(null)} />
    </div>
  );
}
