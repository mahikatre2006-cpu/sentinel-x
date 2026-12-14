"use client";

import { Activity, Brain, Crosshair, Layers, Network, Server, Sparkles } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import type { Incident, TriggerFactor } from "@/lib/types";
import { Card, CardHeader, cn } from "../ui";

/** Render **bold** and `code` from the generated narrative. */
function rich(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, i) => {
    if (p.startsWith("**")) return <strong key={i} className="font-semibold text-ink-50">{p.slice(2, -2)}</strong>;
    if (p.startsWith("`")) return <code key={i} className="rounded bg-ink-800 px-1 font-mono text-[11px] text-butter-200">{p.slice(1, -1)}</code>;
    return <Fragment key={i}>{p}</Fragment>;
  });
}

const KIND: Record<TriggerFactor["kind"], { icon: typeof Brain; color: string }> = {
  stages: { icon: Layers, color: "text-blush-300" },
  asset: { icon: Server, color: "text-coral-300" },
  entity: { icon: Network, color: "text-blush-300" },
  behavior: { icon: Activity, color: "text-butter-300" },
  volume: { icon: Crosshair, color: "text-mauve-300" },
};

export function XaiPanel({ inc }: { inc: Incident }) {
  return (
    <Card>
      <CardHeader icon={Brain} title="Explainable AI Analysis" subtitle="Why SENTINEL-X raised this incident" />
      <div className="space-y-4 p-4">
        <div className="rounded-lg border border-blush-500/20 bg-blush-500/[0.04] p-3">
          <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-blush-300">
            <Sparkles className="h-3.5 w-3.5" /> Attack narrative
          </p>
          <p className="text-[13px] leading-relaxed text-ink-300">{rich(inc.narrative)}</p>
        </div>

        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-500">Trigger breakdown</p>
          <ul className="space-y-1.5">
            {inc.triggers.map((t, i) => {
              const k = KIND[t.kind];
              return (
                <li key={`${t.label}-${i}`} className="flex items-start gap-2.5 rounded-lg border border-ink-800/80 bg-ink-950/50 px-3 py-2">
                  <k.icon className={cn("mt-0.5 h-4 w-4 shrink-0", k.color)} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-ink-100">{t.label}</p>
                    <p className="text-[11px] leading-snug text-ink-400">{t.detail}</p>
                  </div>
                  {t.points !== undefined && (
                    <span className="shrink-0 rounded bg-ink-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-butter-200">+{t.points}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </Card>
  );
}
