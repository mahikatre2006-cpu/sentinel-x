import type { MitreTactic, OCSFEvent } from "./types";

export const TACTIC_ORDER: MitreTactic[] = [
  "Initial Access",
  "Credential Access",
  "Execution",
  "Privilege Escalation",
  "Discovery",
  "Lateral Movement",
  "Exfiltration",
];

// ─── Stage grouping (used by the attack graph, timeline & narrative) ─────────

export interface AttackStage {
  key: string;
  events: OCSFEvent[];
  first: OCSFEvent;
  last: OCSFEvent;
  count: number;
  maxScore: number;
}

/** Collapse consecutive repeats (e.g. 4 failed logins) into one stage. */
export function groupStages(events: OCSFEvent[]): AttackStage[] {
  const stages: AttackStage[] = [];
  for (const ev of events) {
    const key = `${ev.source}|${ev.action}|${ev.actor}|${ev.src_ip}|${ev.mitre_tactic}`;
    const cur = stages[stages.length - 1];
    if (cur && cur.key === key) {
      cur.events.push(ev);
      cur.last = ev;
      cur.count++;
      cur.maxScore = Math.max(cur.maxScore, ev.anomaly_score);
    } else {
      stages.push({ key, events: [ev], first: ev, last: ev, count: 1, maxScore: ev.anomaly_score });
    }
  }
  return stages;
}
