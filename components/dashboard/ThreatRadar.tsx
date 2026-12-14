"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Radar } from "lucide-react";
import { useRef } from "react";
import { SOURCE_META } from "@/lib/assets";
import type { LogSource } from "@/lib/types";
import { useSoc } from "@/lib/useSoc";
import { Card, CardHeader } from "../ui";

const SECTORS: LogSource[] = ["IAM", "Cloud", "Endpoint", "WebApp", "Database"];
const R = 120; // radar radius (SVG units, centre = 0,0)
const SWEEP_DEG = 70; // width of the fading trail behind the beam
const SWEEP_S = 4; // seconds per revolution
const CORE = 16; // keep blips clear of the centre marker
const TAU = Math.PI * 2;
const SECTOR_ANGLE = TAU / SECTORS.length;

/** Hash a string to a stable 0..1 value (blip angle jitter inside its sector). */
function h(s: string): number {
  let x = 0;
  for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0;
  return (x % 1000) / 1000;
}

/** Point on the radar; angle 0 = 12 o'clock, clockwise (SVG y points down). */
function polar(angle: number, r: number) {
  return { x: Math.sin(angle) * r, y: -Math.cos(angle) * r };
}

function wedge(a0: number, a1: number, r: number) {
  const p0 = polar(a0, r);
  const p1 = polar(a1, r);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M0 0 L${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A${r} ${r} 0 ${large} 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} Z`;
}

/**
 * Live threat radar: each sector is a telemetry source, each blip an anomalous
 * event (anomaly score 0.5 → rim, 1.0 → near the core). Blips flare as the beam
 * passes over them, then fade until the next revolution.
 */
export function ThreatRadar() {
  const s = useSoc();
  const ref = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const svg = ref.current!;
      const beam = svg.querySelector(".radar-sweep");
      // svgOrigin pins rotation to the radar centre (0,0) – a % transformOrigin
      // would use the wedge's own bounding box and make it orbit off-centre.
      const spin = gsap.to(beam, { rotation: 360, svgOrigin: "0 0", duration: SWEEP_S, ease: "none", repeat: -1 });
      gsap.to(svg.querySelectorAll(".radar-ring"), { opacity: 0.35, duration: 1.6, yoyo: true, repeat: -1, stagger: 0.4, ease: "sine.inOut" });

      // Light blips up as the beam crosses them.
      const tick = () => {
        const beamAngle = (spin.progress() * TAU) % TAU;
        svg.querySelectorAll<SVGGElement>("[data-angle]").forEach((g) => {
          const a = Number(g.dataset.angle);
          const behind = (beamAngle - a + TAU) % TAU; // radians since the beam passed
          const glow = Math.max(0, 1 - behind / (TAU * 0.85));
          g.style.opacity = String(0.25 + 0.75 * glow * glow);
        });
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
    { scope: ref },
  );

  const recent = s.anomalies.slice(-40);
  const blips = recent.map((e, idx) => {
    const sector = Math.max(0, SECTORS.indexOf(e.source));
    const angle = (sector + 0.12 + h(e.event_id) * 0.76) * SECTOR_ANGLE;
    // score 0.5 → near the rim, 1.0 → just outside the core
    const t = Math.min(1, Math.max(0, (e.anomaly_score - 0.5) / 0.5));
    const r = CORE + (1 - t) * (R - CORE - 8);
    const p = polar(angle, r);
    return {
      id: e.event_id,
      angle,
      ...p,
      hex: SOURCE_META[e.source].hex,
      hot: e.anomaly_score >= 0.85,
      fresh: idx >= recent.length - 3,
    };
  });

  // Fading trail made of thin slices (SVG has no conic gradient).
  const SLICES = 14;
  const trail = Array.from({ length: SLICES }, (_, i) => {
    const a1 = -(i / SLICES) * ((SWEEP_DEG * Math.PI) / 180);
    const a0 = -((i + 1) / SLICES) * ((SWEEP_DEG * Math.PI) / 180);
    return { d: wedge(a0, a1, R), o: 0.32 * (1 - i / SLICES) ** 1.6 };
  });

  return (
    <Card>
      <CardHeader icon={Radar} title="Threat Radar" subtitle="Anomalies by source · nearer the core = higher score" />
      <div className="flex items-center justify-center px-3 pt-2">
        <svg ref={ref} viewBox="-168 -158 336 316" className="h-[270px] w-full max-w-[300px]">
          <defs>
            <radialGradient id="radar-bg">
              <stop offset="0%" stopColor="#ffb547" stopOpacity="0.22" />
              <stop offset="70%" stopColor="#ffb547" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#fffcf7" stopOpacity="0" />
            </radialGradient>
            <clipPath id="radar-clip">
              <circle r={R} />
            </clipPath>
          </defs>

          {/* disc + sector fills */}
          <circle r={R} fill="url(#radar-bg)" />
          {SECTORS.map((src, i) => (
            <path key={src} d={wedge(i * SECTOR_ANGLE, (i + 1) * SECTOR_ANGLE, R)} fill={SOURCE_META[src].hex} fillOpacity={i % 2 ? 0.035 : 0.06} />
          ))}

          {/* range rings */}
          {[0.25, 0.5, 0.75].map((f) => (
            <circle key={f} className="radar-ring" r={R * f} fill="none" stroke="#ff6a3d" strokeOpacity="0.6" strokeDasharray="2 4" opacity="0.6" />
          ))}
          <circle r={R} fill="none" stroke="#d8cbbb" strokeWidth="1.2" />

          {/* sector dividers + labels */}
          {SECTORS.map((src, i) => {
            const edge = polar(i * SECTOR_ANGLE, R);
            const mid = (i + 0.5) * SECTOR_ANGLE;
            const lp = polar(mid, R + 20);
            const anchor = Math.abs(lp.x) < 12 ? "middle" : lp.x > 0 ? "start" : "end";
            return (
              <g key={src}>
                <line x1="0" y1="0" x2={edge.x} y2={edge.y} stroke="#e9ddd0" strokeWidth="1" />
                <text
                  x={lp.x}
                  y={lp.y}
                  textAnchor={anchor}
                  dominantBaseline="middle"
                  fontSize="10"
                  fontWeight="600"
                  letterSpacing="0.6"
                  fill={SOURCE_META[src].hex}
                  fontFamily="var(--font-jetbrains), monospace"
                >
                  {SOURCE_META[src].label.toUpperCase()}
                </text>
              </g>
            );
          })}

          {/* sweep beam (clipped to the disc) */}
          <g clipPath="url(#radar-clip)">
            <g className="radar-sweep">
              {trail.map((t, i) => (
                <path key={i} d={t.d} fill="#ff6a3d" fillOpacity={t.o} />
              ))}
              <line x1="0" y1="0" x2="0" y2={-R} stroke="#ff6a3d" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          </g>

          {/* blips */}
          {blips.map((b) => (
            <g key={b.id} data-angle={b.angle} transform={`translate(${b.x.toFixed(2)} ${b.y.toFixed(2)})`}>
              {(b.hot || b.fresh) && (
                <circle r="4" fill="none" stroke={b.hex} strokeWidth="1.2">
                  <animate attributeName="r" from="3" to="13" dur="1.6s" repeatCount="indefinite" />
                  <animate attributeName="opacity" from="0.9" to="0" dur="1.6s" repeatCount="indefinite" />
                </circle>
              )}
              <circle r={b.hot ? 4 : 3} fill={b.hex} stroke="#fffcf7" strokeWidth="1.2" />
            </g>
          ))}

          {/* core */}
          <circle r="9" fill="#fffcf7" stroke="#ff6a3d" strokeOpacity="0.5" />
          <circle r="4.5" fill="#ff6a3d" />
        </svg>
      </div>
      <div className="grid grid-cols-5 border-t border-ink-800/80 text-center">
        {SECTORS.map((src) => (
          <div key={src} className="py-2.5">
            <p className="font-display text-[17px] font-semibold leading-none tabular-nums" style={{ color: SOURCE_META[src].hex }}>
              {s.anomalies.filter((e) => e.source === src).length}
            </p>
            <p className="mt-1 text-[10.5px] font-medium text-ink-500">{SOURCE_META[src].label}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}
