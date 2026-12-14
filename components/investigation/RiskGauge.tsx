"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import { CountUp } from "../fx/motion";

/** Radial pastel risk gauge; the arc and number tween whenever risk changes. */
export function RiskGauge({ value, base }: { value: number; base: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const R = 52;
  const C = 2 * Math.PI * R * 0.75; // 270° arc
  const color = value >= 85 ? "#e52e20" : value >= 65 ? "#ff6a3d" : value >= 40 ? "#f59e1b" : "#8b5cf6";

  useGSAP(
    () => {
      gsap.to(".gauge-arc", { strokeDashoffset: C * (1 - value / 100), stroke: color, duration: 1.1, ease: "power3.out" });
      gsap.to(".gauge-ghost", { strokeDashoffset: C * (1 - base / 100), duration: 1.1, ease: "power3.out" });
    },
    { scope: ref, dependencies: [value, base] },
  );

  return (
    <div className="relative h-[140px] w-[140px] shrink-0">
      <svg ref={ref} viewBox="0 0 140 140" className="h-full w-full -rotate-[225deg]">
        <circle cx="70" cy="70" r={R} fill="none" stroke="#f3ebdf" strokeWidth="10" strokeDasharray={`${C} ${2 * Math.PI * R}`} strokeLinecap="round" />
        <circle className="gauge-ghost" cx="70" cy="70" r={R} fill="none" stroke="#e9ddd0" strokeWidth="10" strokeDasharray={`${C} ${2 * Math.PI * R}`} strokeDashoffset={C} strokeLinecap="round" opacity="0.6" />
        <circle
          className="gauge-arc"
          cx="70"
          cy="70"
          r={R}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeDasharray={`${C} ${2 * Math.PI * R}`}
          strokeDashoffset={C}
          strokeLinecap="round"
          style={{ filter: `drop-shadow(0 4px 8px ${color}55)` }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="text-center">
          <p className="font-mono text-4xl font-bold leading-none tabular-nums" style={{ color, textShadow: "none" }}>
            <CountUp value={value} />
          </p>
          <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.25em] text-ink-500">risk / 100</p>
        </div>
      </div>
    </div>
  );
}
