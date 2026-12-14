// ─── Behavioural Anomaly Detection & Risk Scoring Engine ─────────────────────
//
// Each OCSF event is evaluated against stateful behavioural baselines. Every
// rule that fires emits a DetectionSignal with a weight w ∈ (0,1). Signals are
// fused with a noisy-OR so that independent weak evidence compounds:
//
//     anomaly_score = 1 − Π (1 − wᵢ)
//
// The strongest tactic-bearing signal decides the MITRE ATT&CK tactic. Events
// with anomaly_score ≥ ANOMALY_THRESHOLD *and* a tactic are "anomalous" and are
// handed to the correlator.
//
// Incident risk (transparent, judge-auditable):
//     risk = min(100, avgAnomalyScore × 40 + uniqueTactics × 15 + assetCriticality)

import { assetByHost, assetByIp, haversineKm, identity, IAM_CRITICALITY, isInternalIp } from "./assets";
import type { DetectionSignal, MitreTactic, OCSFEvent, RiskBreakdown, Severity } from "./types";

export const ANOMALY_THRESHOLD = 0.5;

const THREAT_INTEL: Record<string, string> = {
  "185.220.101.47": "TOR exit node (dan.me.uk list)",
  "45.155.205.233": "Bulletproof hosting – known Cobalt Strike C2",
  "91.219.236.18": "Residential proxy network (abuse.ch)",
  "193.142.146.35": "Mass-exploitation scanner (GreyNoise: malicious)",
};

const SCANNER_INTEL = new Set(["162.142.125.221", "167.94.138.44", "71.6.199.23", "198.235.24.130", "205.210.31.18"]);

const PRIVILEGED_API = new Set([
  "AttachUserPolicy",
  "AttachRolePolicy",
  "PutUserPolicy",
  "CreateAccessKey",
  "CreateLoginProfile",
  "UpdateAssumeRolePolicy",
]);

const BURST_WINDOW_MS = 120_000;
const FLAG_TTL_MS = 30 * 60_000;

interface LoginRecord {
  ts: number;
  ip: string;
  geo: { city: string; country: string; lat: number; lon: number };
}

export class DetectionEngine {
  private lastLogin = new Map<string, LoginRecord>();
  private failures = new Map<string, number[]>();
  private knownIps = new Map<string, Set<string>>();
  private knownCountries = new Map<string, Set<string>>();
  private flagged = new Map<string, number>();
  private sshPairs = new Set<string>();

  constructor() {
    this.reset();
  }

  reset() {
    this.lastLogin.clear();
    this.failures.clear();
    this.knownIps.clear();
    this.knownCountries.clear();
    this.flagged.clear();
    this.sshPairs.clear();
  }

  // ── public API ──────────────────────────────────────────────────────────────

  analyze(ev: OCSFEvent): OCSFEvent {
    const t = Date.parse(ev.timestamp);
    const signals: DetectionSignal[] = [];

    switch (ev.source) {
      case "IAM":
        this.iamRules(ev, t, signals);
        break;
      case "Cloud":
        this.cloudRules(ev, t, signals);
        break;
      case "Endpoint":
        this.endpointRules(ev, t, signals);
        break;
      case "WebApp":
        this.webRules(ev, signals);
        break;
      case "Database":
        this.dbRules(ev, t, signals);
        break;
    }

    this.threatIntel(ev, signals);
    this.entityPropagation(ev, t, signals);

    const score = fuse(signals);
    const tacticSignal = [...signals].filter((s) => s.tactic).sort((a, b) => b.weight - a.weight)[0];
    const anomalous = score >= ANOMALY_THRESHOLD && !!tacticSignal;

    const result: OCSFEvent = {
      ...ev,
      anomaly_score: score,
      mitre_tactic: anomalous ? tacticSignal!.tactic! : null,
      metadata: {
        ...ev.metadata,
        mitre_technique: anomalous ? tacticSignal!.technique : undefined,
        signals: signals.length ? signals : undefined,
      },
    };

    if (anomalous) this.flag(result, t);
    this.learn(result, t);
    return result;
  }

  /** Feed benign context (e.g. victim's real login) so baselines are realistic. */
  observe(ev: OCSFEvent) {
    this.learn(ev, Date.parse(ev.timestamp));
  }

  // ── rule packs ──────────────────────────────────────────────────────────────

  private iamRules(ev: OCSFEvent, t: number, out: DetectionSignal[]) {
    const geo = ev.metadata.geo;
    if (!ev.action.startsWith("Login")) return;

    if (ev.status === "failure") {
      const n = this.pushFailure(`u:${ev.actor}`, t);
      const nIp = this.pushFailure(`ip:${ev.src_ip}`, t);
      const burst = Math.max(n, nIp);
      if (burst >= 3) {
        out.push({
          id: "failed_login_burst",
          label: "Failed-login burst",
          weight: Math.min(0.75, 0.4 + 0.08 * (burst - 3)),
          detail: `${burst} failed sign-ins within ${BURST_WINDOW_MS / 60_000} min for ${ev.actor} / ${ev.src_ip}`,
          tactic: "Credential Access",
          technique: "T1110.003 Password Spraying",
        });
      } else {
        out.push({ id: "failed_login", label: "Failed login", weight: 0.12, detail: `Invalid credentials for ${ev.actor}` });
      }
    }

    if (ev.status === "success") {
      const prior = this.failures.get(`ip:${ev.src_ip}`)?.filter((x) => t - x < BURST_WINDOW_MS * 2).length ?? 0;
      if (prior >= 3) {
        out.push({
          id: "success_after_failures",
          label: "Success after brute force",
          weight: 0.5,
          detail: `Successful login immediately after ${prior} failures from the same IP`,
          tactic: "Initial Access",
          technique: "T1078 Valid Accounts",
        });
      }
      const last = this.lastLogin.get(ev.actor);
      if (last && geo && last.ip !== ev.src_ip) {
        const km = haversineKm(last.geo, geo);
        const hours = Math.max((t - last.ts) / 3_600_000, 1 / 3600);
        const speed = km / hours;
        if (km > 500 && speed > 1000) {
          out.push({
            id: "impossible_travel",
            label: "Geo-velocity anomaly",
            weight: 0.78,
            detail: `${last.geo.city} → ${geo.city}: ${Math.round(km).toLocaleString("en-US")} km in ${fmtDuration(t - last.ts)} (≈${Math.round(speed).toLocaleString("en-US")} km/h)`,
            tactic: "Initial Access",
            technique: "T1078.004 Valid Accounts: Cloud",
          });
        }
      }
    }

    if (geo && ev.status === "success") {
      const countries = this.knownCountries.get(ev.actor);
      if (countries && !countries.has(geo.country)) {
        out.push({ id: "new_country", label: "First-seen country", weight: 0.3, detail: `${ev.actor} has never authenticated from ${geo.country}` });
      }
    }
  }

  private cloudRules(ev: OCSFEvent, t: number, out: DetectionSignal[]) {
    if (PRIVILEGED_API.has(ev.action)) {
      const params = (ev.metadata.request_parameters ?? {}) as Record<string, unknown>;
      const policy = String(params.policyArn ?? "").split("/").pop() ?? "";
      const admin = /Administrator|FullAccess|\*/.test(policy);
      out.push({
        id: "privileged_iam_change",
        label: "Privileged IAM modification",
        weight: admin ? 0.68 : 0.45,
        detail: `${ev.action}${policy ? ` (${policy})` : ""} on ${ev.target}`,
        tactic: "Privilege Escalation",
        technique: "T1098.003 Account Manipulation: Additional Cloud Roles",
      });
      this.offHours(ev, t, out);
    }
    const known = this.knownIps.get(ev.actor);
    if (known && !known.has(ev.src_ip) && !isInternalIp(ev.src_ip)) {
      out.push({ id: "unfamiliar_ip", label: "Unfamiliar source IP", weight: 0.25, detail: `${ev.src_ip} never used by ${ev.actor} for API calls` });
    }
  }

  private endpointRules(ev: OCSFEvent, t: number, out: DetectionSignal[]) {
    const cmd = String(ev.metadata.command_line ?? "");
    const image = String(ev.metadata.image ?? "").toLowerCase();
    const parent = String(ev.metadata.parent_image ?? "").toLowerCase();
    const tags = (ev.metadata.tags as string[] | undefined) ?? [];

    if (/powershell/.test(image) && /(-enc\b|-encodedcommand|IEX|DownloadString)/i.test(cmd)) {
      out.push({
        id: "encoded_powershell",
        label: "Obfuscated PowerShell",
        weight: 0.62,
        detail: "Encoded command with IEX/DownloadString cradle",
        tactic: "Execution",
        technique: "T1059.001 PowerShell",
      });
    }
    if (/w3wp\.exe|httpd|nginx|java/.test(parent) && /(powershell|cmd\.exe|\/bin\/sh)/.test(image)) {
      out.push({
        id: "webshell_parent",
        label: "Web-server spawned shell",
        weight: 0.55,
        detail: `${parent.split(/[\\/]/).pop()} → ${image.split(/[\\/]/).pop()} (web-shell lineage)`,
        tactic: "Execution",
        technique: "T1505.003 Web Shell",
      });
    }
    if (ev.metadata.integrity_level === "System" && (tags.includes("token-impersonation") || ev.action.includes("Privilege"))) {
      out.push({
        id: "privilege_escalation",
        label: "Token privilege escalation",
        weight: 0.7,
        detail: `Service account → NT AUTHORITY\\SYSTEM via ${tags.filter((x) => x.startsWith("Se")).join(", ") || "token abuse"}`,
        tactic: "Privilege Escalation",
        technique: "T1134.001 Token Impersonation",
      });
    }
    if (image.endsWith("sshd")) {
      const pair = `${ev.src_ip}→${ev.target}`;
      const novel = !this.sshPairs.has(pair);
      if (novel && (!isInternalIp(ev.src_ip) || tags.includes("new-source-for-user"))) {
        out.push({
          id: "lateral_ssh",
          label: "Novel SSH pivot",
          weight: 0.6,
          detail: `First-ever SSH session ${ev.src_ip} → ${ev.target} as ${ev.actor}`,
          tactic: "Lateral Movement",
          technique: "T1021.004 Remote Services: SSH",
        });
        this.offHours(ev, t, out);
      }
    }
    const fan = Number(ev.metadata.fan_out ?? 0);
    if (fan >= 8 && ev.metadata.dest_port === 445) {
      out.push({
        id: "smb_fanout",
        label: "Internal SMB fan-out",
        weight: Math.min(0.8, 0.5 + fan / 100),
        detail: `${fan} distinct hosts probed on TCP/445 in < 60 s`,
        tactic: "Lateral Movement",
        technique: "T1021.002 SMB/Windows Admin Shares",
      });
    }
  }

  private webRules(ev: OCSFEvent, out: DetectionSignal[]) {
    const rules = (ev.metadata.waf_rule_ids as string[] | undefined) ?? [];
    const ua = String(ev.metadata.user_agent ?? "");
    const rce = rules.some((r) => r.startsWith("932"));
    const sqli = rules.some((r) => r.startsWith("942"));
    if (rce || sqli) {
      out.push({
        id: "waf_signature",
        label: rce ? "RCE signature" : "SQL-injection signature",
        weight: rce ? 0.55 : 0.38,
        detail: `${String(ev.metadata.waf_rule_msg ?? "WAF rule match")} [${rules.join(", ")}]`,
        tactic: "Initial Access",
        technique: "T1190 Exploit Public-Facing Application",
      });
      if (ev.status === "success") {
        out.push({
          id: "waf_bypass",
          label: "Exploit reached origin",
          weight: 0.45,
          detail: `Payload passed WAF (${String(ev.metadata.waf_action)}) and origin returned HTTP ${String(ev.metadata.http_status)}`,
          tactic: "Initial Access",
          technique: "T1190 Exploit Public-Facing Application",
        });
      }
    }
    if (/sqlmap|nuclei|python-requests|curl/i.test(ua)) {
      out.push({ id: "tool_ua", label: "Offensive tooling UA", weight: 0.15, detail: ua.split(" ")[0] });
    }
  }

  private dbRules(ev: OCSFEvent, t: number, out: DetectionSignal[]) {
    const bytes = Number(ev.metadata.bytes ?? 0);
    const base = identity(ev.actor)?.dbBaseline ?? { mean: 25e6, std: 15e6 };
    const z = (bytes - base.mean) / base.std;
    if (z > 3) {
      out.push({
        id: "data_volume",
        label: "Unusual data volume",
        weight: Math.min(0.85, 0.4 + Math.log10(z) / 6),
        detail: `${(bytes / 1e9).toFixed(2)} GB read vs ${(base.mean / 1e6).toFixed(0)} MB baseline (z = ${z.toFixed(0)}σ)`,
        tactic: "Exfiltration",
        technique: "T1048 Exfiltration Over Alternative Protocol",
      });
    }
    const stmt = String(ev.metadata.statement ?? "");
    if (/\bCOPY\b.*\bTO\b|pg_dump/i.test(stmt)) {
      out.push({ id: "bulk_export", label: "Bulk export command", weight: 0.35, detail: "COPY … TO STDOUT / pg_dump table extraction" });
      this.offHours(ev, t, out);
    }
  }

  private offHours(ev: OCSFEvent, t: number, out: DetectionSignal[]) {
    const id = identity(ev.actor);
    if (!id) return;
    const local = (new Date(t).getUTCHours() + id.tz + 24) % 24;
    if (local < 7 || local >= 20) {
      out.push({
        id: "off_hours_admin",
        label: "Off-hours admin action",
        weight: 0.25,
        detail: `${String(local).padStart(2, "0")}:00 local time for ${ev.actor} (UTC${id.tz >= 0 ? "+" : ""}${id.tz}); normal hours 07–20`,
      });
    }
  }

  private threatIntel(ev: OCSFEvent, out: DetectionSignal[]) {
    const ips = [ev.src_ip, ev.metadata.dest_ip as string | undefined].filter(Boolean) as string[];
    for (const ip of ips) {
      if (THREAT_INTEL[ip]) {
        out.push({ id: "threat_intel", label: "Threat-intel match", weight: 0.4, detail: `${ip}: ${THREAT_INTEL[ip]}` });
        return;
      }
      if (SCANNER_INTEL.has(ip)) {
        out.push({ id: "scanner_intel", label: "Known internet scanner", weight: 0.12, detail: `${ip}: benign/commercial scanner` });
        return;
      }
    }
  }

  /** Risk propagation: entities recently involved in anomalies raise suspicion. */
  private entityPropagation(ev: OCSFEvent, t: number, out: DetectionSignal[]) {
    // Hosts are shared by lots of benign traffic, so only identities and
    // external IPs carry suspicion forward.
    const keys = entityKeys(ev).filter((k) => !k.startsWith("host:"));
    const hit = keys.find((k) => {
      const ts = this.flagged.get(k);
      return ts !== undefined && t - ts < FLAG_TTL_MS && t - ts >= 0;
    });
    if (hit) {
      out.push({ id: "flagged_entity", label: "Linked to prior anomaly", weight: 0.3, detail: `${hit.replace(/^\w+:/, "")} was involved in an anomaly < 30 min ago` });
    }
  }

  // ── state management ───────────────────────────────────────────────────────

  private pushFailure(key: string, t: number): number {
    const arr = (this.failures.get(key) ?? []).filter((x) => t - x < BURST_WINDOW_MS);
    arr.push(t);
    this.failures.set(key, arr);
    return arr.length;
  }

  private flag(ev: OCSFEvent, t: number) {
    for (const k of entityKeys(ev)) this.flagged.set(k, t);
  }

  private learn(ev: OCSFEvent, t: number) {
    const benign = !ev.anomaly_score || ev.anomaly_score < ANOMALY_THRESHOLD;
    if (benign && String(ev.metadata.image ?? "").endsWith("sshd")) this.sshPairs.add(`${ev.src_ip}→${ev.target}`);
    if (ev.source === "IAM" && ev.action === "Login" && ev.status === "success" && ev.metadata.geo) {
      this.lastLogin.set(ev.actor, { ts: t, ip: ev.src_ip, geo: ev.metadata.geo });
    }
    if (ev.status === "success" && ev.actor !== "anonymous") {
      if (!this.knownIps.has(ev.actor)) {
        const home = identity(ev.actor);
        this.knownIps.set(ev.actor, new Set(home ? [home.homeIp] : []));
        this.knownCountries.set(ev.actor, new Set(home ? [home.home.country] : []));
      }
      // Only learn "trusted" context from non-anomalous activity.
      if (benign) {
        this.knownIps.get(ev.actor)!.add(ev.src_ip);
        if (ev.metadata.geo) this.knownCountries.get(ev.actor)!.add(ev.metadata.geo.country);
      }
    }
  }
}

// ─── helpers ──────────────────────────────────────────────────────────────────

function fuse(signals: DetectionSignal[]): number {
  const p = signals.reduce((acc, s) => acc * (1 - s.weight), 1);
  return Math.round((1 - p) * 100) / 100;
}

function fmtDuration(ms: number): string {
  const m = Math.round(ms / 60_000);
  if (m < 1) return `${Math.max(1, Math.round(ms / 1000))} s`;
  if (m < 120) return `${m} min`;
  return `${(m / 60).toFixed(1)} h`;
}

/** Stable pivot keys used by both risk propagation and the correlator. */
export function entityKeys(ev: OCSFEvent): string[] {
  const keys: string[] = [];
  const generic = new Set(["anonymous", "system", "nt authority\\system", "-", ""]);
  if (!generic.has(ev.actor.toLowerCase()) && !ev.actor.includes("\\")) keys.push(`user:${ev.actor}`);
  if (ev.src_ip) {
    const host = assetByIp(ev.src_ip);
    keys.push(host ? `host:${host.hostname}` : `ip:${ev.src_ip}`);
  }
  // A blocked request never reached the origin, so it doesn't implicate the host.
  if (ev.status !== "blocked" && assetByHost(ev.target)) keys.push(`host:${ev.target}`);
  const dest = ev.metadata.dest_ip as string | undefined;
  if (dest && !isInternalIp(dest)) keys.push(`ip:${dest}`);
  return [...new Set(keys)];
}

export function severityFromRisk(risk: number): Severity {
  if (risk >= 85) return "Critical";
  if (risk >= 65) return "High";
  if (risk >= 40) return "Medium";
  return "Low";
}

/** risk = min(100, avgAnomalyScore × 40 + uniqueTactics × 15 + assetCriticality) */
export function computeRisk(events: OCSFEvent[]): RiskBreakdown {
  const avg = events.reduce((s, e) => s + e.anomaly_score, 0) / Math.max(1, events.length);
  const tactics = new Set(events.map((e) => e.mitre_tactic).filter(Boolean) as MitreTactic[]);
  let crit = 0;
  let critAsset = "—";
  for (const e of events) {
    const candidates = [e.target, e.metadata.src_host as string | undefined];
    for (const c of candidates) {
      const a = c ? assetByHost(c) : undefined;
      if (a && a.criticality > crit) {
        crit = a.criticality;
        critAsset = a.hostname;
      }
    }
    if ((e.source === "IAM" || e.source === "Cloud") && IAM_CRITICALITY > crit) {
      crit = IAM_CRITICALITY;
      critAsset = e.source === "IAM" ? "Okta tenant" : "AWS control plane";
    }
  }
  const anomalyPoints = Math.round(avg * 40 * 10) / 10;
  const tacticPoints = tactics.size * 15;
  return {
    avgAnomaly: Math.round(avg * 100) / 100,
    anomalyPoints,
    uniqueTactics: tactics.size,
    tacticPoints,
    assetCriticality: crit,
    criticalAsset: critAsset,
    total: Math.min(100, Math.round(anomalyPoints + tacticPoints + crit)),
  };
}
