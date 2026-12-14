# SENTINEL-X — Multi-Stage Attack Detection & Threat Correlation

Hackathon MVP: an intelligent SOC platform that ingests logs from 5 systems, normalizes them to an
OCSF-lite schema, scores behavioural anomalies, stitches related events across systems into
**multi-stage incidents**, explains *why* in plain English, and runs automated SOAR containment.

Everything runs in-browser inside Next.js — no database or backend service — so it deploys to Vercel as-is.

## Run

```bash
npm install
npm run dev      # http://localhost:3000  (landing) → /dashboard (console)
npm run build    # production build (zero TS/lint errors)
```

Deploy: push to GitHub → import in Vercel (framework preset: Next.js, no env vars needed).

## Demo script (≈60 s)

0. **Landing page** (`/`): scroll and the CSS-3D laptop rises, opens and swings around four steps (Ingest → Detect →
   Correlate → Respond). At *Correlate* it fires a real Scenario A attack — watch the incident light up on the laptop
   screen — then the camera zooms into the screen. Click **Step inside the console**.
1. **Live Operations** — watch ~15 logs/sec stream in from Okta, CloudTrail, Sysmon/EDR, WAF/Nginx and pgAudit. Scanner noise gets flagged but never correlated.
2. Click **Simulate Multi-Stage Attack → Scenario A**. In ~3 s an incident pops up and grows live as more stages land.
3. Click **Investigate attack chain**: React Flow graph (swim-lane per system, edges labelled with the pivot entity), timeline, XAI narrative and trigger breakdown, risk formula.
4. Click any node to see the raw OCSF JSON and the detection signals that fired.
5. Hit **Execute** on *Revoke IAM Session* while the attack is still running. Status becomes **Contained**, risk drops, and the remaining kill-chain stages are **prevented**.
6. **Investigation History** shows the audit trail, executed actions, analyst notes and 2 pre-seeded resolved incidents.

## Visual design

"Sunrise" style modelled on the Tempo/Orbit landing page: cream canvas `#fbf6ef`, warm ink text `#1b1712`,
orange `#ff6a3d` + amber `#ffb547` accents, **Sora** headings with tight tracking, **Figtree** body, JetBrains Mono for
logs; frosted-glass floating sidebar/top bar, pill buttons, rounded-3xl cards and a hand-drawn wavy underline on title
accents. Tokens live in `app/globals.css` (`ink`, `blush`=orange, `peach`=amber, `butter`, `coral`, `lilac`, `mauve`;
scales are inverted so low numbers are dark). No blue / green hues.

| Effect | Where |
|---|---|
| Landing page: scroll-scrubbed GSAP timeline (sticky scene + ScrollTrigger + Lenis) | `components/landing/Landing.tsx` |
| "2D" laptop made of flat DOM planes in CSS 3D (hinged lid, keyboard deck, edge), live mini console on screen | `components/landing/Laptop3D.tsx`, `LaptopScreen.tsx`, `.laptop-*` in `globals.css` |
| Handwriting traced letter by letter then inked in (Caveat, SVG stroke-dash per glyph) | `components/landing/Handwritten.tsx` |
| True 3D extruded type (stacked Z layers, tilts toward the cursor) | `components/landing/Text3D.tsx` |
| Terminal boot sequence (GSAP timeline + ScrambleText), once per session | `components/fx/BootSequence.tsx` |
| Pastel code-rain canvas backdrop + CRT scanlines | `components/fx/CodeRain.tsx`, `.crt` |
| Lenis smooth scroll synced to GSAP ticker | `components/fx/motion.tsx` → `SmoothScroll` |
| Staggered card reveals, number count-ups, scramble/decode headings, glitch text | `components/fx/motion.tsx` |
| Full-screen "INTRUSION DETECTED" flash when an incident is correlated | `components/fx/IntrusionAlert.tsx` |
| Live threat-intel IOC ticker | `components/fx/IocTicker.tsx` |
| Threat radar (GSAP sweep, anomaly blips per source) | `components/dashboard/ThreatRadar.tsx` |
| Radial risk gauge | `components/investigation/RiskGauge.tsx` |
| HUD corner brackets + cursor spotlight on every card, threat-level meter | `components/ui.tsx`, `components/Topbar.tsx` |

## Architecture (`lib/`)

| File | Role |
|---|---|
| `simulator.ts` | Vendor-native raw log generators (5 sources) + 2 parameterised attack scenarios |
| `normalizer.ts` | Raw → OCSF-lite `{event_id, timestamp, source, actor, src_ip, target, action, status, anomaly_score, mitre_tactic, metadata}` |
| `detectionEngine.ts` | Stateful behavioural rules (failed-login bursts, geo-velocity, off-hours admin, data-volume z-score, web-shell lineage, SMB fan-out, threat intel, risk propagation). Signals fused with noisy-OR: `score = 1 − Π(1 − wᵢ)`. Risk: `min(100, avgAnomaly×40 + uniqueTactics×15 + assetCriticality)` |
| `correlator.ts` | Union-find entity stitching on `user` / `ip` / `host` pivots (IP→host via the asset inventory) within a 45-min window. Creates an incident when a cluster spans ≥2 sources and ≥2 MITRE tactics |
| `xai.ts` | Attack narrative + point-weighted trigger breakdown |
| `playbooks.ts` | SOAR actions derived from what the incident touched |
| `store.ts` | In-memory store + 500 ms simulation loop (`useSyncExternalStore`) |
