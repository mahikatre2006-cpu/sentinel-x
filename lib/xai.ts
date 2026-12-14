// ─── Explainable AI layer ─────────────────────────────────────────────────────
// Turns the raw signals that fired into (a) a plain-English attack narrative
// and (b) an explicit, point-weighted trigger breakdown that mirrors the risk
// formula – no black box.

import { assetByHost, SOURCE_META } from "./assets";
import { formatBytes } from "./normalizer";
import { groupStages, type AttackStage } from "./stages";
import type { DetectionSignal, Incident, LogSource, MitreTactic, TriggerFactor } from "./types";

export function classify(sources: LogSource[], tactics: MitreTactic[]): string {
  const s = new Set(sources);
  const t = new Set(tactics);
  if (t.has("Exfiltration") && (s.has("IAM") || s.has("Cloud"))) return "Cloud Credential Theft & Data Exfiltration";
  if (t.has("Exfiltration")) return "Data Exfiltration Campaign";
  if (s.has("WebApp") && t.has("Execution") && t.has("Lateral Movement")) return "Web RCE & Ransomware Staging";
  if (s.has("WebApp") && t.has("Execution")) return "Web Application Compromise";
  if (s.has("IAM") && t.has("Privilege Escalation")) return "Account Takeover & Privilege Escalation";
  return "Multi-Stage Intrusion";
}

const sig = (stage: AttackStage, id: string): DetectionSignal | undefined => {
  for (const e of [...stage.events].reverse()) {
    const s = e.metadata.signals?.find((x) => x.id === id);
    if (s) return s;
  }
  return undefined;
};

function stageSentence(st: AttackStage): string {
  const e = st.last;
  const geo = e.metadata.geo;
  const where = geo ? ` (${geo.city}, ${geo.country})` : "";

  if (sig(st, "failed_login_burst")) {
    return `The attack began with a burst of failed Okta sign-ins against **${e.actor}** from **${e.src_ip}**${where} — a password-spraying pattern.`;
  }
  const travel = sig(st, "impossible_travel");
  if (travel) {
    return `The account then authenticated successfully from **${geo?.city ?? e.src_ip}**: ${travel.detail}. No human can travel that fast — the credentials were almost certainly stolen.`;
  }
  if (sig(st, "privileged_iam_change")) {
    const params = (e.metadata.request_parameters ?? {}) as Record<string, unknown>;
    const policy = String(params.policyArn ?? "").split("/").pop();
    return `Using the hijacked identity, the adversary called **${e.action}** from ${e.src_ip}, granting **${policy || "elevated permissions"}** — full control of the AWS account.`;
  }
  if (sig(st, "lateral_ssh")) {
    return `They pivoted over **SSH from ${e.src_ip} into ${e.target}** as ${e.actor} — a path never before observed for this user.`;
  }
  if (sig(st, "data_volume")) {
    const z = sig(st, "data_volume")!;
    const via = (e.metadata.src_host as string | undefined) ?? e.src_ip;
    return `Finally, from ${via}, **${formatBytes(Number(e.metadata.bytes ?? 0))}** was streamed out of **${e.target}** via \`COPY … TO STDOUT\` — ${z.detail}.`;
  }
  if (sig(st, "waf_bypass")) {
    return `A follow-up remote-code-execution payload slipped past the WAF (rule in COUNT mode) and reached **${e.target}** with HTTP 200.`;
  }
  if (sig(st, "waf_signature")) {
    return `**${e.src_ip}** probed ${String(e.metadata.vhost ?? "the storefront")} with ${sig(st, "waf_signature")!.id === "waf_signature" && sig(st, "waf_signature")!.label.startsWith("RCE") ? "remote-code-execution" : "SQL-injection"} payloads — blocked by the WAF, but the attacker kept iterating.`;
  }
  if (sig(st, "encoded_powershell") || sig(st, "webshell_parent")) {
    const dest = e.metadata.dest_ip ? ` calling back to ${String(e.metadata.dest_ip)}` : "";
    return `On **${e.target}**, the IIS worker process spawned an **encoded PowerShell download cradle**${dest} — a web shell executing attacker commands.`;
  }
  if (sig(st, "privilege_escalation")) {
    const img = String(e.metadata.image ?? "").split(/[\\/]/).pop();
    return `The attacker escalated from the app-pool identity to **NT AUTHORITY\\SYSTEM** using ${img} (token impersonation).`;
  }
  if (sig(st, "smb_fanout")) {
    return `Running as SYSTEM, ${e.target} swept **${String(e.metadata.fan_out)} internal hosts on TCP/445** enumerating file shares — classic pre-ransomware staging.`;
  }
  return `${SOURCE_META[e.source].product} recorded “${e.action}” by ${e.actor} on ${e.target} (${e.mitre_tactic}, score ${e.anomaly_score.toFixed(2)}).`;
}

export function buildNarrative(inc: Incident): string {
  const stages = groupStages(inc.events);
  const body = stages.map(stageSentence).join(" ");
  const systems = inc.sources.map((s) => SOURCE_META[s].label).join(", ");
  return `${body} SENTINEL-X stitched **${inc.events.length} anomalous events** across **${inc.sources.length} systems** (${systems}) spanning **${inc.tactics.length} MITRE ATT&CK tactics** into a single incident.`;
}

export function buildTriggers(inc: Incident): TriggerFactor[] {
  const best = new Map<string, DetectionSignal>();
  for (const e of inc.events) {
    for (const s of e.metadata.signals ?? []) {
      if (s.id === "flagged_entity" || s.id === "failed_login") continue;
      const cur = best.get(s.id);
      if (!cur || s.weight > cur.weight) best.set(s.id, s);
    }
  }
  const behavior: TriggerFactor[] = [...best.values()]
    .sort((a, b) => b.weight - a.weight)
    .map((s) => ({ label: s.label, detail: s.detail, kind: s.id === "data_volume" ? "volume" : "behavior" }));

  const asset = assetByHost(inc.risk.criticalAsset);
  const pivots = [...inc.entities.users, ...inc.entities.ips].slice(0, 3);
  return [
    {
      label: `${inc.tactics.length} MITRE stages crossed`,
      detail: inc.tactics.join(" → "),
      kind: "stages",
      points: inc.risk.tacticPoints,
    },
    {
      label: `${asset && asset.criticality >= 20 ? "Critical asset" : "Asset"}: ${inc.risk.criticalAsset}`,
      detail: asset ? `${asset.tier} · ${asset.role}` : "Identity / cloud control plane",
      kind: "asset",
      points: inc.risk.assetCriticality,
    },
    {
      label: "Cross-system entity pivot",
      detail: `${pivots.join(", ")} stitched across ${inc.sources.map((s) => SOURCE_META[s].label).join(" → ")}`,
      kind: "entity",
    },
    {
      label: `Mean anomaly score ${inc.risk.avgAnomaly.toFixed(2)}`,
      detail: `${inc.events.length} events above the 0.50 anomaly threshold`,
      kind: "behavior",
      points: inc.risk.anomalyPoints,
    },
    ...behavior,
  ];
}
