"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ArrowRight, ChevronDown, Radio, ShieldAlert, Siren, Skull } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Scramble } from "./fx/motion";
import { fmtClock } from "@/lib/format";
import { SCENARIO_MENU } from "@/lib/simulator";
import { useSoc, socStore } from "@/lib/useSoc";
import { cn } from "./ui";

const TITLES: Record<string, { lead: string; accent: string; sub: string }> = {
  "/dashboard": { lead: "Live operations", accent: "dashboard", sub: "Real-time multi-source telemetry, detection & correlation" },
  "/investigation": { lead: "Attack chain", accent: "investigation", sub: "Reconstructed kill chain · explainable analysis · automated response" },
  "/history": { lead: "Investigation", accent: "history", sub: "Audit trail of incidents, containment actions & analyst notes" },
};

export function Topbar() {
  const s = useSoc();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const meta = TITLES[path] ?? TITLES["/dashboard"];
  const activeCount = s.incidents.filter((i) => i.status === "Active").length;
  const criticalCount = s.incidents.filter((i) => i.status === "Active" && i.severity === "Critical").length;

  useGSAP(
    () => {
      if (!open || !menuRef.current) return;
      gsap.fromTo(menuRef.current, { opacity: 0, y: -8, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.28, ease: "back.out(1.6)" });
      gsap.fromTo(menuRef.current.querySelectorAll(".menu-item"), { opacity: 0, x: 14 }, { opacity: 1, x: 0, duration: 0.3, stagger: 0.07, delay: 0.05, ease: "power2.out" });
    },
    { dependencies: [open] },
  );

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return (
    <header className="glass sticky top-3 z-30 mx-4 mt-3 flex items-center gap-3 rounded-full py-2 pl-6 pr-2">
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[22px] font-semibold leading-tight text-ink-50">
          <Scramble text={meta.lead} /> <span className="squiggle">{meta.accent}</span>
        </h1>
        <p className="truncate text-[12.5px] text-ink-400">
          <span className="font-mono text-blush-500">$</span> {meta.sub}
        </p>
      </div>

      <ThreatLevel active={activeCount} critical={criticalCount} />

      {s.runs.map((r) => (
        <div key={r.tag} className="hidden min-w-52 items-center gap-2 rounded-full border border-coral-500/30 bg-coral-500/10 px-4 py-1.5 lg:flex">
          <Skull className="h-4 w-4 animate-pulse text-coral-400" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-medium text-coral-200">{r.name}</p>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-coral-950">
              <div className="h-full bg-coral-500 transition-all duration-500" style={{ width: `${(r.emitted / r.total) * 100}%` }} />
            </div>
          </div>
          <span className="font-mono text-[10px] text-coral-300">
            {r.emitted}/{r.total}
          </span>
        </div>
      ))}

      <div className="hidden items-center gap-3 rounded-full border border-ink-800 bg-ink-900/70 px-4 py-2 md:flex">
        <span className="flex items-center gap-1.5 text-[12px] font-semibold text-blush-500">
          <Radio className="h-3.5 w-3.5 animate-pulse" /> LIVE
        </span>
        <span className="h-4 w-px bg-ink-700" />
        <span className="font-mono text-xs tabular-nums text-ink-300">{s.ready ? fmtClock(s.now) : "--:--:--"}</span>
      </div>

      <div className="relative" ref={ref}>
        <button
          onClick={() => setOpen((o) => !o)}
          disabled={!s.ready}
          className="group relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-ink-50 py-3 pl-4 pr-5 text-[15px] font-semibold text-ink-950 shadow-[0_14px_30px_-14px_rgba(27,23,18,0.8)] transition hover:-translate-y-0.5 hover:bg-ink-100 active:scale-95 disabled:opacity-50"
        >
          <span className="grid h-6 w-6 place-items-center rounded-full bg-blush-500">
            <Siren className="h-3.5 w-3.5 text-white" />
          </span>
          Simulate Multi-Stage Attack
          <ChevronDown className={cn("h-4 w-4 transition", open && "rotate-180")} />
        </button>
        {open && (
          <div ref={menuRef} className="glass absolute right-0 mt-3 w-[27rem] origin-top-right overflow-hidden rounded-3xl bg-ink-900!">
            <p className="border-b border-ink-800 px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-blush-500">
              Red-team scenarios · streamed over ~5 s with background noise
            </p>
            {SCENARIO_MENU.map((sc) => (
              <button
                key={sc.id}
                onClick={() => {
                  socStore.launchScenario(sc.id);
                  setOpen(false);
                }}
                className="menu-item group block w-full border-b border-ink-800/70 px-5 py-4 text-left transition last:border-0 hover:bg-blush-500/[0.06]"
              >
                <div className="flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-blush-500 font-display text-sm font-bold text-white shadow-[0_8px_18px_-8px_#ff6a3d] transition group-hover:rotate-6">
                    {sc.id}
                  </span>
                  <span className="font-display text-[15px] font-semibold tracking-tight text-ink-50">{sc.name}</span>
                </div>
                <p className="mt-1 pl-10 text-[13px] text-ink-400">{sc.description}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1 pl-10">
                  {sc.chain.map((c, i) => (
                    <span key={c} className="flex items-center gap-1">
                      <span className="rounded-full border border-ink-800 bg-ink-950 px-2 py-0.5 font-mono text-[10px] text-ink-300">{c}</span>
                      {i < sc.chain.length - 1 && <ArrowRight className="h-3 w-3 text-ink-600" />}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}

const LEVELS = [
  { name: "NOMINAL", color: "#8b5cf6", bars: 1 },
  { name: "GUARDED", color: "#eab308", bars: 2 },
  { name: "ELEVATED", color: "#ff6a3d", bars: 3 },
  { name: "SEVERE", color: "#e52e20", bars: 4 },
];

function ThreatLevel({ active, critical }: { active: number; critical: number }) {
  const lvl = LEVELS[critical > 1 ? 3 : critical === 1 ? 2 : active > 0 ? 1 : 0];
  return (
    <div className="hidden items-center gap-2.5 rounded-full border border-ink-800 bg-ink-900/70 px-4 py-1.5 xl:flex">
      <ShieldAlert className="h-4 w-4" style={{ color: lvl.color }} />
      <div className="leading-none">
        <p className="font-mono text-[9px] uppercase tracking-[0.25em] text-ink-500">threat level</p>
        <p className="mt-0.5 font-mono text-[11px] font-bold tracking-widest" style={{ color: lvl.color, textShadow: "none" }}>
          {lvl.name}
        </p>
      </div>
      <div className="flex items-end gap-0.5">
        {[1, 2, 3, 4].map((b) => (
          <span
            key={b}
            className="w-1.5 rounded-sm transition-all duration-500"
            style={{ height: 5 + b * 3, background: b <= lvl.bars ? lvl.color : "#e9ddd0", boxShadow: "none" }}
          />
        ))}
      </div>
    </div>
  );
}
