// ─── OCSF-lite normalizer ─────────────────────────────────────────────────────
// Maps every vendor-native log into one schema:
// { event_id, timestamp, source, actor, src_ip, target, action, status,
//   anomaly_score, mitre_tactic, metadata }
// anomaly_score / mitre_tactic are filled in afterwards by the detection engine.

import { assetByIp, canonicalUser } from "./assets";
import type { OCSFEvent, RawLog } from "./types";

const SYSMON_EVENT_NAMES: Record<number, string> = {
  1: "ProcessCreate",
  3: "NetworkConnect",
  11: "FileCreate",
  4672: "SpecialPrivilegesAssigned",
};

export function normalize(raw: RawLog): OCSFEvent {
  switch (raw.kind) {
    case "okta": {
      const p = raw.payload;
      const g = p.client.geographicalContext;
      return {
        event_id: `okta-${p.uuid}`,
        timestamp: p.published,
        source: "IAM",
        actor: canonicalUser(p.actor.alternateId),
        src_ip: p.client.ipAddress,
        target: p.target,
        action: p.eventType === "user.session.start" ? "Login" : p.eventType === "user.authentication.sso" ? `SSO → ${p.target}` : "MFA Verify",
        status: p.outcome.result === "SUCCESS" ? "success" : "failure",
        anomaly_score: 0,
        mitre_tactic: null,
        metadata: {
          vendor: "Okta",
          product: "Okta System Log",
          raw_event_type: p.eventType,
          display_message: p.displayMessage,
          user_agent: p.client.userAgent,
          outcome_reason: p.outcome.reason,
          geo: { city: g.city, country: g.country, lat: g.geolocation.lat, lon: g.geolocation.lon },
          scenario: p.scenario,
        },
      };
    }
    case "cloudtrail": {
      const p = raw.payload;
      const target =
        (p.requestParameters.userName as string | undefined) ??
        (p.requestParameters.bucketName as string | undefined) ??
        (p.requestParameters.roleArn as string | undefined)?.split("/").pop() ??
        p.eventSource.replace(".amazonaws.com", "");
      return {
        event_id: `ct-${p.eventID}`,
        timestamp: p.eventTime,
        source: "Cloud",
        actor: canonicalUser(p.userIdentity.arn),
        src_ip: p.sourceIPAddress,
        target: p.eventSource.startsWith("iam") && p.requestParameters.userName ? `iam:user/${target}` : target,
        action: p.eventName,
        status: p.errorCode ? "failure" : "success",
        anomaly_score: 0,
        mitre_tactic: null,
        metadata: {
          vendor: "AWS",
          product: "CloudTrail",
          raw_event_type: `${p.eventSource}:${p.eventName}`,
          aws_region: p.awsRegion,
          identity_type: p.userIdentity.type,
          arn: p.userIdentity.arn,
          request_parameters: p.requestParameters,
          scenario: p.scenario,
        },
      };
    }
    case "sysmon": {
      const p = raw.payload;
      const image = p.Image.split(/[\\/]/).pop() ?? p.Image;
      const evName = SYSMON_EVENT_NAMES[p.EventID] ?? `Event ${p.EventID}`;
      let action = `${evName}: ${image}`;
      if (image === "sshd") action = `SSH Session → ${p.Computer}`;
      else if (p.FanOut) action = `SMB Scan (${p.FanOut} hosts :${p.DestinationPort})`;
      else if (p.EventID === 4672) action = `Privilege Escalation → ${p.IntegrityLevel}`;
      return {
        event_id: `sysmon-${p.RecordID}`,
        timestamp: p.UtcTime,
        source: "Endpoint",
        actor: canonicalUser(p.User),
        src_ip: p.SourceIp,
        target: p.Computer,
        action,
        status: "success",
        anomaly_score: 0,
        mitre_tactic: null,
        metadata: {
          vendor: "Microsoft / EDR",
          product: image === "sshd" ? "auditd + EDR (Linux)" : "Sysmon",
          raw_event_type: `EventID ${p.EventID} (${evName})`,
          image: p.Image,
          command_line: p.CommandLine,
          parent_image: p.ParentImage,
          dest_ip: p.DestinationIp,
          dest_port: p.DestinationPort,
          integrity_level: p.IntegrityLevel,
          tags: p.Tags,
          fan_out: p.FanOut,
          src_host: assetByIp(p.SourceIp)?.hostname,
          scenario: p.scenario,
        },
      };
    }
    case "waf": {
      const p = raw.payload;
      const [method, path] = p.request.split(" ");
      return {
        event_id: `waf-${p.request_id}`,
        timestamp: p.time_iso8601,
        source: "WebApp",
        actor: "anonymous",
        src_ip: p.remote_addr,
        target: p.upstream_host,
        action: `${method} ${decodeURIComponent(path ?? "").slice(0, 64)}`,
        status: p.waf_action === "BLOCK" ? "blocked" : p.status < 400 ? "success" : "failure",
        anomaly_score: 0,
        mitre_tactic: null,
        metadata: {
          vendor: "AWS WAF / Nginx",
          product: "WAF access log",
          raw_event_type: `waf:${p.waf_action}`,
          http_status: p.status,
          vhost: p.host,
          request: p.request,
          user_agent: p.http_user_agent,
          waf_action: p.waf_action,
          waf_rule_ids: p.waf_rule_ids,
          waf_rule_msg: p.waf_rule_msg,
          scenario: p.scenario,
        },
      };
    }
    case "pgaudit": {
      const p = raw.payload;
      return {
        event_id: `pg-${p.session_id}`,
        timestamp: p.log_time,
        source: "Database",
        actor: canonicalUser(p.user_name),
        src_ip: p.remote_host,
        target: p.server_host,
        action: p.command_tag === "COPY" ? `COPY TO STDOUT (${formatBytes(p.bytes_out)})` : `${p.command_tag} ${p.database_name}`,
        status: p.error_severity === "ERROR" ? "failure" : "success",
        anomaly_score: 0,
        mitre_tactic: null,
        metadata: {
          vendor: "PostgreSQL",
          product: "pgAudit",
          raw_event_type: `AUDIT: SESSION,${p.command_tag}`,
          database: p.database_name,
          statement: p.statement,
          rows: p.rows,
          bytes: p.bytes_out,
          src_host: assetByIp(p.remote_host)?.hostname,
          scenario: p.scenario,
        },
      };
    }
  }
}

export function formatBytes(b: number): string {
  if (b >= 1e9) return `${(b / 1e9).toFixed(1)} GB`;
  if (b >= 1e6) return `${(b / 1e6).toFixed(1)} MB`;
  if (b >= 1e3) return `${(b / 1e3).toFixed(1)} KB`;
  return `${b} B`;
}
