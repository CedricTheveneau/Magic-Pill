"use client"
import { useEffect, useState, type FocusEvent, type PointerEvent, type RefObject } from "react";

import type { PillPresence } from "../Pill/types";
import { getInputModality } from "../utils/inputModality";

/**
 * Pauses a notification while it's pointed at or has the keyboard focus. The
 * handlers go on the pill that shows it.
 */
export function usePause(rootRef: RefObject<HTMLElement | null>, presence: PillPresence) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    // An inert pill loses focus without always firing blur
    if (presence === "hidden") {
      setHovered(false);
      setFocused(false);
    }
  }, [presence]);
  // Content that leaves takes the focus with it (a base layer's action that
  // notifies, a form that closes), and React hears no blur for an element it
  // removes itself: without this, the pill would stay paused
  useEffect(() => {
    const root = rootRef.current;
    if (!focused || !root) return;
    const update = () => {
      if (!root.contains(document.activeElement)) setFocused(false);
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [rootRef, focused]);

  const handlers = {
    onPointerEnter: (event: PointerEvent<HTMLDivElement>) => {
      // A mouse or a pen: a tap also "enters" the pill, and on mobile the
      // matching leave only comes with the next tap elsewhere
      if (event.pointerType !== "touch") setHovered(true);
    },
    onPointerLeave: () => setHovered(false),
    onFocus: () => {
      // Keyboard focus only: after a tap (e.g. closing the panel gives the
      // focus back to its trigger), the focus would keep the pill forever
      if (getInputModality() === "keyboard") setFocused(true);
    },
    onBlur: (event: FocusEvent<HTMLDivElement>) => {
      // Focus moving between elements inside the pill keeps it paused
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
    },
  };
  return { active: hovered || focused, handlers };
}

/** Whether the tab is in the background: the countdown waits. */
export function useDocumentHidden(): boolean {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const update = () => setHidden(document.visibilityState === "hidden");
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return hidden;
}
