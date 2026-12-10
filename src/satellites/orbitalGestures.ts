"use client"
// What opens an electron's orbitals (a long press, hovering, a tap, the
// keyboard), and what a pointer does once they're out: sliding to one, turning
// the wheel, leaving them.
import { useEffect } from "react";

import type { Ring } from "./ring";
import type { SatelliteHost } from "./types";

/** What opened them */
export type How = "hover" | "press" | "tap" | "key";

/** The orbitals, as the gestures see them: as of the last render. */
export interface RingActions {
  isOpen: boolean;
  hot: number;
  setHot: (index: number) => void;
  open: (how: How) => void;
  /** `quick`: with no time for their way back (their electron goes) */
  close: (quick?: boolean) => void;
}

interface Options {
  ring: Ring;
  api: { current: RingActions };
  /** What the electron's circle holds: its link or its button */
  getLink: () => HTMLElement | null | undefined;
}

/** A press that moved this far (px) isn't a long press anymore; a drag, that the wheel turns with */
const MOVED = 12;
const DRAGGED = 6;
/** How long a pointer that left them takes to close them, and how far it has to be (px) */
const LEAVING = 220;
const FAR = 26;
/** The wheel snaps once the mouse wheel has stopped for this long (ms), and turns by one orbital for this many px */
const WHEEL_SETTLES = 160;
const WHEEL_STEP = 90;

/** The arrow pointing away from the screen's edge, by the host's placement */
const AWAY_KEY: Record<string, string> = { bottom: "ArrowUp", top: "ArrowDown", left: "ArrowRight", right: "ArrowLeft" };

const swallow = (event: Event) => {
  event.preventDefault();
  event.stopPropagation();
};

/** The electron: a long press, hovering it, a tap, the keyboard. */
export function useOpening({ ring, api, getLink }: Options, host: SatelliteHost, enabled: boolean, id: string) {
  const { orbitalsOpenOn, placement } = host;
  useEffect(() => {
    const link = getLink();
    if (!link || !enabled) return;
    link.setAttribute("aria-haspopup", "menu");
    /** `already`: they were open as it started (they stay open after an action) */
    let press: { x: number; y: number; opened: boolean; already: boolean; moved: boolean; timer?: ReturnType<typeof setTimeout> } | null = null;
    let hoverTimer: ReturnType<typeof setTimeout> | undefined;
    let swallowClick = false;
    const capture = (pointerId: number) => {
      try {
        link.setPointerCapture(pointerId);
      } catch {
        // Released already
      }
    };
    const listening = new AbortController();
    const on = <K extends keyof HTMLElementEventMap>(type: K, listener: (event: HTMLElementEventMap[K]) => void) =>
      link.addEventListener(type, listener, { signal: listening.signal });

    on("pointerdown", (event) => {
      if (event.button !== 0) return;
      clearTimeout(hoverTimer);
      const already = api.current.isOpen;
      const started = (press = { x: event.clientX, y: event.clientY, opened: already, already, moved: false });
      // Already open: no need to wait, the slide starts at once
      if (already) return capture(event.pointerId);
      press.timer = setTimeout(() => {
        if (press !== started || press.moved) return;
        press.opened = true;
        if (!api.current.isOpen) api.current.open("press");
        capture(event.pointerId);
      }, ring.settings().longPress);
    });
    on("pointermove", (event) => {
      if (!press) return;
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > MOVED) {
        if (!press.opened) clearTimeout(press.timer);
        press.moved = true;
      }
      const hot = press.opened ? ring.at(event.clientX, event.clientY) : undefined;
      if (hot !== undefined) api.current.setHot(hot);
    });
    on("pointerup", () => {
      if (!press) return;
      clearTimeout(press.timer);
      const { opened, already, moved } = press;
      press = null;
      const { hot, setHot } = api.current;
      // They were open, and it didn't slide onto one: a plain tap (it goes back)
      if (!opened || (already && !moved && hot < 0)) return;
      // A long press: no tap after it. Released on an orbital: it runs; on none: they stay open
      swallowClick = true;
      ring.pills.get(hot)?.querySelector<HTMLElement>('[data-mp="orbital"]')?.click();
      setHot(-1);
    });
    on("pointercancel", () => {
      clearTimeout(press?.timer);
      press = null;
    });
    on("click", (event) => {
      const { isOpen, open, close } = api.current;
      if (swallowClick) {
        swallowClick = false;
        swallow(event);
      } else if (orbitalsOpenOn === "tap") {
        // A tap opens them (Enter too, focusing the first); the first one goes back
        swallow(event);
        if (isOpen) close();
        else open(event.detail === 0 ? "key" : "tap");
      } else if (isOpen) close(true);
    });
    on("pointerenter", (event) => {
      if (event.pointerType !== "mouse" || orbitalsOpenOn !== "press-hover" || press) return;
      hoverTimer = setTimeout(() => {
        if (!press && !api.current.isOpen) api.current.open("hover");
      }, ring.settings().hoverDelay);
    });
    on("pointerleave", () => clearTimeout(hoverTimer));
    on("keydown", (event) => {
      const { key } = event;
      if (key === AWAY_KEY[placement.split("-")[0]] || key === "ContextMenu" || (key === "F10" && event.shiftKey)) {
        event.preventDefault();
        api.current.open("key");
      } else if (key === "Escape" && api.current.isOpen) {
        event.preventDefault();
        api.current.close();
      }
    });
    on("contextmenu", (event) => event.preventDefault());
    return () => {
      clearTimeout(hoverTimer);
      clearTimeout(press?.timer);
      link.removeAttribute("aria-haspopup");
      listening.abort();
    };
  }, [enabled, orbitalsOpenOn, placement, id]);
}

/** Another electron opened its orbitals: these close */
const OPENED = "mp-orbitals-open";
export const announceOpening = (id: string) => window.dispatchEvent(new CustomEvent(OPENED, { detail: id }));

/**
 * Once they're out: a tap away closes them; a mouse leaving them too, if hovering opened them; the
 * mouse wheel, or a drag along the arc, turns the wheel.
 */
export function useTurning({ ring, api, getLink }: Options, open: { how: How } | null, id: string) {
  useEffect(() => {
    const link = getLink();
    link?.setAttribute("aria-expanded", String(!!open));
    if (!open) return;
    const holds = (elements: Iterable<HTMLElement | null | undefined>, target: EventTarget | null) =>
      target instanceof Node && [...elements].some((element) => element?.contains(target));
    const isInside = (target: EventTarget | null) => holds([...ring.pills.values(), ...Object.values(ring.marks), ring.track, link], target);
    let leaving: ReturnType<typeof setTimeout> | undefined;
    let settling: ReturnType<typeof setTimeout> | undefined;
    let drag: { angle: number; turn: number; x: number; y: number; moved: boolean; onTrack: boolean } | null = null;
    const listening = new AbortController();
    const on = <K extends keyof DocumentEventMap>(type: K, listener: (event: DocumentEventMap[K]) => void, options?: AddEventListenerOptions) =>
      document.addEventListener(type, listener, { ...options, signal: listening.signal });

    on(
      "pointerdown",
      (event) => {
        if (!isInside(event.target)) api.current.close();
      },
      { capture: true },
    );
    on("pointermove", (event) => {
      if (open.how !== "hover" || !ring.isPlanned() || ring.isWheel()) return;
      const far = ring.outside(event.clientX, event.clientY) > ring.settings().size / 2 + FAR;
      if (far) leaving ??= setTimeout(() => api.current.close(), LEAVING);
      else {
        clearTimeout(leaving);
        leaving = undefined;
      }
    });
    on(
      "wheel",
      (event) => {
        const near = () => ring.outside(event.clientX, event.clientY) <= ring.settings().size;
        if (!ring.isWheel() || !(isInside(event.target) || near())) return;
        event.preventDefault();
        ring.turnTo(ring.turned() + (event.deltaY + event.deltaX) / WHEEL_STEP);
        clearTimeout(settling);
        settling = setTimeout(ring.snap, WHEEL_SETTLES);
      },
      { passive: false },
    );
    on("pointerdown", ({ target, button, clientX: x, clientY: y }) => {
      if (!ring.isWheel() || button !== 0) return;
      // From one of them, or from anywhere on the track (between them, a little outside: a finger's
      // reach, not an orbital's)
      const onTrack = !!holds([ring.track], target);
      if (onTrack || holds(ring.pills.values(), target)) drag = { angle: ring.angleOf(x, y), turn: ring.turned(), x, y, moved: false, onTrack };
    });
    on("pointermove", ({ clientX: x, clientY: y }) => {
      if (!drag || (!drag.moved && Math.hypot(x - drag.x, y - drag.y) <= DRAGGED)) return;
      drag.moved = true;
      ring.turnTo(drag.turn + ring.turnBetween(drag.angle, ring.angleOf(x, y)));
    });
    on("pointerup", () => {
      if (!drag) return;
      const { moved, onTrack } = drag;
      drag = null;
      // A tap on the track, not a turn: outside the orbitals, they close
      if (!moved) return onTrack ? api.current.close() : undefined;
      ring.snap();
      // A drag isn't a tap: the orbital it started on doesn't run
      document.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => document.removeEventListener("click", swallow, { capture: true }), 0);
    });
    window.addEventListener(
      OPENED,
      (event) => {
        if ((event as CustomEvent).detail !== id) api.current.close(true);
      },
      { signal: listening.signal },
    );
    return () => {
      clearTimeout(leaving);
      clearTimeout(settling);
      listening.abort();
    };
  }, [open, id]);
}
