"use client";

import { ShieldHalf } from "lucide-react";
import type { Ref } from "react";
import { LaptopScreen } from "./LaptopScreen";

/**
 * A "2D" laptop built only from flat DOM planes, arranged in real CSS 3D
 * (preserve-3d): a hinged lid (screen + aluminium back) and a keyboard deck
 * lying flat toward the viewer, with a front edge for thickness.
 * GSAP drives `laptopRef` (whole device) and `lidRef` (hinge angle).
 *
 * Lid angle: rotateX(-90deg) = closed, 0 = upright, +12deg = leaning back.
 */
export const LAPTOP = { W: 760, H: 475, D: 470, T: 18 };

const KEY_ROWS = [14, 14, 13, 12, 10];

export function Laptop3D({ laptopRef, lidRef }: { laptopRef?: Ref<HTMLDivElement>; lidRef?: Ref<HTMLDivElement> }) {
  const { W, H, D, T } = LAPTOP;
  return (
    <div ref={laptopRef} className="laptop-3d" style={{ width: W, height: H }}>
      {/* ── LID ─────────────────────────────────────────────── */}
      <div ref={lidRef} className="laptop-lid" style={{ width: W, height: H }}>
        {/* screen side */}
        <div className="laptop-face laptop-bezel">
          <div className="absolute left-1/2 top-[7px] h-[6px] w-[6px] -translate-x-1/2 rounded-full bg-[#3d362d] ring-2 ring-[#2a241d]" />
          <div className="laptop-screen">
            <LaptopScreen />
            <div className="laptop-glare" />
          </div>
        </div>
        {/* aluminium back */}
        <div className="laptop-face laptop-lid-back">
          <div className="grid h-24 w-24 place-items-center rounded-[28px] bg-gradient-to-br from-blush-500 to-peach-400 shadow-[0_0_60px_10px_rgba(255,106,61,0.35)]">
            <ShieldHalf className="h-12 w-12 text-white" />
          </div>
        </div>
      </div>

      {/* ── DECK (keyboard) ─────────────────────────────────── */}
      <div className="laptop-deck" style={{ width: W, height: D, top: H }}>
        <div className="laptop-deck-top">
          <div className="mx-auto mt-7 h-2 w-40 rounded-full bg-[#d8cbbb]" />
          <div className="laptop-keys">
            {KEY_ROWS.map((n, r) => (
              <div key={r} className="flex gap-[6px]">
                {Array.from({ length: n }, (_, k) => (
                  <span
                    key={k}
                    className="laptop-key"
                    style={{ flex: (r === 4 && k === 4) || (r === 3 && (k === 0 || k === n - 1)) || (r === 2 && k === 0) ? 2.2 : 1 }}
                  />
                ))}
              </div>
            ))}
            <div className="flex gap-[6px]">
              {[1, 1, 1, 1.3, 6, 1.3, 1, 1, 1].map((f, k) => (
                <span key={k} className="laptop-key" style={{ flex: f }} />
              ))}
            </div>
          </div>
          <div className="laptop-trackpad" />
        </div>
        {/* front edge gives the deck its thickness */}
        <div className="laptop-deck-edge" style={{ height: T }}>
          <div className="mx-auto h-[5px] w-28 rounded-b-xl bg-[#b9a998]" />
        </div>
      </div>
    </div>
  );
}
