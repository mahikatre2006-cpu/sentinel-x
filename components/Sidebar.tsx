"use client";

import { ClipboardList, LayoutDashboard, ShieldHalf, Terminal, Workflow } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SOURCE_META } from "@/lib/assets";
import type { LogSource } from "@/lib/types";
import { useSoc } from "@/lib/useSoc";
import { GlitchText } from "./fx/motion";
import { cn, SOURCE_ICON } from "./ui";

const NAV = [
  { href: "/dashboard", label: "Live Operations", sub: "dashboard.sh", icon: LayoutDashboard },
  { href: "/investigation", label: "Investigation", sub: "attack_chain.graph", icon: Workflow },
  { href: "/history", label: "Case History", sub: "audit.log", icon: ClipboardList },
];

export function Sidebar() {
  const path = usePathname();
  const s = useSoc();
  const active = s.incidents.filter((i) => i.status === "Active").length;
  const maxCount = Math.max(1, ...Object.values(s.sourceCounts));

  return (
    <aside className="glass sticky top-3 m-3 mr-0 hidden h-[calc(100vh-1.5rem)] w-64 shrink-0 flex-col rounded-[28px] lg:flex">
      <Link href="/" title="Back to landing page" className="flex items-center gap-3 px-5 pb-4 pt-5">
        <div className="candy-border relative grid h-11 w-11 place-items-center rounded-2xl bg-blush-500 shadow-[0_10px_22px_-10px_#ff6a3d]">
          <ShieldHalf className="h-5 w-5 text-white" />
          <span className="absolute -right-1 -top-1 h-2.5 w-2.5 animate-pulse rounded-full bg-peach-400 ring-2 ring-ink-900" />
        </div>
        <div>
          <GlitchText text="Sentinel-X" className="font-display text-[19px] font-semibold tracking-tight text-ink-50" />
          <p className="text-[11px] font-medium text-ink-500">Threat correlation</p>
        </div>
      </Link>

      {/* operator prompt */}
      <div className="mx-3 mb-3 rounded-2xl bg-ink-50 px-3.5 py-2.5 font-mono text-[10.5px] text-ink-950 shadow-[0_12px_24px_-16px_rgba(27,23,18,0.9)]">
        <p className="flex items-center gap-1.5 text-ink-500">
          <Terminal className="h-3 w-3 text-peach-400" /> operator session
        </p>
        <p className="caret mt-0.5 truncate text-ink-950">
          <span className="text-blush-500">root</span>
          <span className="text-ink-600">@</span>
          <span className="text-peach-400">sentinel</span>
          <span className="text-ink-600">:~#</span>
        </p>
      </div>

      <nav className="space-y-1 px-3">
        {NAV.map((n) => {
          const on = path.startsWith(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={cn(
                "group relative flex items-center gap-3 overflow-hidden rounded-2xl px-3 py-2.5 transition-all duration-300",
                on
                  ? "bg-ink-950 text-ink-50 shadow-[0_8px_20px_-14px_rgba(120,70,30,0.6)] ring-1 ring-ink-800"
                  : "text-ink-400 hover:translate-x-1 hover:bg-ink-950/70 hover:text-ink-50",
              )}
            >
              {on && <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-gradient-to-b from-blush-500 to-peach-400" />}
              <span
                className={cn(
                  "grid h-9 w-9 place-items-center rounded-xl transition",
                  on ? "bg-blush-500 text-white shadow-[0_8px_16px_-8px_#ff6a3d]" : "bg-ink-800/60 text-ink-400 group-hover:text-blush-500",
                )}
              >
                <n.icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-[14px] font-semibold leading-tight tracking-tight">{n.label}</p>
                <p className="font-mono text-[10px] text-ink-500">./{n.sub}</p>
              </div>
              {n.href === "/investigation" && active > 0 && (
                <span className="animate-pulse rounded-full bg-coral-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                  {active}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-3 px-5 pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-blush-500">Telemetry feeds</p>
        <div className="space-y-2">
          {(Object.keys(SOURCE_META) as LogSource[]).map((src) => {
            const Icon = SOURCE_ICON[src];
            const pct = (s.sourceCounts[src] / maxCount) * 100;
            return (
              <div key={src} className="text-xs">
                <div className="flex items-center gap-2">
                  <Icon className={cn("h-3.5 w-3.5", SOURCE_META[src].text)} />
                  <span className="flex-1 truncate text-ink-300">{SOURCE_META[src].product}</span>
                  <span className="font-mono text-[10px] tabular-nums text-ink-500">{s.sourceCounts[src].toLocaleString()}</span>
                </div>
                <div className="mt-1 h-[3px] overflow-hidden rounded-full bg-ink-800">
                  <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: SOURCE_META[src].hex }} />
                </div>
              </div>
            );
          })}
        </div>
        <div className="rounded-2xl border border-ink-800 bg-ink-950/70 p-3 font-mono text-[10px] leading-relaxed text-ink-500">
          <p className="font-semibold text-blush-500">engine v2.4 · ocsf-lite 1.1</p>
          <p>noisy-OR scoring · entity-graph correlation · SOAR</p>
        </div>
      </div>
    </aside>
  );
}

/** Phone/tablet navigation: floating glass tab bar docked to the bottom edge. */
export function MobileNav() {
  const path = usePathname();
  const active = useSoc().incidents.filter((i) => i.status === "Active").length;
  return (
    <nav className="glass fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-full p-1.5 lg:hidden" aria-label="Console navigation">
      <Link href="/" aria-label="Landing page" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-blush-500 text-white shadow-[0_8px_16px_-8px_#ff6a3d]">
        <ShieldHalf className="h-5 w-5" />
      </Link>
      {NAV.map((n) => {
        const on = path.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            className={cn(
              "relative flex flex-1 flex-col items-center gap-0.5 rounded-full px-2 py-1.5 text-[10.5px] font-semibold transition",
              on ? "bg-ink-50 text-ink-950" : "text-ink-400",
            )}
          >
            <n.icon className="h-4 w-4" />
            {n.label.split(" ")[0]}
            {n.href === "/investigation" && active > 0 && (
              <span className="absolute right-3 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-coral-600 px-1 font-mono text-[9px] font-bold text-white">{active}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
