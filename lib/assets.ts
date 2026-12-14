// ─── Asset inventory, identity directory & geo reference data ────────────────
// Used by the simulator (to generate plausible traffic), the detection engine
// (baselines) and the correlator (entity resolution / asset criticality).

export interface Asset {
  hostname: string;
  ip: string;
  role: string;
  /** Points added to incident risk when this asset is involved. */
  criticality: number;
  tier: "Crown Jewel" | "Critical" | "High" | "Standard";
}

export const ASSETS: Asset[] = [
  { hostname: "db-prod-01", ip: "10.0.8.21", role: "PostgreSQL primary (customer PII)", criticality: 25, tier: "Crown Jewel" },
  { hostname: "db-replica-02", ip: "10.0.8.22", role: "PostgreSQL read replica", criticality: 18, tier: "Critical" },
  { hostname: "bastion-01", ip: "10.0.4.12", role: "SSH jump host", criticality: 15, tier: "Critical" },
  { hostname: "web-01", ip: "10.0.2.15", role: "IIS storefront (shop.acme.io)", criticality: 20, tier: "Critical" },
  { hostname: "web-02", ip: "10.0.2.16", role: "IIS storefront (shop.acme.io)", criticality: 20, tier: "Critical" },
  { hostname: "api-gw-01", ip: "10.0.2.30", role: "Nginx API gateway", criticality: 12, tier: "High" },
  { hostname: "fs-01", ip: "10.0.6.40", role: "Windows file server", criticality: 15, tier: "Critical" },
  { hostname: "dc-01", ip: "10.0.6.10", role: "Active Directory DC", criticality: 25, tier: "Crown Jewel" },
  { hostname: "wks-0142", ip: "10.0.12.42", role: "Finance workstation", criticality: 6, tier: "Standard" },
  { hostname: "wks-0177", ip: "10.0.12.77", role: "Engineering workstation", criticality: 6, tier: "Standard" },
  { hostname: "wks-0203", ip: "10.0.12.103", role: "Sales laptop", criticality: 5, tier: "Standard" },
  { hostname: "ci-runner-03", ip: "10.0.9.33", role: "Build runner", criticality: 10, tier: "High" },
];

export const IAM_CRITICALITY = 10; // identity provider / cloud control plane

const byHost = new Map(ASSETS.map((a) => [a.hostname, a]));
const byIp = new Map(ASSETS.map((a) => [a.ip, a]));

export function assetByHost(h: string): Asset | undefined {
  return byHost.get(h);
}
export function assetByIp(ip: string): Asset | undefined {
  return byIp.get(ip);
}
export function isInternalIp(ip: string): boolean {
  return ip.startsWith("10.") || ip.startsWith("192.168.") || ip.startsWith("172.16.");
}

export interface GeoPoint {
  city: string;
  country: string;
  lat: number;
  lon: number;
}

export const GEO: Record<string, GeoPoint> = {
  sf: { city: "San Francisco", country: "US", lat: 37.77, lon: -122.42 },
  nyc: { city: "New York", country: "US", lat: 40.71, lon: -74.0 },
  austin: { city: "Austin", country: "US", lat: 30.27, lon: -97.74 },
  london: { city: "London", country: "GB", lat: 51.51, lon: -0.13 },
  bucharest: { city: "Bucharest", country: "RO", lat: 44.43, lon: 26.1 },
  amsterdam: { city: "Amsterdam", country: "NL", lat: 52.37, lon: 4.9 },
  singapore: { city: "Singapore", country: "SG", lat: 1.35, lon: 103.82 },
};

export interface Identity {
  user: string; // canonical short name (entity-stitching key)
  email: string;
  display: string;
  dept: string;
  home: GeoPoint;
  /** UTC offset (hours) of the user's home timezone – drives off-hours checks. */
  tz: number;
  homeIp: string;
  admin: boolean;
  /** Typical daily DB read volume (bytes) – mean & std dev baseline. */
  dbBaseline: { mean: number; std: number };
}

export const IDENTITIES: Identity[] = [
  { user: "j.chen", email: "j.chen@acme.io", display: "Jordan Chen", dept: "Platform Eng", home: GEO.sf, tz: -8, homeIp: "73.162.88.14", admin: true, dbBaseline: { mean: 18e6, std: 9e6 } },
  { user: "a.patel", email: "a.patel@acme.io", display: "Aisha Patel", dept: "Data Science", home: GEO.nyc, tz: -5, homeIp: "98.116.42.7", admin: false, dbBaseline: { mean: 120e6, std: 60e6 } },
  { user: "m.garcia", email: "m.garcia@acme.io", display: "Mateo Garcia", dept: "Finance", home: GEO.austin, tz: -6, homeIp: "24.155.21.90", admin: false, dbBaseline: { mean: 6e6, std: 3e6 } },
  { user: "s.okafor", email: "s.okafor@acme.io", display: "Sade Okafor", dept: "SRE", home: GEO.london, tz: 0, homeIp: "81.2.69.160", admin: true, dbBaseline: { mean: 40e6, std: 20e6 } },
  { user: "l.nguyen", email: "l.nguyen@acme.io", display: "Linh Nguyen", dept: "Support", home: GEO.sf, tz: -8, homeIp: "67.180.12.201", admin: false, dbBaseline: { mean: 3e6, std: 2e6 } },
  { user: "r.kowalski", email: "r.kowalski@acme.io", display: "Ren Kowalski", dept: "Security", home: GEO.nyc, tz: -5, homeIp: "108.41.9.55", admin: true, dbBaseline: { mean: 9e6, std: 5e6 } },
  { user: "svc-etl", email: "svc-etl@acme.io", display: "ETL Service", dept: "Automation", home: GEO.sf, tz: -8, homeIp: "10.0.9.33", admin: false, dbBaseline: { mean: 900e6, std: 300e6 } },
];

const identityByUser = new Map(IDENTITIES.map((i) => [i.user, i]));
export function identity(user: string): Identity | undefined {
  return identityByUser.get(user);
}

/** Canonicalise identities across vendors (email / ARN / DB role → short user). */
export function canonicalUser(raw: string): string {
  let u = raw.trim();
  if (u.startsWith("arn:aws:")) u = u.split("/").pop() ?? u;
  if (u.includes("@")) u = u.split("@")[0];
  if (/^acme\\/i.test(u)) u = u.slice(5); // ACME\user → user (domain accounts)
  if (u.includes("\\")) return u; // service / system principals stay as-is
  return u.toLowerCase();
}

export function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export const SOURCE_META: Record<
  "IAM" | "Cloud" | "Endpoint" | "WebApp" | "Database",
  { label: string; product: string; color: string; text: string; ring: string; hex: string }
> = {
  IAM: { label: "IAM", product: "Okta", color: "bg-lilac-400/15", text: "text-lilac-300", ring: "ring-lilac-400/40", hex: "#8b5cf6" },
  Cloud: { label: "Cloud", product: "AWS CloudTrail", color: "bg-butter-400/15", text: "text-butter-300", ring: "ring-butter-400/40", hex: "#eab308" },
  Endpoint: { label: "Endpoint", product: "Sysmon / EDR", color: "bg-peach-400/15", text: "text-peach-300", ring: "ring-peach-400/40", hex: "#f59e1b" },
  WebApp: { label: "Web App", product: "WAF / Nginx", color: "bg-blush-400/15", text: "text-blush-300", ring: "ring-blush-400/40", hex: "#ff6a3d" },
  Database: { label: "Database", product: "Postgres Audit", color: "bg-mauve-400/15", text: "text-mauve-300", ring: "ring-mauve-400/40", hex: "#ec4899" },
};
