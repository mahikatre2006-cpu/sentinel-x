"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import { cn } from "../ui";

/**
 * Real 3D lettering: the word is stacked as DEPTH translucent layers along the
 * Z axis (preserve-3d) so it shows genuine extrusion as it tilts toward the
 * cursor. Front face is ink, the sides fade amber → burnt orange.
 */
export function Text3D({
  text,
  className,
  depth = 16,
  front = "#1b1712",
  tilt = 16,
}: {
  text: string;
  className?: string;
  depth?: number;
  front?: string;
  tilt?: number;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = inner.current;
      if (!el) return;
      gsap.set(el, { rotateX: 14, rotateY: -18 });
      const onMove = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        const r = wrap.current!.getBoundingClientRect();
        const nx = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
        const ny = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
        gsap.to(el, {
          rotateY: gsap.utils.clamp(-tilt * 1.6, tilt * 1.6, nx * tilt * 2.2),
          rotateX: gsap.utils.clamp(-tilt, tilt, -ny * tilt * 1.6 + 6),
          duration: 0.9,
          ease: "power3.out",
          overwrite: "auto",
        });
      };
      window.addEventListener("pointermove", onMove);
      return () => window.removeEventListener("pointermove", onMove);
    },
    { scope: wrap },
  );

  const layers = Array.from({ length: depth }, (_, i) => i);
  return (
    <div ref={wrap} className={cn("select-none", className)} style={{ perspective: 1100 }}>
      <div ref={inner} className="relative inline-block" style={{ transformStyle: "preserve-3d" }}>
        {layers.map((i) => (
          <span
            key={i}
            aria-hidden
            className="absolute inset-0 whitespace-nowrap"
            style={{
              transform: `translateZ(${-(i + 1) * 2}px)`,
              color: gsap.utils.interpolate("#ffb547", "#9b3217", i / depth),
            }}
          >
            {text}
          </span>
        ))}
        <span className="relative block whitespace-nowrap" style={{ color: front, transform: "translateZ(1px)" }}>
          {text}
        </span>
      </div>
    </div>
  );
}
