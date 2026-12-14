"use client";

import { useEffect, useRef } from "react";

/**
 * Pastel "digital rain" backdrop: hex, katakana and opcode glyphs falling at a
 * throttled ~24 fps on a fixed canvas behind the app. Pauses when the tab is
 * hidden and stays static for prefers-reduced-motion users.
 */
const GLYPHS = "01ABCDEF0x7f45ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ$#{}<>/\\|=+*;:_".split("");
const COLORS = ["#ff6a3d", "#ffb547", "#f59e1b", "#ec4899", "#8b5cf6"];

export function CodeRain({ opacity = 0.16 }: { opacity?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const FONT = 14;
    let cols = 0;
    let drops: number[] = [];
    let colors: string[] = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(window.innerWidth / FONT);
      drops = Array.from({ length: cols }, () => Math.random() * -60);
      colors = Array.from({ length: cols }, () => COLORS[Math.floor(Math.random() * COLORS.length)]);
    };
    resize();
    window.addEventListener("resize", resize);

    let raf = 0;
    let last = 0;
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (t - last < 42) return; // ~24 fps
      last = t;
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.globalCompositeOperation = "source-over";
      ctx.font = `${FONT}px var(--font-jetbrains), monospace`;
      for (let i = 0; i < cols; i++) {
        // Only ~45% of columns active → airy, not noisy.
        if (i % 7 === 3 || i % 5 === 1) continue;
        const ch = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        const x = i * FONT;
        const y = drops[i] * FONT;
        ctx.fillStyle = "#c43d18";
        ctx.globalAlpha = 0.9;
        ctx.fillText(ch, x, y);
        ctx.fillStyle = colors[i];
        ctx.globalAlpha = 0.75;
        ctx.fillText(GLYPHS[(i * 7 + Math.floor(t / 90)) % GLYPHS.length], x, y - FONT);
        ctx.globalAlpha = 1;
        if (y > window.innerHeight && Math.random() > 0.975) drops[i] = Math.random() * -20;
        drops[i] += 0.55 + (i % 3) * 0.18;
      }
    };

    if (reduce) {
      draw(1000);
      cancelAnimationFrame(raf);
    } else {
      raf = requestAnimationFrame(draw);
    }

    const onVis = () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else if (!reduce) raf = requestAnimationFrame(draw);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10" style={{ opacity }} />;
}
