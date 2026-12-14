"use client";

import { type ReactNode, useEffect } from "react";
import { socStore } from "@/lib/useSoc";
import { BootSequence } from "./fx/BootSequence";
import { CodeRain } from "./fx/CodeRain";
import { IntrusionAlert } from "./fx/IntrusionAlert";
import { IocTicker } from "./fx/IocTicker";
import { SmoothScroll } from "./fx/motion";
import { Sidebar } from "./Sidebar";
import { Toasts } from "./Toasts";
import { Topbar } from "./Topbar";

export function AppShell({ children }: { children: ReactNode }) {
  // The engine is shared with the landing page's laptop screen, so it keeps
  // running across navigations (start() is idempotent).
  useEffect(() => {
    socStore.start();
  }, []);

  return (
    <SmoothScroll>
      <CodeRain opacity={0.11} />
      <div className="crt" aria-hidden />
      <div className="flex min-h-screen">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar />
          <IocTicker />
          <main className="flex-1 px-6 py-5">
            {children}
          </main>
        </div>
      </div>
      <Toasts />
      <IntrusionAlert />
      <BootSequence />
    </SmoothScroll>
  );
}
