"use client";

import { ChevronDown, CircleCheck, ClipboardList, Funnel, Search, ScrollText } from "lucide-react";
import { useRouter } from "next/navigation";
import { Fragment, useState } from "react";
import { SOURCE_META } from "@/lib/assets";
import { fmtDateTime, fmtDuration } from "@/lib/format";
import type { AuditEntry, IncidentStatus, LogSource, Severity } from "@/lib/types";
import { useSoc, socStore } from "@/lib/useSoc";
import { Reveal, Scramble } from "../fx/motion";
import { Card, CardHeader, cn, riskText, SeverityBadge, SourceIcons, StatusBadge, TacticBadge } from "../ui";

const AUDIT_STYLE: Record<AuditEntry["kind"], string> = {
  detection: "bg-coral-500/15 text-coral-300 ring-coral-500/30",
  response: "bg-lilac-500/15 text-lilac-300 ring-lilac-500/30",
  status: "bg-blush-500/15 text-blush-300 ring-blush-500/30",
  note: "bg-ink-500/15 text-ink-300 ring-ink-500/30",
};

export function History() {
  const s = useSoc();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<IncidentStatus | "All">("All");
  const [sev, setSev] = useState<Severity | "All">("All");
  const [src, setSrc] = useState<LogSource | "All">("All");
  const [open, setOpen] = useState<string | null>(null);
  const [auditFilter, setAuditFilter] = useState<string>("All");

  const rows = s.incidents.filter((i) => {
    if (status !== "All" && i.status !== status) return false;
    if (sev !== "All" && i.severity !== sev) return false;
    if (src !== "All" && !i.sources.includes(src)) return false;
    if (q) {
      const hay = [i.id, i.title, i.assignee, ...i.entities.users, ...i.entities.ips, ...i.entities.hosts, ...i.notes.map((n) => n.text)].join(" ").toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  });

  const containedIncs = s.incidents.filter((i) => i.contained_at);
  const mttc = containedIncs.length
    ? containedIncs.reduce((a, i) => a + (Date.parse(i.contained_at!) - Date.parse(i.detected_at)), 0) / containedIncs.length
    : 0;
  const actions = s.incidents.flatMap((i) => i.actions.filter((a) => a.state === "done"));
  const audit = s.audit.filter((a) => auditFilter === "All" || a.incidentId === auditFilter).slice(0, 60);

  return (
    <Reveal className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total incidents" value={s.incidents.length.toString()} />
        <Stat label="Resolved" value={s.incidents.filter((i) => i.status === "Resolved").length.toString()} accent="text-lilac-300" />
        <Stat label="Mean time to contain" value={mttc ? fmtDuration(mttc) : "—"} accent="text-blush-300" />
        <Stat label="Containment actions" value={actions.length.toString()} accent="text-butter-300" />
      </div>

      <Card>
        <CardHeader icon={ClipboardList} title="Incident Case Log" subtitle="Past & resolved multi-stage incidents with containment actions and analyst notes" />
        <div className="flex flex-wrap items-center gap-2 border-b border-ink-800/80 px-4 py-3">
          <div className="relative min-w-64 flex-1">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-500" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search ID, entity (user / IP / host), assignee, notes…"
              className="w-full rounded-md border border-ink-800 bg-ink-950 py-1.5 pl-8 pr-3 text-xs text-ink-200 placeholder:text-ink-600 focus:border-blush-500/50 focus:outline-none"
            />
          </div>
          <Funnel className="h-3.5 w-3.5 text-ink-500" />
          <Select value={status} onChange={(v) => setStatus(v as IncidentStatus | "All")} options={["All", "Active", "Contained", "Resolved"]} label="Status" />
          <Select value={sev} onChange={(v) => setSev(v as Severity | "All")} options={["All", "Critical", "High", "Medium", "Low"]} label="Severity" />
          <Select value={src} onChange={(v) => setSrc(v as LogSource | "All")} options={["All", "IAM", "Cloud", "Endpoint", "WebApp", "Database"]} label="Source" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-ink-800 bg-ink-950/40 text-[10px] uppercase tracking-wider text-ink-500">
              <tr>
                <th className="w-8 px-3 py-2" />
                <th className="px-3 py-2">Incident</th>
                <th className="px-3 py-2">Severity</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Risk</th>
                <th className="px-3 py-2">Systems</th>
                <th className="px-3 py-2">Containment actions</th>
                <th className="px-3 py-2">Analyst</th>
                <th className="px-3 py-2">Detected</th>
                <th className="px-3 py-2">Notes</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => {
                const isOpen = open === i.id;
                const done = i.actions.filter((a) => a.state === "done");
                return (
                  <Fragment key={i.id}>
                    <tr onClick={() => setOpen(isOpen ? null : i.id)} className={cn("cursor-pointer border-b border-ink-800/60 transition hover:bg-ink-800/30", isOpen && "bg-ink-800/20")}>
                      <td className="px-3 py-3">
                        <ChevronDown className={cn("h-4 w-4 text-ink-500 transition", isOpen && "rotate-180")} />
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-mono text-ink-400">{i.id}</p>
                        <p className="max-w-xs truncate text-[13px] font-medium text-ink-100">{i.classification}</p>
                      </td>
                      <td className="px-3 py-3">
                        <SeverityBadge severity={i.severity} />
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={i.status} />
                      </td>
                      <td className="px-3 py-3 font-mono">
                        <span className={cn("text-sm font-bold", riskText(i.risk_score))}>{i.risk_score}</span>
                        {i.risk_score < i.base_risk && <span className="ml-1 text-ink-600 line-through">{i.base_risk}</span>}
                      </td>
                      <td className="px-3 py-3">
                        <SourceIcons sources={i.sources} />
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex max-w-xs flex-wrap gap-1">
                          {done.length === 0 && <span className="text-ink-600">none yet</span>}
                          {done.map((a) => (
                            <span key={a.id} className="inline-flex items-center gap-1 rounded bg-lilac-500/10 px-1.5 py-0.5 text-[10px] text-lilac-300 ring-1 ring-inset ring-lilac-500/30">
                              <CircleCheck className="h-3 w-3" /> {a.label}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-ink-300">{i.assignee}</td>
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-ink-400">{fmtDateTime(i.detected_at)}</td>
                      <td className="px-3 py-3 font-mono text-ink-400">{i.notes.length}</td>
                    </tr>
                    {isOpen && (
                      <tr className="border-b border-ink-800/60 bg-ink-950/40">
                        <td />
                        <td colSpan={9} className="px-3 py-4">
                          <div className="grid gap-4 lg:grid-cols-3">
                            <div>
                              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-500">Kill chain</p>
                              <div className="flex flex-wrap gap-1">
                                {i.tactics.map((t) => (
                                  <TacticBadge key={t} tactic={t} />
                                ))}
                              </div>
                              <p className="mb-1 mt-3 text-[10px] font-semibold uppercase tracking-wider text-ink-500">Entities</p>
                              <p className="font-mono text-[11px] leading-relaxed text-ink-300">
                                {[...i.entities.users, ...i.entities.ips, ...i.entities.hosts].join(" · ")}
                              </p>
                              <p className="mb-1 mt-3 text-[10px] font-semibold uppercase tracking-wider text-ink-500">Timeline</p>
                              <p className="text-[11px] text-ink-400">
                                Detected {fmtDateTime(i.detected_at)}
                                {i.contained_at && <> · contained {fmtDateTime(i.contained_at)}</>}
                                {i.resolved_at && <> · resolved {fmtDateTime(i.resolved_at)}</>}
                              </p>
                              <button
                                onClick={() => {
                                  socStore.select(i.id);
                                  router.push("/investigation");
                                }}
                                className="mt-3 rounded-md bg-blush-500/15 px-2.5 py-1 text-[11px] font-semibold text-blush-300 ring-1 ring-blush-500/40 hover:bg-blush-500/25"
                              >
                                Open attack chain →
                              </button>
                            </div>
                            <div>
                              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-500">Executed containment</p>
                              <ul className="space-y-1.5">
                                {i.actions.map((a) => (
                                  <li key={a.id} className="text-[11px]">
                                    <span className={a.state === "done" ? "text-lilac-300" : "text-ink-500"}>{a.state === "done" ? "✓" : "○"} {a.label}</span>
                                    {a.executedAt && (
                                      <span className="block font-mono text-[10px] text-ink-500">
                                        {fmtDateTime(a.executedAt)} · {a.executedBy}
                                      </span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-500">Analyst notes</p>
                              {i.notes.length === 0 && <p className="text-[11px] text-ink-600">No notes.</p>}
                              <ul className="space-y-2">
                                {i.notes.map((n) => (
                                  <li key={n.id} className="rounded-md border border-ink-800 bg-ink-900/60 p-2 text-[11px] leading-relaxed text-ink-300">
                                    {n.text}
                                    <span className="mt-1 block text-[10px] text-ink-500">
                                      — {n.author}, {fmtDateTime(n.timestamp)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-3 py-10 text-center text-ink-500">
                    {s.ready ? "No incidents match the current filters." : "Loading case log…"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader
          icon={ScrollText}
          title="Immutable Audit Trail"
          subtitle="Every detection, automated response, status change and note"
          right={
            <Select
              value={auditFilter}
              onChange={setAuditFilter}
              options={["All", ...s.incidents.map((i) => i.id)]}
              label="Incident"
            />
          }
        />
        <div className="max-h-96 overflow-y-auto">
          {audit.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-ink-800/50 px-4 py-2 text-xs">
              <span className="w-28 shrink-0 font-mono text-[11px] text-ink-500">{fmtDateTime(a.timestamp)}</span>
              <span className={cn("w-20 shrink-0 rounded px-1.5 py-0.5 text-center text-[10px] font-semibold uppercase ring-1 ring-inset", AUDIT_STYLE[a.kind])}>{a.kind}</span>
              <span className="w-20 shrink-0 font-mono text-[11px] text-ink-400">{a.incidentId}</span>
              <span className="order-last min-w-0 basis-full text-ink-300 sm:order-none sm:basis-auto sm:flex-1 sm:truncate" title={a.message}>
                {a.message}
              </span>
              <span className="shrink-0 text-[11px] text-ink-500">{a.actor}</span>
            </div>
          ))}
          {audit.length === 0 && <p className="p-6 text-center text-sm text-ink-500">No audit entries.</p>}
        </div>
      </Card>

      <p className="text-center text-[11px] text-ink-600">
        Sources monitored: {Object.values(SOURCE_META).map((m) => m.product).join(" · ")}
      </p>
    </Reveal>
  );
}

function Stat({ label, value, accent = "text-ink-100" }: { label: string; value: string; accent?: string }) {
  return (
    <Card className="p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-blush-500">{label}</p>
      <p className={cn("mt-1 font-display text-[34px] font-semibold tracking-[-0.04em] tabular-nums", accent)}>
        <Scramble text={value} />
      </p>
    </Card>
  );
}

function Select({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: string[]; label: string }) {
  return (
    <label className="flex items-center gap-1.5 text-[11px] text-ink-500">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-md border border-ink-800 bg-ink-950 px-2 py-1.5 text-xs text-ink-200 focus:border-blush-500/50 focus:outline-none"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}
