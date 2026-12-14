// ─── In-memory SOC store + real-time simulation loop ─────────────────────────
// A tiny external store (useSyncExternalStore-compatible). Nothing here runs on
// the server: start() is invoked from a client effect, so Date.now() and
// Math.random() never execute during prerendering.

import { GEO } from "./assets";
import { buildIncident, correlate, residualRisk, CORRELATION_WINDOW_MS } from "./correlator";
import { DetectionEngine, ANOMALY_THRESHOLD } from "./detectionEngine";
import { normalize } from "./normalizer";
import { actionSteps } from "./playbooks";
import {
  backgroundLog,
  credentialTheftScenario,
  liveScenario,
  SCENARIO_MENU,
  uid,
  webRceScenario,
  type ScenarioDef,
  type ScenarioId,
} from "./simulator";
import type { AuditEntry, Incident, LogSource, OCSFEvent, RawLog, Toast } from "./types";

export const ANALYST = "You (Tier-2 Analyst)";
const TICK_MS = 500;
const LOG_CAP = 250;

export interface ScenarioRun {
  tag: string;
  scenarioId: ScenarioId;
  name: string;
  startedAt: number;
  total: number;
  emitted: number;
  cancelled: number;
  pending: Array<{ due: number; raw: RawLog; label: string }>;
}

export interface SocState {
  ready: boolean;
  now: number;
  logs: OCSFEvent[]; // newest first
  anomalies: OCSFEvent[]; // chronological (live window)
  incidents: Incident[]; // newest first
  audit: AuditEntry[]; // newest first
  totalLogs: number;
  totalAnomalies: number;
  logsPerSec: number;
  epsHistory: number[];
  sourceCounts: Record<LogSource, number>;
  toasts: Toast[];
  selectedIncidentId: string | null;
  runs: ScenarioRun[];
  /** key = `${incidentId}:${actionId}` → current step index */
  runningActions: Record<string, number>;
}

const ZERO_SOURCES: Record<LogSource, number> = { IAM: 0, Cloud: 0, Endpoint: 0, WebApp: 0, Database: 0 };

export const EMPTY_STATE: SocState = {
  ready: false,
  now: 0,
  logs: [],
  anomalies: [],
  incidents: [],
  audit: [],
  totalLogs: 0,
  totalAnomalies: 0,
  logsPerSec: 0,
  epsHistory: [],
  sourceCounts: ZERO_SOURCES,
  toasts: [],
  selectedIncidentId: null,
  runs: [],
  runningActions: {},
};

class SocStore {
  private state: SocState = EMPTY_STATE;
  private listeners = new Set<() => void>();
  private engine = new DetectionEngine();
  private timer: ReturnType<typeof setInterval> | null = null;
  private arrivals: number[] = [];
  private assignment = new Map<string, string>(); // event_id → incident id
  private incidentSeq = 2051;
  private started = false;

  // ── external-store plumbing ────────────────────────────────────────────────
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getState = () => this.state;
  getServerState = () => EMPTY_STATE;

  private set(patch: Partial<SocState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  // ── lifecycle ──────────────────────────────────────────────────────────────
  start() {
    if (this.started) return;
    this.started = true;
    this.seed();
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.started = false;
  }

  // ── seeding: history + warm baselines ─────────────────────────────────────
  private seed() {
    const now = Date.now();
    const history = this.buildHistoricalIncidents(now);

    // Warm the live engine with ~60 s of background traffic.
    const backlog: OCSFEvent[] = [];
    const counts = { ...ZERO_SOURCES };
    for (let i = 0; i < 160; i++) {
      const ts = new Date(now - 60_000 + i * 375 + Math.floor(Math.random() * 300)).toISOString();
      const ev = this.engine.analyze(normalize(backgroundLog(ts)));
      counts[ev.source]++;
      backlog.push(ev);
    }
    const eps = Array.from({ length: 40 }, (_, i) => 12 + Math.round(4 * Math.sin(i / 4) + Math.random() * 3));

    const audit: AuditEntry[] = history.flatMap((inc) => historicalAudit(inc)).sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    this.set({
      ready: true,
      now,
      logs: backlog.reverse().slice(0, LOG_CAP),
      anomalies: [],
      incidents: history,
      audit,
      totalLogs: 1_284_310 + backlog.length,
      totalAnomalies: 3_412,
      logsPerSec: eps[eps.length - 1],
      epsHistory: eps,
      sourceCounts: counts,
      selectedIncidentId: history[0]?.id ?? null,
    });
  }

  private buildHistoricalIncidents(now: number): Incident[] {
    const day = 86_400_000;
    const specs: Array<{ id: string; def: ScenarioDef; t0: number; assignee: string; notes: string[]; closeMin: number }> = [
      {
        id: "INC-2047",
        def: credentialTheftScenario({
          victim: "s.okafor",
          attackerIp: "91.219.236.18",
          attackerGeo: GEO.singapore,
          failedAttempts: 5,
          policy: "IAMFullAccess",
          bastion: "bastion-01",
          db: "db-replica-02",
          dumpBytes: 0.87e9,
          table: "payment_methods",
          tag: "hist-2047",
        }),
        t0: Math.floor((now - 3 * day) / day) * day + (2 * 60 + 14) * 60_000,
        assignee: "R. Kowalski",
        closeMin: 74,
        notes: [
          "Okta confirmed session token replay from residential proxy; s.okafor's laptop had an infostealer (RedLine) — reimaged.",
          "pg_dump of payment_methods terminated at 870 MB; tokens only, PANs are vaulted. Legal notified as precaution. Root cause: MFA fatigue push accepted at 02:13.",
        ],
      },
      {
        id: "INC-2041",
        def: webRceScenario({ attackerIp: "193.142.146.35", webHost: "web-02", fanout: 9, tag: "hist-2041", rce: false }),
        t0: Math.floor((now - 9 * day) / day) * day + (14 * 60 + 5) * 60_000,
        assignee: "S. Okafor",
        closeMin: 52,
        notes: [
          "xp_cmdshell path via legacy /api/products endpoint — WAF rule 932100 was in COUNT mode after a false-positive tuning change.",
          "web-02 isolated before any share was encrypted. Patched, WAF rule switched to BLOCK, IOC 193.142.146.35 pushed to TI platform.",
        ],
      },
    ];

    return specs.map((s) => {
      const engine = new DetectionEngine();
      for (const raw of s.def.prelude(s.t0)) engine.observe(normalize(raw));
      const events = s.def.stages
        .map((st) => engine.analyze(normalize(st.build(new Date(s.t0 + st.histOffsetMin * 60_000).toISOString()))))
        .filter((e) => e.anomaly_score >= ANOMALY_THRESHOLD && e.mitre_tactic);
      const cluster = correlate(events)[0] ?? events;
      const detected = new Date(Date.parse(cluster[cluster.length - 1].timestamp) + 40_000).toISOString();
      let inc = buildIncident(s.id, cluster, detected);
      const contained = Date.parse(detected) + 6 * 60_000;
      inc = {
        ...inc,
        historical: true,
        status: "Resolved",
        assignee: s.assignee,
        detected_at: detected,
        contained_at: new Date(contained).toISOString(),
        resolved_at: new Date(contained + s.closeMin * 60_000).toISOString(),
        actions: inc.actions.map((a, i) => ({
          ...a,
          state: "done",
          executedAt: new Date(contained - (inc.actions.length - i) * 45_000).toISOString(),
          executedBy: i === 0 ? "SOAR Engine (auto)" : s.assignee,
        })),
        notes: s.notes.map((text, i) => ({
          id: uid("note-"),
          author: s.assignee,
          timestamp: new Date(contained + (i + 1) * (s.closeMin / 2) * 60_000).toISOString(),
          text,
        })),
      };
      inc.risk_score = Math.min(5, residualRisk(inc.base_risk, inc)); // resolved → residual floor
      return inc;
    });
  }

  // ── simulation tick ────────────────────────────────────────────────────────
  private tick() {
    const now = Date.now();
    const s = this.state;

    // Background traffic: ~10–20 events/s with a slow sinusoidal rhythm.
    const rate = 14 + 4 * Math.sin(now / 9000) + (Math.random() - 0.5) * 4;
    const n = Math.max(1, Math.round((rate * TICK_MS) / 1000));
    const raws: RawLog[] = [];
    for (let i = 0; i < n; i++) {
      raws.push(backgroundLog(new Date(now - Math.floor(Math.random() * TICK_MS)).toISOString()));
    }

    // Due attack stages.
    const runs = s.runs.map((r) => ({ ...r, pending: [...r.pending] }));
    for (const r of runs) {
      while (r.pending.length && r.pending[0].due <= now) {
        const st = r.pending.shift()!;
        raws.push(st.raw);
        r.emitted++;
      }
    }
    const finishedRuns = runs.filter((r) => r.pending.length === 0);
    const activeRuns = runs.filter((r) => r.pending.length > 0);

    raws.sort((a, b) => rawTs(a).localeCompare(rawTs(b)));
    const events = raws.map((r) => this.engine.analyze(normalize(r)));

    const counts = { ...s.sourceCounts };
    events.forEach((e) => counts[e.source]++);
    this.arrivals.push(...events.map(() => now));
    this.arrivals = this.arrivals.filter((t) => now - t < 3000);
    const eps = Math.round(this.arrivals.length / 3);

    const newAnoms = events.filter((e) => e.anomaly_score >= ANOMALY_THRESHOLD && e.mitre_tactic);
    const anomalies = [...s.anomalies, ...newAnoms].filter((e) => now - Date.parse(e.timestamp) < CORRELATION_WINDOW_MS).slice(-400);

    const toasts = [...s.toasts];
    const audit = [...s.audit];
    const incidents = newAnoms.length ? this.correlateInto(anomalies, s.incidents, now, toasts, audit) : s.incidents;

    for (const r of finishedRuns) {
      if (r.cancelled === 0) {
        toasts.push({ id: uid("t-"), tone: "info", title: `${r.name}: all ${r.total} stages streamed`, body: "Attack simulation complete." });
      }
    }

    this.set({
      now,
      logs: [...events.reverse(), ...s.logs].slice(0, LOG_CAP),
      anomalies,
      incidents,
      audit,
      totalLogs: s.totalLogs + events.length,
      totalAnomalies: s.totalAnomalies + newAnoms.length,
      logsPerSec: eps,
      epsHistory: [...s.epsHistory, eps].slice(-40),
      sourceCounts: counts,
      runs: activeRuns,
      toasts,
    });
    for (const t of toasts) if (!s.toasts.includes(t)) this.autoDismiss(t.id);
  }

  private correlateInto(anomalies: OCSFEvent[], incidents: Incident[], now: number, toasts: Toast[], audit: AuditEntry[]): Incident[] {
    const closed = new Set(incidents.filter((i) => i.status !== "Active").map((i) => i.id));
    // Events already owned by a contained/resolved incident are consumed.
    const pool = anomalies.filter((e) => {
      const owner = this.assignment.get(e.event_id);
      return !owner || !closed.has(owner);
    });
    const nowIso = new Date(now).toISOString();
    let next = [...incidents];

    for (const cluster of correlate(pool)) {
      const owners = cluster.map((e) => this.assignment.get(e.event_id)).filter((x): x is string => !!x && !closed.has(x));
      const existingId = owners[0];
      const prev = existingId ? next.find((i) => i.id === existingId) : undefined;
      if (prev && prev.events.length === cluster.length) continue; // unchanged

      const id = existingId ?? `INC-${this.incidentSeq++}`;
      const inc = buildIncident(id, cluster, nowIso, prev);
      cluster.forEach((e) => this.assignment.set(e.event_id, id));

      if (prev) {
        next = next.map((i) => (i.id === id ? inc : i));
        const added = cluster.length - prev.events.length;
        audit.unshift({
          id: uid("a-"),
          timestamp: nowIso,
          incidentId: id,
          actor: "Correlation Engine",
          kind: "detection",
          message: `+${added} correlated event${added > 1 ? "s" : ""} → ${inc.tactics.length} tactics, risk ${inc.base_risk}`,
        });
      } else {
        next = [inc, ...next];
        toasts.push({
          id: uid("t-"),
          tone: "danger",
          title: `${inc.severity} multi-stage incident ${id}`,
          body: `${inc.classification} — ${inc.sources.length} systems, ${inc.tactics.length} tactics`,
          incidentId: id,
        });
        audit.unshift({
          id: uid("a-"),
          timestamp: nowIso,
          incidentId: id,
          actor: "Correlation Engine",
          kind: "detection",
          message: `Incident opened: ${inc.classification} (risk ${inc.base_risk}, ${inc.severity})`,
        });
        if (!this.state.selectedIncidentId || this.state.incidents.find((i) => i.id === this.state.selectedIncidentId)?.historical) {
          this.state = { ...this.state, selectedIncidentId: id };
        }
      }
    }
    return next;
  }

  // ── user actions ───────────────────────────────────────────────────────────
  launchScenario(id: ScenarioId) {
    if (!this.state.ready) return;
    const now = Date.now();
    const tag = uid("run-");
    const def = liveScenario(id, tag);
    for (const raw of def.prelude(now)) this.engine.observe(normalize(raw));
    const run: ScenarioRun = {
      tag,
      scenarioId: id,
      name: SCENARIO_MENU.find((m) => m.id === id)!.name,
      startedAt: now,
      total: def.stages.length,
      emitted: 0,
      cancelled: 0,
      pending: def.stages.map((st) => {
        const due = now + st.liveDelayMs;
        return { due, raw: st.build(new Date(due).toISOString()), label: st.label };
      }),
    };
    const toast: Toast = { id: uid("t-"), tone: "info", title: `Launching ${def.short}: ${def.name}`, body: "Attack stages are streaming into the live log pipeline…" };
    this.set({ runs: [...this.state.runs, run], toasts: [...this.state.toasts, toast] });
    this.autoDismiss(toast.id);
  }

  select(id: string | null) {
    this.set({ selectedIncidentId: id });
  }

  dismissToast(id: string) {
    this.set({ toasts: this.state.toasts.filter((t) => t.id !== id) });
  }

  private autoDismiss(id: string) {
    setTimeout(() => this.dismissToast(id), 6500);
  }

  executeAction(incidentId: string, actionId: string, by = ANALYST): Promise<void> {
    const inc = this.state.incidents.find((i) => i.id === incidentId);
    const action = inc?.actions.find((a) => a.id === actionId);
    if (!inc || !action || action.state !== "idle") return Promise.resolve();
    const key = `${incidentId}:${actionId}`;
    const steps = actionSteps(action);

    this.patchIncident(incidentId, (i) => ({ ...i, actions: i.actions.map((a) => (a.id === actionId ? { ...a, state: "running" } : a)) }));
    this.set({ runningActions: { ...this.state.runningActions, [key]: 0 } });
    if (action.icon === "revoke" || action.icon === "block" || action.icon === "isolate") this.disruptKillChain(inc, action.label);

    return new Promise((resolve) => {
      let step = 0;
      const advance = () => {
        step++;
        if (step < steps.length) {
          this.set({ runningActions: { ...this.state.runningActions, [key]: step } });
          setTimeout(advance, 550 + Math.random() * 350);
          return;
        }
        this.finishAction(incidentId, actionId, by);
        const ra = { ...this.state.runningActions };
        delete ra[key];
        this.set({ runningActions: ra });
        resolve();
      };
      setTimeout(advance, 600 + Math.random() * 300);
    });
  }

  async runPlaybook(incidentId: string) {
    const inc = this.state.incidents.find((i) => i.id === incidentId);
    if (!inc) return;
    for (const a of inc.actions) {
      if (a.state === "idle") await this.executeAction(incidentId, a.id, "SOAR Engine (playbook)");
    }
  }

  /**
   * Containment actually disrupts the attack: once a session is revoked, an IP
   * blocked or a host isolated, pending stages of the attack run that produced
   * this incident can no longer happen.
   */
  private disruptKillChain(inc: Incident, label: string) {
    const nowIso = new Date().toISOString();
    const tags = new Set(inc.events.map((e) => e.metadata.scenario).filter(Boolean));
    const audit: AuditEntry[] = [];
    const toasts: Toast[] = [];
    const runs = this.state.runs.map((r) => {
      if (!tags.has(r.tag) || !r.pending.length) return r;
      const n = r.pending.length;
      audit.push({
        id: uid("a-"),
        timestamp: nowIso,
        incidentId: inc.id,
        actor: "SOAR Engine",
        kind: "response",
        message: `Kill-chain disrupted by ${label}: ${n} pending attack stage${n > 1 ? "s" : ""} prevented (${r.pending.map((p) => p.label).join(", ")})`,
      });
      toasts.push({ id: uid("t-"), tone: "success", title: "Kill-chain disrupted", body: `${label} prevented ${n} downstream attack stage${n > 1 ? "s" : ""}.` });
      return { ...r, pending: [], cancelled: n };
    });
    if (!toasts.length) return;
    this.set({ runs, audit: [...audit, ...this.state.audit], toasts: [...this.state.toasts, ...toasts] });
    toasts.forEach((t) => this.autoDismiss(t.id));
  }

  private finishAction(incidentId: string, actionId: string, by: string) {
    const nowIso = new Date().toISOString();
    let label = "";
    let wasActive = false;
    this.patchIncident(incidentId, (i) => {
      const actions = i.actions.map((a) => {
        if (a.id !== actionId) return a;
        label = a.label;
        return { ...a, state: "done" as const, executedAt: nowIso, executedBy: by };
      });
      wasActive = i.status === "Active";
      const next = { ...i, actions, status: i.status === "Active" ? ("Contained" as const) : i.status };
      if (wasActive) next.contained_at = nowIso;
      next.risk_score = residualRisk(i.base_risk, next);
      return next;
    });

    const inc = this.state.incidents.find((i) => i.id === incidentId)!;
    const audit: AuditEntry[] = [
      { id: uid("a-"), timestamp: nowIso, incidentId, actor: by, kind: "response", message: `${label} executed → residual risk ${inc.risk_score}` },
    ];
    const toasts = [...this.state.toasts];
    toasts.push({ id: uid("t-"), tone: "success", title: `${label} ✓`, body: `${incidentId} risk lowered to ${inc.risk_score}` });
    if (wasActive) {
      audit.unshift({ id: uid("a-"), timestamp: nowIso, incidentId, actor: by, kind: "status", message: "Status changed Active → Contained" });
    }

    this.set({ audit: [...audit, ...this.state.audit], toasts });
    toasts.slice(-2).forEach((t) => this.autoDismiss(t.id));
  }

  addNote(incidentId: string, text: string) {
    const nowIso = new Date().toISOString();
    this.patchIncident(incidentId, (i) => ({ ...i, notes: [...i.notes, { id: uid("note-"), author: ANALYST, timestamp: nowIso, text }] }));
    this.set({
      audit: [{ id: uid("a-"), timestamp: nowIso, incidentId, actor: ANALYST, kind: "note", message: `Note: ${text.slice(0, 90)}` }, ...this.state.audit],
    });
  }

  resolve(incidentId: string) {
    const nowIso = new Date().toISOString();
    this.patchIncident(incidentId, (i) => ({
      ...i,
      status: "Resolved",
      resolved_at: nowIso,
      contained_at: i.contained_at ?? nowIso,
      assignee: i.assignee === "Unassigned" ? ANALYST : i.assignee,
      risk_score: Math.min(i.risk_score, 5),
    }));
    this.set({
      audit: [{ id: uid("a-"), timestamp: nowIso, incidentId, actor: ANALYST, kind: "status", message: "Incident resolved & closed" }, ...this.state.audit],
    });
  }

  assign(incidentId: string, who: string) {
    this.patchIncident(incidentId, (i) => ({ ...i, assignee: who }));
  }

  private patchIncident(id: string, fn: (i: Incident) => Incident) {
    this.set({ incidents: this.state.incidents.map((i) => (i.id === id ? fn(i) : i)) });
  }
}

function rawTs(r: RawLog): string {
  switch (r.kind) {
    case "okta":
      return r.payload.published;
    case "cloudtrail":
      return r.payload.eventTime;
    case "sysmon":
      return r.payload.UtcTime;
    case "waf":
      return r.payload.time_iso8601;
    case "pgaudit":
      return r.payload.log_time;
  }
}

function historicalAudit(inc: Incident): AuditEntry[] {
  const out: AuditEntry[] = [
    { id: uid("a-"), timestamp: inc.detected_at, incidentId: inc.id, actor: "Correlation Engine", kind: "detection", message: `Incident opened: ${inc.classification} (risk ${inc.base_risk}, ${inc.severity})` },
  ];
  for (const a of inc.actions) {
    if (a.executedAt) out.push({ id: uid("a-"), timestamp: a.executedAt, incidentId: inc.id, actor: a.executedBy ?? "SOAR", kind: "response", message: `${a.label} executed` });
  }
  if (inc.contained_at) out.push({ id: uid("a-"), timestamp: inc.contained_at, incidentId: inc.id, actor: inc.assignee, kind: "status", message: "Status changed Active → Contained" });
  for (const n of inc.notes) out.push({ id: uid("a-"), timestamp: n.timestamp, incidentId: inc.id, actor: n.author, kind: "note", message: `Note: ${n.text.slice(0, 90)}` });
  if (inc.resolved_at) out.push({ id: uid("a-"), timestamp: inc.resolved_at, incidentId: inc.id, actor: inc.assignee, kind: "status", message: "Incident resolved & closed" });
  return out;
}

export const socStore = new SocStore();
