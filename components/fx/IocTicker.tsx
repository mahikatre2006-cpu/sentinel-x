"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Bug, Fingerprint, Hash, Skull, Wifi } from "lucide-react";
import { useRef } from "react";

const ITEMS = [
  { icon: Skull, text: "IOC 185.220.101.47 · TOR exit node", tone: "text-coral-700" },
  { icon: Hash, text: "sha256:9f2c…e11a · PrintSpoofer64.exe", tone: "text-peach-700" },
  { icon: Bug, text: "CVE-2024-4577 · PHP-CGI arg injection · EPSS 0.94", tone: "text-butter-700" },
  { icon: Fingerprint, text: "T1078.004 Valid Accounts: Cloud · trending", tone: "text-lilac-700" },
  { icon: Wifi, text: "45.155.205.233 · Cobalt Strike C2 beacon", tone: "text-blush-700" },
  { icon: Hash, text: "0x4D 0x5A 0x90 0x00 · PE header in HTTP body", tone: "text-mauve-700" },
  { icon: Skull, text: "91.219.236.18 · residential proxy (abuse.ch)", tone: "text-coral-700" },
  { icon: Bug, text: "CVE-2023-34362 · MOVEit SQLi · KEV", tone: "text-peach-700" },
];

/** Infinite threat-intel marquee driven by GSAP. */
export function IocTicker() {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const track = ref.current?.querySelector<HTMLElement>(".ticker-track");
      if (!track) return;
      const w = track.scrollWidth / 2;
      gsap.to(track, { x: -w, duration: w / 45, ease: "none", repeat: -1 });
    },
    { scope: ref },
  );
  const row = [...ITEMS, ...ITEMS];
  return (
    <div ref={ref} className="relative mx-4 mt-3 overflow-hidden rounded-full border border-ink-800 bg-ink-50">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-ink-50 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-ink-50 to-transparent" />
      <div className="ticker-track flex w-max items-center gap-8 py-2 font-mono text-[11px]">
        {row.map((it, i) => (
          <span key={i} className="flex items-center gap-1.5 whitespace-nowrap">
            <it.icon className={`h-3 w-3 ${it.tone}`} />
            <span className={it.tone}>{it.text}</span>
            <span className="ml-6 text-ink-300">◆</span>
          </span>
        ))}
      </div>
    </div>
  );
}
