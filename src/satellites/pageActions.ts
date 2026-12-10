"use client"
// The current page's actions (beta): one or more actions next to the pill, set
// by the page that shows.
import { useEffect, useSyncExternalStore } from "react";

import { getStore, type PillActionItem } from "../store/store";
import type { SatelliteHost } from "./types";

/**
 * Sets the current page's actions while the calling component is mounted:
 * call it in a page, and they show next to the pill there, and go when the
 * page goes. `null` or none: no actions. Give a stable array (a constant or
 * `useMemo`), or they're set again at every render.
 */
export function usePillActions(items: readonly PillActionItem[] | null, options: { pill?: string } = {}): void {
  const store = getStore(options.pill ?? "main");
  useEffect(() => {
    store.setActions(items);
    // Only if they're still this page's: the next page may have set its own already
    return () => {
      if (store.getActions() === items) store.setActions(null);
    };
  }, [store, items]);
}

/** The host's page actions, as they change. */
export function useHostActions({ store }: SatelliteHost): readonly PillActionItem[] | null {
  return useSyncExternalStore(store.subscribe, store.getActions, () => null);
}
