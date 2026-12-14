"use client";

import { Braces, Copy, X } from "lucide-react";
import { useEffect, useState } from "react";
import { SOURCE_META } from "@/lib/assets";
import { fmtClockMs } from "@/lib/format";
import type { OCSFEvent } from "@/lib/types";
import { cn, JsonView, ScoreBar, SourceBadge, TacticBadge } from "./ui";

export function JsonDrawer({ events, title, onClose }: { events: OCSFEvent[] | null; title?: string; onClose: () => void }) {
  const [idx, setIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!events || events.length === 0) return null;
  const ev = events[Math.min(idx, events.length - 1)];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink-950/60 backdrop-blur-sm" onClick={onClose}>
      <aside
        className="flex h-full w-full max-w-2xl flex-col border-l border-ink-800 bg-ink-950 shadow-[-30px_0_60px_-30px_rgba(120,70,30,0.45)]"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-ink-800 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-ink-400">
              <Braces className="h-4 w-4 text-blush-400" />
              Normalized OCSF-lite event
            </div>
            <h3 className="mt-1 truncate text-base font-semibold text-ink-100">{title ?? ev.action}</h3>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <SourceBadge source={ev.source} />
              {ev.mitre_tactic && <TacticBadge tactic={ev.mitre_tactic} />}
              <ScoreBar score={ev.anomaly_score} />
              <span className="font-mono text-[11px] text-ink-500">{fmtClockMs(ev.timestamp)}</span>
            </div>
          </div>
          <button onClick={onClose} className="rounded-md p-1.5 text-ink-400 hover:bg-ink-800 hover:text-ink-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </header>

        {events.length > 1 && (
          <div className="flex gap-1 overflow-x-auto border-b border-ink-800 px-5 py-2">
            {events.map((e, i) => (
              <button
                key={e.event_id}
                onClick={() => setIdx(i)}
                className={cn(
                  "whitespace-nowrap rounded-md px-2 py-1 font-mono text-[11px]",
                  i === idx ? "bg-blush-500/15 text-blush-300 ring-1 ring-blush-500/40" : "text-ink-400 hover:bg-ink-800",
                )}
              >
                #{i + 1} {fmtClockMs(e.timestamp)}
              </button>
            ))}
          </div>
        )}

        {ev.metadata.signals && ev.metadata.signals.length > 0 && (
          <div className="border-b border-ink-800 px-5 py-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-500">
              Detection signals · noisy-OR fusion → {ev.anomaly_score.toFixed(2)}
            </p>
            <div className="space-y-1.5">
              {ev.metadata.signals.map((s) => (
                <div key={s.id} className="flex items-start gap-3 text-xs">
                  <span className="w-10 shrink-0 text-right font-mono text-butter-300">{s.weight.toFixed(2)}</span>
                  <div className="min-w-0">
                    <span className="font-medium text-ink-200">{s.label}</span>
                    <span className="text-ink-500"> — {s.detail}</span>
                    {s.technique && <span className="ml-1 font-mono text-[10px] text-blush-300/80">[{s.technique}]</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="relative flex-1 overflow-auto bg-ink-950 px-5 py-4">
          <button
            onClick={() => {
              void navigator.clipboard?.writeText(JSON.stringify(ev, null, 2));
              setCopied(true);
              setTimeout(() => setCopied(false), 1200);
            }}
            className="absolute right-5 top-3 inline-flex items-center gap-1 rounded-md border border-ink-800 bg-ink-900 px-2 py-1 text-[11px] text-ink-400 hover:text-ink-100"
          >
            <Copy className="h-3 w-3" /> {copied ? "Copied" : "Copy"}
          </button>
          <JsonView value={ev} />
        </div>
        <footer className="border-t border-ink-800 px-5 py-2 text-[11px] text-ink-500">
          Source: {SOURCE_META[ev.source].product} · vendor event “{ev.metadata.raw_event_type}”
        </footer>
      </aside>
    </div>
  );
}
