"use client";

import { Ban, CircleCheck, KeySquare, LoaderCircle, Play, ServerOff, ShieldCheck, StickyNote, UserX, XOctagon, Zap } from "lucide-react";
import { useState } from "react";
import { fmtClock, fmtDateTime } from "@/lib/format";
import { actionSteps } from "@/lib/playbooks";
import type { Incident, ResponseAction } from "@/lib/types";
import { useSoc, socStore } from "@/lib/useSoc";
import { Card, CardHeader, cn } from "../ui";

const ICONS: Record<ResponseAction["icon"], typeof Ban> = {
  revoke: UserX,
  block: Ban,
  isolate: ServerOff,
  kill: XOctagon,
  keys: KeySquare,
  quarantine: ServerOff,
};

export function ResponsePanel({ inc }: { inc: Incident }) {
  const { runningActions } = useSoc();
  const idle = inc.actions.filter((a) => a.state === "idle").length;
  const anyRunning = inc.actions.some((a) => a.state === "running");

  return (
    <Card>
      <CardHeader
        icon={Zap}
        title="Automated Defensive Response"
        subtitle="SOAR playbook derived from the systems this attack touched"
        right={
          idle > 0 && inc.status !== "Resolved" ? (
            <button
              disabled={anyRunning}
              onClick={() => void socStore.runPlaybook(inc.id)}
              className="inline-flex items-center gap-1 rounded-md bg-lilac-500/15 px-2 py-1 text-[11px] font-semibold text-lilac-300 ring-1 ring-lilac-500/40 hover:bg-lilac-500/25 disabled:opacity-50"
            >
              <Play className="h-3 w-3" /> Run full playbook
            </button>
          ) : null
        }
      />
      <div className="space-y-2 p-3">
        {inc.actions.map((a) => {
          const Icon = ICONS[a.icon];
          const stepIdx = runningActions[`${inc.id}:${a.id}`];
          const steps = actionSteps(a);
          return (
            <div
              key={a.id}
              className={cn(
                "rounded-lg border p-3 transition",
                a.state === "done" ? "border-lilac-500/30 bg-lilac-500/[0.05]" : a.state === "running" ? "border-blush-500/40 bg-blush-500/[0.05]" : "border-ink-800 bg-ink-950/50",
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    "grid h-8 w-8 shrink-0 place-items-center rounded-lg ring-1 ring-inset",
                    a.state === "done" ? "bg-lilac-500/15 text-lilac-300 ring-lilac-500/40" : "bg-ink-800 text-ink-300 ring-ink-700",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink-100">{a.label}</p>
                  <p className="text-[11px] leading-snug text-ink-400">{a.description}</p>
                  <p className="mt-1 truncate font-mono text-[10px] text-peach-300/80">target: {a.target}</p>
                </div>
                {a.state === "idle" && inc.status !== "Resolved" && (
                  <button
                    onClick={() => void socStore.executeAction(inc.id, a.id)}
                    className="shrink-0 rounded-full bg-ink-50 px-4 py-1.5 text-xs font-semibold text-ink-950 shadow shadow-coral-900/50 hover:bg-coral-500"
                  >
                    Execute
                  </button>
                )}
                {a.state === "running" && <LoaderCircle className="h-5 w-5 shrink-0 animate-spin text-blush-300" />}
                {a.state === "done" && <CircleCheck className="h-5 w-5 shrink-0 text-lilac-400" />}
              </div>
              {a.state === "running" && stepIdx !== undefined && (
                <div className="mt-2 space-y-1 rounded-md bg-ink-950/80 p-2 font-mono text-[10.5px]">
                  {steps.slice(0, stepIdx + 1).map((st, i) => (
                    <p key={st} className={i === stepIdx ? "text-blush-300" : "text-ink-500"}>
                      {i === stepIdx ? "▸" : "✓"} {st}
                    </p>
                  ))}
                  <div className="h-1 overflow-hidden rounded-full bg-ink-800">
                    <div className="h-full bg-blush-400 transition-all duration-500" style={{ width: `${((stepIdx + 1) / steps.length) * 100}%` }} />
                  </div>
                </div>
              )}
              {a.state === "done" && a.executedAt && (
                <p className="mt-2 font-mono text-[10px] text-lilac-300/80">
                  ✓ executed {inc.historical ? fmtDateTime(a.executedAt) : fmtClock(a.executedAt)} by {a.executedBy} · risk −{Math.round(a.riskReduction * 100)}%
                </p>
              )}
            </div>
          );
        })}
        {inc.status === "Contained" && (
          <button
            onClick={() => socStore.resolve(inc.id)}
            className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-ink-700 bg-ink-800/60 py-2 text-sm font-medium text-ink-200 hover:bg-ink-700"
          >
            <ShieldCheck className="h-4 w-4 text-lilac-400" /> Mark resolved & close case
          </button>
        )}
      </div>
    </Card>
  );
}

export function NotesPanel({ inc }: { inc: Incident }) {
  const [text, setText] = useState("");
  return (
    <Card>
      <CardHeader icon={StickyNote} title="Analyst Notes" subtitle={`Assignee: ${inc.assignee}`} />
      <div className="space-y-2 p-3">
        {inc.notes.length === 0 && <p className="px-1 text-xs text-ink-500">No notes yet.</p>}
        {inc.notes.map((n) => (
          <div key={n.id} className="rounded-lg border border-ink-800 bg-ink-950/50 p-2.5">
            <p className="text-[11px] text-ink-500">
              <span className="font-medium text-ink-300">{n.author}</span> · {fmtDateTime(n.timestamp)}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink-300">{n.text}</p>
          </div>
        ))}
        {inc.status !== "Resolved" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!text.trim()) return;
              socStore.addNote(inc.id, text.trim());
              setText("");
            }}
            className="flex gap-2"
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Add an investigation note…"
              className="min-w-0 flex-1 rounded-md border border-ink-800 bg-ink-950 px-2.5 py-1.5 text-xs text-ink-200 placeholder:text-ink-600 focus:border-blush-500/50 focus:outline-none"
            />
            <button className="rounded-md bg-ink-800 px-3 text-xs font-medium text-ink-200 hover:bg-ink-700">Add</button>
          </form>
        )}
      </div>
    </Card>
  );
}
