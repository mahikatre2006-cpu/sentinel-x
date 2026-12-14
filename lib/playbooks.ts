// ─── Automated SOAR playbooks ─────────────────────────────────────────────────
// Response actions are derived from *what the incident touched* – not hard-coded
// per scenario – so any correlated incident gets a relevant playbook.

import { assetByHost } from "./assets";
import type { OCSFEvent, ResponseAction } from "./types";

export function buildPlaybook(
  events: OCSFEvent[],
  ent: { users: string[]; ips: string[]; hosts: string[] },
): ResponseAction[] {
  const actions: ResponseAction[] = [];
  const has = (src: OCSFEvent["source"]) => events.some((e) => e.source === src);
  const user = ent.users[0];

  if (has("IAM") && user) {
    actions.push({
      id: "revoke-session",
      label: "Revoke IAM Session",
      description: `Okta: clear all sessions, revoke OAuth tokens & force MFA re-enrolment for ${user}`,
      target: `${user}@acme.io`,
      icon: "revoke",
      riskReduction: 0.3,
      state: "idle",
    });
  }
  const cloudPriv = events.find((e) => e.source === "Cloud" && e.mitre_tactic === "Privilege Escalation");
  if (cloudPriv) {
    actions.push({
      id: "detach-policy",
      label: "Detach Admin Policy & Disable Keys",
      description: `AWS IAM: detach escalated policy and deactivate all access keys for ${cloudPriv.actor}`,
      target: cloudPriv.target,
      icon: "keys",
      riskReduction: 0.2,
      state: "idle",
    });
  }
  if (ent.ips.length) {
    actions.push({
      id: "block-ip",
      label: "Block IP at WAF",
      description: `Push deny rule to AWS WAF IP-set & edge firewall for ${ent.ips.join(", ")}`,
      target: ent.ips.join(", "),
      icon: "block",
      riskReduction: 0.2,
      state: "idle",
    });
  }
  const epHosts = [...new Set(events.filter((e) => e.source === "Endpoint" && assetByHost(e.target)).map((e) => e.target))];
  if (epHosts.length) {
    actions.push({
      id: "isolate-host",
      label: "Isolate Host",
      description: `EDR network containment for ${epHosts.join(", ")} (management channel preserved)`,
      target: epHosts.join(", "),
      icon: "isolate",
      riskReduction: 0.3,
      state: "idle",
    });
  }
  const db = events.find((e) => e.source === "Database");
  if (db) {
    actions.push({
      id: "kill-query",
      label: "Kill DB Query & Lock Role",
      description: `pg_terminate_backend() on active sessions and ALTER ROLE ${db.actor} NOLOGIN on ${db.target}`,
      target: `${db.target} / ${db.actor}`,
      icon: "kill",
      riskReduction: 0.25,
      state: "idle",
    });
  }
  return actions;
}

/** Simulated API steps shown while an action executes (realistic loading state). */
export function actionSteps(a: ResponseAction): string[] {
  switch (a.icon) {
    case "revoke":
      return ["Authenticating to Okta API (SSWS token)…", `DELETE /api/v1/users/${a.target}/sessions → 204`, "POST /lifecycle/reset_factors → 200"];
    case "keys":
      return ["sts:AssumeRole SOAR-Responder…", "iam:DetachUserPolicy AdministratorAccess → 200", "iam:UpdateAccessKey Status=Inactive → 200"];
    case "block":
      return ["Fetching WAF IP-set lock token…", `wafv2:UpdateIPSet +${a.target.split(",")[0]}/32 → 200`, "Edge firewall rule propagated (3/3 PoPs)"];
    case "isolate":
      return ["Contacting EDR sensor…", `POST /devices/contain host=${a.target} → 202`, "Sensor confirmed: network contained"];
    case "kill":
      return ["Connecting to Postgres as soar_admin…", "SELECT pg_terminate_backend(pid) … → 1 row", `ALTER ROLE ${a.target.split(" / ")[1] ?? "user"} NOLOGIN → OK`];
    default:
      return ["Executing…", "Done"];
  }
}
