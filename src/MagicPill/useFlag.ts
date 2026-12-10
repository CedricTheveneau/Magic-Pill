"use client"
import { useRef, useState, type RefObject } from "react";

import { playSplit } from "../Pill/goo";
import { canAnimate, slideFrom } from "../utils/motion";
import { useIsomorphicLayoutEffect } from "../utils/react";
import { isOpen, readTimings, type Scene, type SwapMode } from "./choreography";
import { flagStyle, measureFlagSpot, type FlagSpot } from "./flag";
import { useChoreography } from "./useChoreography";

/**
 * A sidebar's flag: a notification in a pill of its own (`flagRef`), beside
 * it. Where it goes is measured as it comes out, and again for each
 * notification, which may be about another section: it travels there.
 */
export function useFlag(sidebarRef: RefObject<HTMLElement | null>, flagRef: RefObject<HTMLElement | null>, target: Scene, swap: SwapMode) {
  const [spot, setSpot] = useState<FlagSpot>({ shift: 0 });
  // Where it was before it moves
  const from = useRef<DOMRect | null>(null);
  const leaveFromHere = () => {
    if (flagRef.current) from.current = flagRef.current.getBoundingClientRect();
  };
  const choreography = useChoreography(flagRef, target, {
    // From one notification to the next, it slides, as a host does
    swapMode: () => (swap === "never" ? "never" : "queue"),
    beforeApply: (shown, next) => {
      if (next.scene.kind !== "notification" || next.scene === shown.scene || !sidebarRef.current) return;
      if (isOpen(shown.presence)) leaveFromHere();
      setSpot(measureFlagSpot(sidebarRef.current, next.scene.item.input.at));
    },
  });
  const { presence } = choreography.displayed;
  // Centred on its section, or in the middle while its panel is open
  const y = presence === "panel" ? undefined : spot.y;

  useIsomorphicLayoutEffect(() => {
    const before = from.current;
    from.current = null;
    const flag = flagRef.current;
    if (!before || !flag || !canAnimate(flag)) return;
    const { top, height } = flag.getBoundingClientRect();
    const shift = before.top + before.height / 2 - (top + height / 2);
    if (Math.abs(shift) < 1) return;
    const { fade, change } = readTimings(flag);
    slideFrom(flag, { x: 0, y: shift }, { duration: fade + change });
  }, [spot, y]);

  // Out of the sidebar's edge as a droplet, and back into it once it has closed
  // to a circle (Pill/goo.ts). Its enter and exit are the split's and the join's
  // durations (styles.css)
  const last = useRef(presence);
  useIsomorphicLayoutEffect(() => {
    const previous = last.current;
    last.current = presence;
    const sidebar = sidebarRef.current;
    const flag = flagRef.current;
    if (!sidebar || !flag || previous === presence) return;
    const { enter, fade, change, exit } = readTimings(flag);
    if (previous === "hidden" && presence === "rest") playSplit(sidebar, flag, "split", { delay: 0, duration: enter });
    else if (presence === "hidden") playSplit(sidebar, flag, "join", { delay: fade + change, duration: exit });
  }, [presence]);

  return { ...choreography, leaveFromHere, style: flagStyle({ shift: spot.shift, y }) };
}
