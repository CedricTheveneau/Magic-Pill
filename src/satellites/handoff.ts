"use client"
// The page's actions on their way between their own pill and the host, as
// `actionsStyle` changes: one side waits for the other, so they never show
// twice, nor the host jump. "in": their own pill is going back into the host
// (the host shows them once it's in); "out": they're leaving the host (their
// own pill comes out of it once they've gone). "side": in the pill, they're
// folding away from one of its places to open in the other.
import { useSyncExternalStore } from "react";

import type { PillStore } from "../store/store";

export type Handoff = "in" | "out" | "side" | undefined;

interface Entry {
  value: Handoff;
  listeners: Set<() => void>;
}

const entries = new WeakMap<PillStore, Entry>();

const entryOf = (store: PillStore): Entry => {
  let entry = entries.get(store);
  if (!entry) {
    entry = { value: undefined, listeners: new Set() };
    entries.set(store, entry);
  }
  return entry;
};

export function setHandoff(store: PillStore, value: Handoff) {
  const entry = entryOf(store);
  if (entry.value === value) return;
  entry.value = value;
  for (const listener of entry.listeners) listener();
}

export const getHandoff = (store: PillStore): Handoff => entryOf(store).value;

/** The host's handoff, as it changes. */
export function useHandoff(store: PillStore): Handoff {
  const entry = entryOf(store);
  return useSyncExternalStore(
    (listener) => {
      entry.listeners.add(listener);
      return () => entry.listeners.delete(listener);
    },
    () => entry.value,
    () => undefined,
  );
}
