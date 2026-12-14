"use client";

import { ArrowRight, CircleCheck, Info, Siren, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSoc, socStore } from "@/lib/useSoc";
import { cn } from "./ui";

export function Toasts() {
  const { toasts } = useSoc();
  const router = useRouter();
  return (
    <div className="pointer-events-none fixed bottom-24 right-3 z-50 flex w-[calc(100vw-1.5rem)] max-w-96 flex-col gap-2 lg:bottom-5 lg:right-5">
      {toasts.slice(-4).map((t) => {
        const Icon = t.tone === "danger" ? Siren : t.tone === "success" ? CircleCheck : Info;
        return (
          <div
            key={t.id}
            className={cn(
              "toast-in pointer-events-auto flex gap-3 rounded-xl border p-3 shadow-[0_20px_40px_-20px_rgba(120,70,30,0.5)] backdrop-blur-md",
              t.tone === "danger" && "border-coral-500/40 bg-coral-950/80",
              t.tone === "success" && "border-lilac-500/40 bg-lilac-950/80",
              t.tone === "info" && "border-blush-500/30 bg-ink-900/90",
            )}
          >
            <Icon
              className={cn(
                "mt-0.5 h-5 w-5 shrink-0",
                t.tone === "danger" ? "animate-pulse text-coral-400" : t.tone === "success" ? "text-lilac-400" : "text-blush-400",
              )}
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink-100">{t.title}</p>
              {t.body && <p className="mt-0.5 text-xs text-ink-300/80">{t.body}</p>}
              {t.incidentId && (
                <button
                  onClick={() => {
                    socStore.select(t.incidentId!);
                    socStore.dismissToast(t.id);
                    router.push("/investigation");
                  }}
                  className="mt-2 inline-flex items-center gap-1 rounded-md bg-coral-500/20 px-2 py-1 text-xs font-semibold text-coral-200 ring-1 ring-coral-500/40 hover:bg-coral-500/30"
                >
                  Investigate attack chain <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>
            <button onClick={() => socStore.dismissToast(t.id)} className="self-start text-ink-500 hover:text-ink-200" aria-label="Dismiss">
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
