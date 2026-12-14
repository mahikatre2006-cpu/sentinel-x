// ─── Core domain types for the SENTINEL-X correlation platform ───────────────

export type LogSource = "IAM" | "Cloud" | "Endpoint" | "WebApp" | "Database";

export type MitreTactic =
  | "Initial Access"
  | "Credential Access"
  | "Execution"
  | "Privilege Escalation"
  | "Discovery"
  | "Lateral Movement"
  | "Exfiltration";

export type Severity = "Critical" | "High" | "Medium" | "Low";

export type IncidentStatus = "Active" | "Contained" | "Resolved";

/** A behavioural signal fired by the detection engine. */
export interface DetectionSignal {
  id: string;
  label: string;
  /** Contribution weight 0..1 (combined with noisy-OR). */
  weight: number;
  detail: string;
  tactic?: MitreTactic;
  technique?: string;
}

/** OCSF-lite normalized event – every vendor log is mapped into this shape. */
export interface OCSFEvent {
  event_id: string;
  timestamp: string; // ISO-8601
  source: LogSource;
  actor: string;
  src_ip: string;
  target: string;
  action: string;
  status: "success" | "failure" | "blocked" | "unknown";
  anomaly_score: number; // 0.00 – 1.00
  mitre_tactic: MitreTactic | null;
  metadata: {
    vendor: string;
    product: string;
    raw_event_type: string;
    mitre_technique?: string;
    signals?: DetectionSignal[];
    geo?: { city: string; country: string; lat: number; lon: number };
    bytes?: number;
    scenario?: string;
    [key: string]: unknown;
  };
}

/** Raw vendor-format logs (pre-normalization). */
export type RawLog =
  | { kind: "okta"; payload: OktaRaw }
  | { kind: "cloudtrail"; payload: CloudTrailRaw }
  | { kind: "sysmon"; payload: SysmonRaw }
  | { kind: "waf"; payload: WafRaw }
  | { kind: "pgaudit"; payload: PgAuditRaw };

export interface OktaRaw {
  uuid: string;
  published: string;
  eventType: string;
  displayMessage: string;
  actor: { alternateId: string; displayName: string };
  client: {
    ipAddress: string;
    userAgent: string;
    geographicalContext: { city: string; country: string; geolocation: { lat: number; lon: number } };
  };
  outcome: { result: "SUCCESS" | "FAILURE"; reason?: string };
  target: string;
  scenario?: string;
}

export interface CloudTrailRaw {
  eventID: string;
  eventTime: string;
  eventSource: string;
  eventName: string;
  awsRegion: string;
  sourceIPAddress: string;
  userIdentity: { type: string; arn: string; userName: string };
  requestParameters: Record<string, unknown>;
  errorCode?: string;
  scenario?: string;
}

export interface SysmonRaw {
  RecordID: string;
  UtcTime: string;
  EventID: number;
  Computer: string;
  User: string;
  Image: string;
  CommandLine?: string;
  ParentImage?: string;
  SourceIp: string;
  DestinationIp?: string;
  DestinationPort?: number;
  DestinationHostname?: string;
  IntegrityLevel?: string;
  Tags?: string[];
  FanOut?: number;
  scenario?: string;
}

export interface WafRaw {
  request_id: string;
  time_iso8601: string;
  remote_addr: string;
  host: string;
  upstream_host: string;
  request: string;
  status: number;
  http_user_agent: string;
  waf_action: "ALLOW" | "BLOCK" | "COUNT";
  waf_rule_ids: string[];
  waf_rule_msg?: string;
  scenario?: string;
}

export interface PgAuditRaw {
  session_id: string;
  log_time: string;
  user_name: string;
  database_name: string;
  remote_host: string;
  server_host: string;
  command_tag: string;
  statement: string;
  rows: number;
  bytes_out: number;
  error_severity: "LOG" | "ERROR";
  scenario?: string;
}

export interface ResponseAction {
  id: string;
  label: string;
  description: string;
  target: string;
  icon: "revoke" | "block" | "isolate" | "kill" | "keys" | "quarantine";
  /** Fraction by which this action reduces residual risk. */
  riskReduction: number;
  executedAt?: string;
  executedBy?: string;
  state: "idle" | "running" | "done";
}

export interface AnalystNote {
  id: string;
  author: string;
  timestamp: string;
  text: string;
}

export interface TriggerFactor {
  label: string;
  detail: string;
  kind: "behavior" | "stages" | "asset" | "entity" | "volume";
  points?: number;
}

export interface RiskBreakdown {
  avgAnomaly: number;
  anomalyPoints: number;
  uniqueTactics: number;
  tacticPoints: number;
  assetCriticality: number;
  criticalAsset: string;
  total: number;
}

export interface Incident {
  id: string;
  title: string;
  classification: string;
  status: IncidentStatus;
  severity: Severity;
  risk_score: number; // current (residual) risk
  base_risk: number; // risk at detection, before containment
  risk: RiskBreakdown;
  events: OCSFEvent[];
  sources: LogSource[];
  tactics: MitreTactic[];
  entities: { users: string[]; ips: string[]; hosts: string[] };
  first_seen: string;
  last_seen: string;
  detected_at: string;
  contained_at?: string;
  resolved_at?: string;
  narrative: string;
  triggers: TriggerFactor[];
  actions: ResponseAction[];
  notes: AnalystNote[];
  assignee: string;
  historical?: boolean;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  incidentId: string;
  actor: string;
  kind: "detection" | "response" | "status" | "note";
  message: string;
}

export interface Toast {
  id: string;
  tone: "danger" | "success" | "info";
  title: string;
  body?: string;
  incidentId?: string;
}
