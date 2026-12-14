"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ReactLenis, type LenisRef } from "lenis/react";

import { type ReactNode, useEffect, useRef } from "react";

gsap.registerPlugin(useGSAP, ScrambleTextPlugin, ScrollTrigger);

const HACK_CHARS = "01!<>-_\\/[]{}—=+*^?#ABCDEF";

/** Lenis smooth scrolling, driven by GSAP's ticker. Inner scroll areas opt out. */
export function SmoothScroll({ children }: { children: ReactNode }) {
  const lenisRef = useRef<LenisRef>(null);
  useEffect(() => {
    const update = (time: number) => lenisRef.current?.lenis?.raf(time * 1000);
    gsap.ticker.add(update);
    gsap.ticker.lagSmoothing(0);
    // Keep ScrollTrigger in sync with Lenis' virtual scroll position.
    const lenis = lenisRef.current?.lenis;
    lenis?.on("scroll", ScrollTrigger.update);
    return () => {
      gsap.ticker.remove(update);
      lenis?.off("scroll", ScrollTrigger.update);
    };
  }, []);
  return (
    <ReactLenis
      root
      ref={lenisRef}
      options={{
        autoRaf: false,
        lerp: 0.09,
        wheelMultiplier: 0.95,
        // Let nested scroll panes and drawers scroll natively.
        prevent: (node: HTMLElement) =>
          node.hasAttribute?.("data-lenis-prevent") ||
          node.classList?.contains("overflow-y-auto") ||
          node.classList?.contains("overflow-auto"),
      }}
    >
      {children}
    </ReactLenis>
  );
}

/** Staggered entrance for every [data-reveal] element inside, re-run on `deps`. */
export function Reveal({ children, deps = [], className }: { children: ReactNode; deps?: unknown[]; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const items = gsap.utils.toArray<HTMLElement>("[data-reveal]", ref.current);
      if (!items.length) return;
      gsap.fromTo(
        items,
        { y: 26, opacity: 0, filter: "blur(6px)" },
        { y: 0, opacity: 1, filter: "blur(0px)", duration: 0.7, stagger: 0.06, ease: "power3.out", clearProps: "filter,transform" },
      );
    },
    { scope: ref, dependencies: deps },
  );
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/** Decodes text with a hacker scramble whenever `text` changes. */
export function Scramble({ text, className, duration = 0.8 }: { text: string; className?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      gsap.to(ref.current, { duration, scrambleText: { text, chars: HACK_CHARS, speed: 0.5, revealDelay: 0.1 } });
    },
    { dependencies: [text] },
  );
  return (
    <span ref={ref} className={className} aria-label={text}>
      {text}
    </span>
  );
}

/** Tweens a number to its new value (KPI counters). */
export function CountUp({ value, className, format = (n: number) => Math.round(n).toLocaleString() }: { value: number; className?: string; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const cur = useRef({ v: 0 });
  useGSAP(
    () => {
      gsap.to(cur.current, {
        v: value,
        duration: 0.9,
        ease: "power3.out",
        onUpdate: () => {
          if (ref.current) ref.current.textContent = format(cur.current.v);
        },
      });
    },
    { dependencies: [value] },
  );
  return (
    <span ref={ref} className={className}>
      {format(0)}
    </span>
  );
}

/** CSS glitch heading (pink/peach channel split). */
export function GlitchText({ text, className }: { text: string; className?: string }) {
  return (
    <span className={`glitch ${className ?? ""}`} data-text={text}>
      {text}
    </span>
  );
}
