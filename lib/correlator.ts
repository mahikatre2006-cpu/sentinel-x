// ─── Cross-system entity-stitching correlator ─────────────────────────────────
//
// 1. Every anomalous event yields pivot entities (user, ip, host) – see
//    entityKeys() – with IP→hostname resolution via the asset inventory so
//    that e.g. a Postgres session from 10.0.4.12 stitches to "bastion-01".
// 2. Events sharing a pivot within CORRELATION_WINDOW are unioned
//    (union-find) into one connected component (attack graph).
// 3. A component becomes a Multi-Stage Incident when it spans
//    ≥ MIN_SOURCES log sources AND ≥ MIN_TACTICS distinct MITRE tactics.

import { assetByHost, isInternalIp } from "./assets";
import { computeRisk, entityKeys, severityFromRisk } from "./detectionEngine";
import { buildPlaybook } from "./playbooks";
import type { Incident, LogSource, MitreTactic, OCSFEvent } from "./types";
import { buildNarrative, buildTriggers, classify } from "./xai";

export const CORRELATION_WINDOW_MS = 45 * 60_000;
export const MIN_SOURCES = 2;
export const MIN_TACTICS = 2;


class UnionFind {
  parent: number[];
  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i);
  }
  find(x: number): number {
    while (this.parent[x] !== x) {
      this.parent[x] = this.parent[this.parent[x]];
      x = this.parent[x];
    }
    return x;
  }
  union(a: number, b: number) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent[Math.max(ra, rb)] = Math.min(ra, rb);
  }
}

/** Returns qualifying multi-stage clusters (each sorted chronologically). */
export function correlate(anomalies: OCSFEvent[]): OCSFEvent[][] {
  const evs = anomalies
    .filter((e) => e.mitre_tactic)
    .slice()
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  const uf = new UnionFind(evs.length);
  const lastSeen = new Map<string, { idx: number; t: number }>();

  evs.forEach((ev, i) => {
    const t = Date.parse(ev.timestamp);
    for (const key of entityKeys(ev)) {
      const prev = lastSeen.get(key);
      if (prev && t - prev.t <= CORRELATION_WINDOW_MS) uf.union(prev.idx, i);
      lastSeen.set(key, { idx: i, t });
    }
  });

  const groups = new Map<number, OCSFEvent[]>();
  evs.forEach((ev, i) => {
    const r = uf.find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r)!.push(ev);
  });

  return [...groups.values()].filter((g) => {
    const sources = new Set(g.map((e) => e.source));
    const tactics = new Set(g.map((e) => e.mitre_tactic));
    return sources.size >= MIN_SOURCES && tactics.size >= MIN_TACTICS;
  });
}

export function residualRisk(base: number, inc: Pick<Incident, "actions">): number {
  const factor = inc.actions.filter((a) => a.state === "done").reduce((f, a) => f * (1 - a.riskReduction), 1);
  return Math.max(3, Math.round(base * factor));
}

/** Build (or refresh) the full incident object from its correlated events. */
export function buildIncident(id: string, events: OCSFEvent[], nowIso: string, prev?: Incident): Incident {
  const sorted = [...events].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  const risk = computeRisk(sorted);
  const sources = uniq(sorted.map((e) => e.source)) as LogSource[];
  // Tactics in the order the adversary crossed them (kill-chain progression).
  const tactics = uniq(sorted.map((e) => e.mitre_tactic).filter((t): t is MitreTactic => !!t));

  const users = uniq(
    sorted.map((e) => e.actor).filter((a) => a !== "anonymous" && !a.includes("\\")),
  );
  const ips = uniq(
    sorted.flatMap((e) => [e.src_ip, e.metadata.dest_ip as string | undefined]).filter(
      (ip): ip is string => !!ip && !isInternalIp(ip),
    ),
  );
  const hosts = uniq(
    sorted
      .flatMap((e) => [e.target, e.metadata.src_host as string | undefined])
      .filter((h): h is string => !!h && !!assetByHost(h)),
  );

  const classification = classify(sources, tactics);
  const focal = hosts.find((h) => h.startsWith("db")) ?? hosts[0] ?? users[0] ?? ips[0] ?? "unknown";
  const victim = users[0] ?? ips[0] ?? "unknown";

  const actions = buildPlaybook(sorted, { users, ips, hosts }).map((a) => {
    const old = prev?.actions.find((p) => p.id === a.id);
    return old ? { ...a, state: old.state, executedAt: old.executedAt, executedBy: old.executedBy } : a;
  });

  const base: Incident = {
    id,
    title: `${classification} · ${victim === focal ? focal : `${victim} → ${focal}`}`,
    classification,
    status: prev?.status ?? "Active",
    severity: severityFromRisk(risk.total),
    risk_score: risk.total,
    base_risk: risk.total,
    risk,
    events: sorted,
    sources,
    tactics,
    entities: { users, ips, hosts },
    first_seen: sorted[0]?.timestamp ?? nowIso,
    last_seen: sorted[sorted.length - 1]?.timestamp ?? nowIso,
    detected_at: prev?.detected_at ?? nowIso,
    contained_at: prev?.contained_at,
    resolved_at: prev?.resolved_at,
    narrative: "",
    triggers: [],
    actions,
    notes: prev?.notes ?? [],
    assignee: prev?.assignee ?? "Unassigned",
    historical: prev?.historical,
  };
  base.narrative = buildNarrative(base);
  base.triggers = buildTriggers(base);
  base.risk_score = residualRisk(risk.total, base);
  return base;
}

function uniq<T>(arr: T[]): T[] {
  return [...new Set(arr)];
}

export { groupStages, TACTIC_ORDER } from "./stages";
export type { AttackStage } from "./stages";
