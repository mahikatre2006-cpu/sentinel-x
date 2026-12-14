"use client";

import { useSyncExternalStore } from "react";
import { socStore, type SocState } from "./store";

export function useSoc(): SocState {
  return useSyncExternalStore(socStore.subscribe, socStore.getState, socStore.getServerState);
}

export { socStore };
