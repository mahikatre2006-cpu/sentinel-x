"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { ShieldHalf } from "lucide-react";
import { useRef, useState } from "react";

gsap.registerPlugin(useGSAP, ScrambleTextPlugin);

const LINES = [
  ["[ OK ]", "Mounting OCSF-lite normalizer ............ 5 parsers"],
  ["[ OK ]", "Attaching Okta · CloudTrail · Sysmon · WAF · pgAudit"],
  ["[ OK ]", "Loading behavioural baselines ........... 7 identities"],
  ["[ OK ]", "Arming noisy-OR detection engine ........ 14 rules"],
  ["[ OK ]", "Building entity graph (user · ip · host)"],
  ["[ OK ]", "SOAR playbooks online ................... 5 actions"],
  ["[ >> ]", "Threat correlation engine ready"],
];

/** Terminal boot screen shown once per browser session (click to skip). */
export function BootSequence() {
  const root = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);

  useGSAP(
    () => {
      if (sessionStorage.getItem("sx-booted")) {
        setDone(true);
        return;
      }
      sessionStorage.setItem("sx-booted", "1");
      const tl = gsap.timeline({ onComplete: () => setDone(true) });
      tl.from(".boot-logo", { scale: 0.6, opacity: 0, rotate: -20, duration: 0.5, ease: "back.out(2)" })
        .to(".boot-title", { duration: 0.7, scrambleText: { text: "Sentinel-X", chars: "01!<>-_\\/[]{}—=+*^?#", speed: 0.6 } }, "<0.1")
        .from(".boot-line", { opacity: 0, x: -12, duration: 0.18, stagger: 0.13, ease: "power2.out" }, "-=0.2")
        .to(".boot-bar", { scaleX: 1, duration: 1.05, ease: "power2.inOut" }, "<")
        .to(".boot-pct", { innerText: 100, snap: { innerText: 1 }, duration: 1.05, ease: "power2.inOut" }, "<")
        .to(root.current, { clipPath: "inset(0 0 100% 0)", duration: 0.6, ease: "expo.inOut" }, "+=0.25");
      root.current?.addEventListener("click", () => tl.progress(1), { once: true });
    },
    { scope: root },
  );

  if (done) return null;
  return (
    <div
      ref={root}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#fbf6ef]"
      style={{ clipPath: "inset(0 0 0% 0)" }}
    >
      <div className="crt" />
      <div className="w-[min(560px,90vw)] font-mono">
        <div className="mb-6 flex items-center gap-4">
          <div className="boot-logo grid h-14 w-14 place-items-center rounded-2xl bg-blush-500 shadow-[0_14px_30px_-12px_#ff6a3d]">
            <ShieldHalf className="h-7 w-7 text-white" />
          </div>
          <div>
            <p className="boot-title font-display text-4xl font-semibold tracking-[-0.04em] text-ink-50">&nbsp;</p>
            <p className="text-[11px] uppercase tracking-[0.3em] text-ink-500">threat correlation kernel v2.4</p>
          </div>
        </div>
        <div className="space-y-1.5 text-[12px]">
          {LINES.map(([tag, text]) => (
            <p key={text} className="boot-line">
              <span className={tag === "[ OK ]" ? "text-lilac-300" : "text-blush-300"}>{tag}</span>{" "}
              <span className="text-ink-300">{text}</span>
            </p>
          ))}
        </div>
        <div className="mt-6 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-800">
            <div className="boot-bar h-full origin-left scale-x-0 rounded-full bg-gradient-to-r from-blush-400 via-peach-300 to-lilac-300" />
          </div>
          <span className="w-12 text-right text-xs text-blush-200">
            <span className="boot-pct">0</span>%
          </span>
        </div>
        <p className="mt-3 text-[10px] text-ink-600">root@sentinel-x:~# ./correlate --live · click to skip</p>
      </div>
    </div>
  );
}
