"use client"
import { useCallback, useRef, useState } from "react";

import type { PillPresence } from "../Pill/types";
import { useIsomorphicLayoutEffect } from "../utils/react";

/**
 * A panel opening while the satellites have to go into the pill for it (no
 * room for them beside it): the pill keeps what it shows until they're in,
 * then opens its panel as it always does. "pending": asked for, the satellites
 * deciding in this pass (their layout effect runs before the host's);
 * "waiting": they're going in; "open": shown. Off without satellites.
 */
export function usePanelGate(presence: PillPresence, enabled: boolean): { presence: PillPresence; holdPanel: (hold: boolean) => void } {
  const wantsPanel = presence === "panel";
  const [gate, setGate] = useState<"closed" | "pending" | "waiting" | "open">(wantsPanel ? "open" : "closed");
  if (enabled && wantsPanel && gate === "closed") setGate("pending");
  if (!wantsPanel && gate !== "closed") setGate("closed");
  const held = useRef(false);
  const holdPanel = useCallback((hold: boolean) => {
    held.current = hold;
    if (!hold) setGate((gate) => (gate === "closed" ? gate : "open"));
  }, []);
  useIsomorphicLayoutEffect(() => {
    if (gate === "pending") setGate(held.current ? "waiting" : "open");
  }, [gate]);
  // What the pill shows meanwhile: what it showed before the panel was asked for
  const before = useRef<PillPresence>(wantsPanel ? "compact" : presence);
  const shown = enabled && wantsPanel && gate !== "open" ? before.current : presence;
  useIsomorphicLayoutEffect(() => {
    if (shown !== "panel") before.current = shown;
  }, [shown]);
  return { presence: shown, holdPanel };
}
