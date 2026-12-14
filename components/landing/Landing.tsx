"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  Brain,
  Database,
  Fingerprint,
  KeyRound,
  Network,
  Radar,
  ShieldHalf,
  Siren,
  Sparkles,
  Star,
  Terminal,
  Workflow,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { socStore } from "@/lib/useSoc";
import { CodeRain } from "../fx/CodeRain";
import { SmoothScroll } from "../fx/motion";
import { cn } from "../ui";
import { Handwritten } from "./Handwritten";
import { Laptop3D, LAPTOP } from "./Laptop3D";
import { Text3D } from "./Text3D";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const STEPS = [
  {
    n: "01",
    tag: "Ingest",
    title: "Five systems, one language",
    body: "Okta, CloudTrail, Sysmon, WAF and Postgres logs are normalized into a single OCSF-lite schema the moment they land.",
    icon: Radar,
    side: "left",
  },
  {
    n: "02",
    tag: "Detect",
    title: "Behaviour, not signatures",
    body: "Impossible travel, failed-login bursts, off-hours admin actions and 465σ data pulls are scored 0–1 with transparent signals.",
    icon: Brain,
    side: "right",
  },
  {
    n: "03",
    tag: "Correlate",
    title: "Scattered alerts become one story",
    body: "Events sharing a user, IP or host are stitched across systems into a single multi-stage incident — live, as it happens.",
    icon: Network,
    side: "left",
  },
  {
    n: "04",
    tag: "Respond",
    title: "Contain it in one click",
    body: "Revoke the session, block the IP, isolate the host. Containment cuts the kill chain before the exfiltration lands.",
    icon: Zap,
    side: "right",
  },
] as const;

const FEATURES = [
  { icon: Workflow, title: "Attack-chain graph", body: "React Flow swim-lanes rebuild every hop, labelled with the entity that linked it." },
  { icon: Sparkles, title: "Explainable alerts", body: "A plain-English narrative plus the exact signals and points behind every risk score." },
  { icon: Siren, title: "Risk you can audit", body: "min(100, avg·40 + tactics·15 + asset) — no black box, ever." },
  { icon: Fingerprint, title: "Entity stitching", body: "IP → host resolution and identity canonicalisation across vendors." },
  { icon: KeyRound, title: "SOAR playbooks", body: "Actions are derived from what the attack touched, not hard-coded scenarios." },
  { icon: Database, title: "Full audit trail", body: "Every detection, response and analyst note is logged for the post-mortem." },
];

export function Landing() {
  const scene = useRef<HTMLDivElement>(null);
  const laptop = useRef<HTMLDivElement>(null);
  const lid = useRef<HTMLDivElement>(null);
  const floater = useRef<HTMLDivElement>(null);
  const tilt = useRef<HTMLDivElement>(null);
  const launched = useRef(false);
  const [fit, setFit] = useState(0.62);

  // Scale the device to the viewport.
  useEffect(() => {
    const onResize = () => {
      const mobile = window.innerWidth < 768;
      setFit(Math.min(1, (window.innerWidth * (mobile ? 0.84 : 0.62)) / LAPTOP.W, (window.innerHeight * (mobile ? 0.4 : 0.58)) / LAPTOP.H));
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      // Hero intro
      gsap.from(".hero-in", { y: 40, opacity: 0, filter: "blur(8px)", duration: 1, stagger: 0.09, ease: "power3.out", delay: 0.1 });

      // Idle float + cursor tilt (independent wrappers so they compose with scroll).
      if (!reduce) gsap.to(floater.current, { y: -14, rotateZ: 0.8, duration: 3.2, yoyo: true, repeat: -1, ease: "sine.inOut" });
      // (Plain overwrite tweens: gsap.quickTo on rotateX/rotateY logs
      //  "not eligible for reset" warnings on every pointer move.)
      gsap.set(tilt.current, { rotateX: 0, rotateY: 0 });
      const onMove = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        gsap.to(tilt.current, {
          rotateY: (e.clientX / window.innerWidth - 0.5) * 10,
          rotateX: -(e.clientY / window.innerHeight - 0.5) * 8,
          duration: 1,
          ease: "power3.out",
          overwrite: "auto",
        });
      };
      window.addEventListener("pointermove", onMove);

      gsap.set(lid.current, { rotateX: -90 });
      gsap.set(".step-card", { autoAlpha: 0, y: 30 });
      gsap.set(".final-cta", { autoAlpha: 0, y: 30 });

      const fireAttack = () => {
        if (launched.current) return;
        const st = socStore.getState();
        if (st.runs.length === 0 && !st.incidents.some((i) => i.status === "Active")) {
          launched.current = true;
          socStore.launchScenario("A");
        }
      };
      const scrub = { trigger: "#how", start: "top top", end: "bottom bottom", scrub: 1.1 };

      // ── Desktop / tablet: laptop swings side to side next to each caption
      mm.add("(min-width: 768px)", () => {
        gsap.set(laptop.current, { rotateX: -20, rotateY: -34, rotateZ: 6, y: "36vh", x: 0, scale: 0.72 });
        const tl = gsap.timeline({ defaults: { ease: "power2.inOut" }, scrollTrigger: scrub });
        tl
          .to(".hero-copy", { y: -140, autoAlpha: 0, duration: 1.4 }, 0)
          .to(laptop.current, { y: "4vh", scale: 0.9, rotateX: -16, rotateY: -22, rotateZ: 0, duration: 2 }, 0.2)
          .to(lid.current, { rotateX: 12, duration: 2.2, ease: "power3.inOut" }, 0.5)
          .to(".laptop-shadow", { scale: 1.25, opacity: 0.55, duration: 2 }, 0.2)
          .to(laptop.current, { x: "21vw", scale: 0.78, rotateY: -24, rotateX: -12, duration: 1.4 }, 2.6)
          .to(".step-0", { autoAlpha: 1, y: 0, duration: 0.8 }, 2.9)
          .to(".step-0", { autoAlpha: 0, y: -30, duration: 0.7 }, 4.4)
          .to(laptop.current, { x: "-21vw", rotateY: 22, rotateX: -10, duration: 1.6 }, 4.5)
          .to(".step-1", { autoAlpha: 1, y: 0, duration: 0.8 }, 5.1)
          .to(".step-1", { autoAlpha: 0, y: -30, duration: 0.7 }, 6.6)
          .to(laptop.current, { x: "21vw", rotateY: -20, rotateX: -14, duration: 1.6 }, 6.7)
          .call(fireAttack, [], 6.9)
          .to(".step-2", { autoAlpha: 1, y: 0, duration: 0.8 }, 7.3)
          .to(".step-2", { autoAlpha: 0, y: -30, duration: 0.7 }, 8.8)
          .to(laptop.current, { x: "-21vw", rotateY: 20, rotateX: -10, duration: 1.6 }, 8.9)
          .to(".step-3", { autoAlpha: 1, y: 0, duration: 0.8 }, 9.5)
          .to(".step-3", { autoAlpha: 0, y: -30, duration: 0.7 }, 11)
          .to(laptop.current, { x: 0, y: "2vh", rotateY: 0, rotateX: -3, scale: 1.55, duration: 2.2, ease: "power3.inOut" }, 11.1)
          .to(lid.current, { rotateX: 0, duration: 2.2 }, 11.1)
          .to(".laptop-shadow", { opacity: 0, duration: 1 }, 11.4)
          .to(".final-cta", { autoAlpha: 1, y: 0, duration: 0.9 }, 12.6);
      });

      // ── Phone: laptop stays centred in the upper half, captions dock at the bottom
      mm.add("(max-width: 767px)", () => {
        gsap.set(laptop.current, { rotateX: -18, rotateY: -30, rotateZ: 5, y: "30vh", x: 0, scale: 0.8 });
        const tl = gsap.timeline({ defaults: { ease: "power2.inOut" }, scrollTrigger: scrub });
        tl
          .to(".hero-copy", { y: -120, autoAlpha: 0, duration: 1.4 }, 0)
          .to(laptop.current, { y: "-10vh", scale: 1, rotateX: -16, rotateY: -18, rotateZ: 0, duration: 2 }, 0.2)
          .to(lid.current, { rotateX: 12, duration: 2.2, ease: "power3.inOut" }, 0.5)
          .to(".laptop-shadow", { scale: 1.1, opacity: 0.5, y: "-8vh", duration: 2 }, 0.2)
          .to(laptop.current, { rotateY: -24, rotateX: -12, duration: 1.4 }, 2.6)
          .to(".step-0", { autoAlpha: 1, y: 0, duration: 0.8 }, 2.9)
          .to(".step-0", { autoAlpha: 0, y: -24, duration: 0.7 }, 4.4)
          .to(laptop.current, { rotateY: 22, rotateX: -10, duration: 1.6 }, 4.5)
          .to(".step-1", { autoAlpha: 1, y: 0, duration: 0.8 }, 5.1)
          .to(".step-1", { autoAlpha: 0, y: -24, duration: 0.7 }, 6.6)
          .to(laptop.current, { rotateY: -20, rotateX: -14, duration: 1.6 }, 6.7)
          .call(fireAttack, [], 6.9)
          .to(".step-2", { autoAlpha: 1, y: 0, duration: 0.8 }, 7.3)
          .to(".step-2", { autoAlpha: 0, y: -24, duration: 0.7 }, 8.8)
          .to(laptop.current, { rotateY: 20, rotateX: -10, duration: 1.6 }, 8.9)
          .to(".step-3", { autoAlpha: 1, y: 0, duration: 0.8 }, 9.5)
          .to(".step-3", { autoAlpha: 0, y: -24, duration: 0.7 }, 11)
          .to(laptop.current, { y: "-4vh", rotateY: 0, rotateX: -3, scale: 1.12, duration: 2.2, ease: "power3.inOut" }, 11.1)
          .to(lid.current, { rotateX: 0, duration: 2.2 }, 11.1)
          .to(".laptop-shadow", { opacity: 0, duration: 1 }, 11.4)
          .to(".final-cta", { autoAlpha: 1, y: 0, duration: 0.9 }, 12.6);
      });

      // Section reveals below the fold
      gsap.utils.toArray<HTMLElement>(".reveal").forEach((el) => {
        gsap.from(el, { y: 50, opacity: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 85%" } });
      });

      return () => {
        window.removeEventListener("pointermove", onMove);
        mm.revert();
      };
    },
    { scope: scene },
  );

  return (
    <SmoothScroll>
      <CodeRain opacity={0.08} />
      <div className="crt" aria-hidden />

      {/* NAV */}
      <header className="glass fixed inset-x-3 top-3 z-40 mx-auto flex max-w-6xl items-center gap-3 rounded-full py-1.5 pl-2.5 pr-1.5 md:inset-x-4 md:top-4 md:gap-4 md:py-2 md:pl-3 md:pr-2">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-blush-500 shadow-[0_8px_18px_-8px_#ff6a3d]">
            <ShieldHalf className="h-5 w-5 text-white" />
          </span>
          <span className="font-display text-[18px] font-semibold tracking-tight">Sentinel-X</span>
        </Link>
        <nav className="ml-6 hidden gap-6 text-[14px] font-medium text-ink-400 md:flex">
          <a href="#how" className="hover:text-ink-50">How it works</a>
          <a href="#features" className="hover:text-ink-50">Features</a>
          <a href="#start" className="hover:text-ink-50">Get started</a>
        </nav>
        <Link
          href="/dashboard"
          className="ml-auto inline-flex items-center gap-2 rounded-full bg-ink-50 px-4 py-2.5 text-[14px] font-semibold text-ink-950 transition hover:-translate-y-0.5 md:px-5 md:text-[15px]"
        >
          Open console <ArrowRight className="h-4 w-4" />
        </Link>
      </header>

      <main ref={scene}>
        {/* ── SCROLL SCENE: hero + laptop ──────────────────────────── */}
        <section id="how" className="relative h-[620vh] md:h-[760vh]">
          <div className="sticky top-0 h-svh overflow-hidden">
            {/* Hero copy */}
            <div className="hero-copy absolute inset-x-0 top-[11svh] z-20 mx-auto max-w-5xl px-5 text-center md:top-[13vh] md:px-6">
              <p className="hero-in mx-auto inline-flex items-center gap-2 rounded-full border border-ink-800 bg-ink-900/70 px-3 py-1.5 text-[12px] font-medium md:text-[13px]">
                <span className="flex text-blush-500">
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star key={i} className="h-3 w-3 fill-current" />
                  ))}
                </span>
                Multi-stage attacks, caught in under 5 seconds
              </p>
              <h1 className="hero-in mt-5 font-display text-[clamp(34px,5.4vw,76px)] md:mt-6 font-bold leading-[0.98] tracking-[-0.045em] text-ink-50">
                Know where the attack
                <br />
                is going to strike
              </h1>
              <div className="hero-in -mt-1 flex justify-center">
                <Handwritten text="correlated." className="h-[clamp(56px,7vw,92px)] -rotate-3" onScroll={false} delay={0.7} />
              </div>
              <p className="hero-in mx-auto mt-2 max-w-xl text-[15px] leading-relaxed text-ink-400 md:mt-3 md:text-[17px]">
                Each log is scored, stitched across systems, then explained — before the breach lands.
              </p>
              <div className="hero-in mt-5 flex flex-wrap items-center justify-center gap-2.5 md:mt-6 md:gap-3">
                <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-full bg-ink-50 px-6 py-3.5 text-[15px] font-semibold text-ink-950 shadow-[0_14px_30px_-14px_rgba(27,23,18,0.8)] transition hover:-translate-y-0.5">
                  <Terminal className="h-4 w-4 text-blush-500" /> Launch live console
                </Link>
                <a href="#how-steps" className="inline-flex items-center gap-2 rounded-full border border-ink-800 bg-ink-900/70 px-6 py-3.5 text-[15px] font-semibold text-ink-50 transition hover:-translate-y-0.5">
                  Scroll to see it work
                </a>
              </div>
            </div>

            {/* Laptop stage */}
            <div className="absolute inset-0 z-10 flex items-center justify-center" style={{ perspective: 2400 }}>
              <div className="shrink-0" style={{ transform: `scale(${fit})`, transformStyle: "preserve-3d" }}>
                <div ref={tilt} style={{ transformStyle: "preserve-3d" }}>
                  <div ref={floater} style={{ transformStyle: "preserve-3d" }}>
                    <Laptop3D laptopRef={laptop} lidRef={lid} />
                  </div>
                </div>
              </div>
            </div>
            <div className="laptop-shadow pointer-events-none absolute bottom-[6vh] left-1/2 h-16 w-[46vw] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(120,70,30,0.35),transparent)] opacity-30 blur-md" />

            {/* Step captions */}
            <div id="how-steps" className="pointer-events-none absolute inset-0 z-30 mx-auto max-w-6xl px-8">
              {STEPS.map((s, i) => (
                <div
                  key={s.n}
                  className={cn(
                    `step-card step-${i} absolute inset-x-5 bottom-[5svh] rounded-3xl border border-ink-800 bg-ink-900/85 p-5 text-center backdrop-blur-md`,
                    "md:inset-x-auto md:bottom-auto md:top-1/2 md:w-[min(360px,30vw)] md:-translate-y-1/2 md:rounded-none md:border-0 md:bg-transparent md:p-0 md:text-left md:backdrop-blur-none",
                    s.side === "left" ? "md:left-8" : "md:right-8",
                  )}
                >
                  <p className="text-[12px] font-semibold uppercase tracking-[0.2em] text-blush-500 md:text-[13px]">
                    {s.n} · {s.tag}
                  </p>
                  <h2 className="mt-2 font-display text-[clamp(24px,3.2vw,44px)] font-bold leading-[1.05] tracking-[-0.04em] md:mt-3">{s.title}</h2>
                  <p className="mt-2 text-[14px] leading-relaxed text-ink-400 md:mt-4 md:text-[16px]">{s.body}</p>
                  <span className="mt-4 hidden h-11 w-11 place-items-center md:inline-grid md:mt-5 rounded-2xl bg-blush-500 text-white shadow-[0_10px_22px_-10px_#ff6a3d]">
                    <s.icon className="h-5 w-5" />
                  </span>
                </div>
              ))}
            </div>

            {/* Final call-to-action over the zoomed screen */}
            <div className="final-cta absolute inset-x-0 bottom-[6svh] z-30 flex justify-center px-4">
              <Link
                href="/dashboard"
                className="pointer-events-auto inline-flex items-center gap-3 rounded-full bg-ink-50 py-3 pl-3 pr-6 text-[16px] font-semibold text-ink-950 shadow-[0_20px_40px_-16px_rgba(27,23,18,0.9)] transition hover:-translate-y-1"
              >
                <span className="grid h-9 w-9 place-items-center rounded-full bg-blush-500">
                  <ArrowRight className="h-4 w-4 text-white" />
                </span>
                Step inside the console
              </Link>
            </div>
          </div>
        </section>

        {/* ── 3D TYPE ───────────────────────────────────────────── */}
        <section className="relative overflow-hidden px-4 py-20 text-center md:px-6 md:py-28">
          <p className="reveal text-[13px] font-semibold uppercase tracking-[0.2em] text-blush-500">The whole kill chain, in one view</p>
          <div className="reveal mt-8 flex flex-col items-center gap-2 font-display text-[clamp(44px,11vw,168px)] font-bold leading-[0.9] tracking-[-0.055em]">
            <Text3D text="Detect." />
            <Text3D text="Correlate." />
            <Text3D text="Respond." front="#ff6a3d" />
          </div>
          <div className="reveal mt-6 flex justify-center">
            <Handwritten text="in under five seconds." className="h-[clamp(44px,5vw,68px)] rotate-[-2deg]" color="#c43d18" />
          </div>
          <div className="reveal mx-auto mt-14 grid max-w-4xl grid-cols-2 gap-4 md:grid-cols-4">
            {[
              ["5", "log sources"],
              ["7", "MITRE tactics"],
              ["14", "behaviour rules"],
              ["<5s", "to correlate"],
            ].map(([v, l]) => (
              <div key={l} className="glass rounded-3xl px-4 py-6">
                <p className="font-display text-[44px] font-bold leading-none tracking-[-0.05em] text-ink-50">{v}</p>
                <p className="mt-2 text-[13px] font-medium text-ink-400">{l}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── FEATURES ──────────────────────────────────────────── */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-20">
          <div className="reveal text-center">
            <p className="text-[13px] font-semibold uppercase tracking-[0.2em] text-blush-500">Why it works</p>
            <h2 className="mt-3 font-display text-[clamp(34px,4.4vw,56px)] font-bold leading-[1.02] tracking-[-0.045em]">
              Built for the analyst on <span className="squiggle">shift</span>
            </h2>
          </div>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="reveal glass hud group rounded-[28px] p-7 transition duration-300 hover:-translate-y-1.5">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-blush-500/10 text-blush-500 transition group-hover:rotate-6 group-hover:bg-blush-500 group-hover:text-white">
                  <f.icon className="h-6 w-6" />
                </span>
                <h3 className="mt-5 font-display text-[21px] font-semibold tracking-[-0.03em]">{f.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-400">{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── FINAL CTA ─────────────────────────────────────────── */}
        <section id="start" className="overflow-hidden px-4 pb-14 pt-12 text-center md:px-6 md:pt-16">
          <h2 className="reveal font-display text-[clamp(40px,6vw,80px)] font-bold leading-none tracking-[-0.05em]">Now, step inside.</h2>
          <div className="reveal mt-1 flex justify-center">
            <Handwritten text="the live console" className="h-[clamp(46px,5.5vw,74px)] rotate-[-2deg]" />
          </div>
          <div className="reveal mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-full bg-ink-50 px-7 py-4 text-[16px] font-semibold text-ink-950 shadow-[0_14px_30px_-14px_rgba(27,23,18,0.8)] transition hover:-translate-y-0.5">
              <Terminal className="h-4 w-4 text-blush-500" /> Open the dashboard
            </Link>
            <Link href="/investigation" className="inline-flex items-center gap-2 rounded-full border border-ink-800 bg-ink-900/70 px-7 py-4 text-[16px] font-semibold transition hover:-translate-y-0.5">
              See an attack chain
            </Link>
          </div>
          <div className="reveal mt-16 flex justify-center md:mt-24 font-display text-[clamp(34px,11.5vw,180px)] font-bold leading-none tracking-[-0.06em]">
            <Text3D text="SENTINEL-X" depth={20} tilt={12} />
          </div>
          <p className="mt-10 text-[13px] text-ink-500">Hackathon MVP · runs entirely in your browser · no data leaves this page</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
