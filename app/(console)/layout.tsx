import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";

/** Console chrome (sidebar, top bar, live engine) for /dashboard, /investigation, /history. */
export default function ConsoleLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
