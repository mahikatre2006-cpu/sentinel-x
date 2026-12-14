"use client";

import gsap from "gsap";
import { Skull } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSoc } from "@/lib/useSoc";

/**
 * Full-screen "INTRUSION DETECTED" flash, played once whenever the correlator
 * opens a brand-new live incident.
 */
export function IntrusionAlert() {
  const { incidents, ready } = useSoc();
  const seen = useRef<Set<string> | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState<{ id: string; title: string } | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!seen.current) {
      seen.current = new Set(incidents.map((i) => i.id));
      return;
    }
    const fresh = incidents.find((i) => !seen.current!.has(i.id) && !i.historical);
    incidents.forEach((i) => seen.current!.add(i.id));
    if (fresh) setCurrent({ id: fresh.id, title: fresh.classification });
  }, [incidents, ready]);

  useEffect(() => {
    if (!current || !root.current) return;
    const el = root.current;
    const panel = el.querySelector(".ia-panel");
    const tl = gsap.timeline({ onComplete: () => setCurrent(null) });
    tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.12 })
      .fromTo(panel, { scaleY: 0.02, scaleX: 1.4 }, { scaleY: 1, scaleX: 1, duration: 0.35, ease: "expo.out" })
      .to(panel, { x: 6, duration: 0.05, repeat: 5, yoyo: true, ease: "none" })
      .to(el, { opacity: 0, duration: 0.45, delay: 1.1 });
    return () => {
      tl.kill();
    };
  }, [current]);

  if (!current) return null;
  return (
    <div ref={root} className="pointer-events-none fixed inset-0 z-[90] grid place-items-center bg-coral-950/35 backdrop-blur-[2px]">
      <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(229,46,32,0.06)_0px,rgba(229,46,32,0.06)_2px,transparent_2px,transparent_5px)]" />
      <div className="ia-panel relative rounded-[28px] border border-coral-500/40 bg-ink-900/95 mx-4 px-5 py-6 text-center sm:px-10 sm:py-7 shadow-[0_30px_80px_-20px_rgba(229,46,32,0.55)]">
        <Skull className="mx-auto h-10 w-10 text-coral-300" />
        <p className="glitch mt-3 font-mono text-xl font-bold tracking-[0.12em] text-coral-200 sm:text-3xl sm:tracking-[0.25em]" data-text="INTRUSION DETECTED">
          INTRUSION DETECTED
        </p>
        <p className="mt-2 font-mono text-sm text-peach-200">
          {current.id} · {current.title}
        </p>
        <p className="mt-1 text-[11px] uppercase tracking-[0.3em] text-ink-400">multi-stage kill chain correlated</p>
      </div>
    </div>
  );
}
