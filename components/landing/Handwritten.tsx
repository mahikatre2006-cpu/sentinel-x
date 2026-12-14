"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef, useState } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * Handwritten word that is traced letter by letter (SVG stroke-dash on each
 * glyph), then "inked in" (fill fades up). Plays when scrolled into view.
 */
export function Handwritten({
  text,
  className,
  color = "#ff6a3d",
  delay = 0,
  onScroll = true,
}: {
  text: string;
  className?: string;
  color?: string;
  delay?: number;
  onScroll?: boolean;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const label = useRef<SVGTextElement>(null);
  // Rough box until the font is measured.
  const [box, setBox] = useState(`0 0 ${Math.max(1, text.length) * 46} 120`);

  useGSAP(
    () => {
      const chars = gsap.utils.toArray<SVGTSpanElement>(".hw-char", svg.current);
      gsap.set(chars, { strokeDasharray: 420, strokeDashoffset: 420, fillOpacity: 0 });
      const tl = gsap.timeline({
        paused: true,
        delay,
      });
      tl.to(chars, { strokeDashoffset: 0, duration: 0.55, stagger: 0.11, ease: "power1.inOut" }).to(
        chars,
        { fillOpacity: 1, duration: 0.45, stagger: 0.06, ease: "power2.out" },
        "-=0.35",
      );

      let st: ScrollTrigger | undefined;
      if (onScroll) st = ScrollTrigger.create({ trigger: svg.current, start: "top 88%", once: true, onEnter: () => tl.play() });
      else tl.play();

      // Fit the viewBox to the real glyph box once the handwriting font is ready.
      void document.fonts?.ready.then(() => {
        const b = label.current?.getBBox();
        if (b && b.width) setBox(`${b.x - 6} ${b.y - 6} ${b.width + 12} ${b.height + 12}`);
      });
      return () => st?.kill();
    },
    { scope: svg },
  );

  return (
    <svg ref={svg} viewBox={box} className={className} style={{ width: "auto", overflow: "visible" }} role="img" aria-label={text}>
      <text
        ref={label}
        x="0"
        y="90"
        fontFamily="var(--font-caveat), cursive"
        fontSize="120"
        fontWeight="600"
        fill={color}
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {[...text].map((c, i) => (
          <tspan key={i} className="hw-char">
            {c}
          </tspan>
        ))}
      </text>
    </svg>
  );
}
