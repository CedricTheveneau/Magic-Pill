// The host, as its satellites move it: along its edge to keep the group where
// its placement says, and shorter to leave them their room.
import type { PillPlacement } from "../Pill/types";
import { EASING, slideFrom } from "../utils/motion";
import { readTimings } from "../utils/timing";
import { closingTime } from "./circle";
import { setHandoff } from "./handoff";
import { SHIFT } from "./measure";
import { MARGIN, alongEdge, isMove, type Pass, type Step } from "./pass";
import type { SatelliteHost } from "./types";

/** The room the satellites take beside a horizontal host: as planned, then as it's given (it caps the host's length) */
const PLANNED_ROOM = "--_mp-room-x";
const ROOM = "--_mp-shift-x";

const setRoom = ({ style }: HTMLElement, name: string, reserve: number) => {
  if (reserve) style.setProperty(name, `${reserve}px`);
  else style.removeProperty(name);
};

/** `follow`: a pass that follows the host, with nothing decided again. */
export function createHostMoves(follow: () => void) {
  /** What the host was given */
  let given: { shift: number; reserve: number; vertical: boolean; placement?: PillPlacement } = { shift: 0, reserve: 0, vertical: false };
  /** Since when their room waits for the host's label to fold */
  let foldingSince: number | undefined;
  /** The panel waits for them to be in before it opens */
  let panelHeld = false;

  /** How far the host is from where a shift puts it, on both axes (it may have been a sidebar before). */
  const offsetFrom = (shift: number, vertical: boolean) => {
    const was = alongEdge(given.shift, given.vertical);
    const to = alongEdge(shift, vertical);
    return { x: was.x - to.x, y: was.y - to.y };
  };

  function shiftHost(step: Step) {
    const { root, vertical, moving, glide } = step;
    const { shift } = step.trip.layout;
    const from = offsetFrom(shift, vertical);
    if (!isMove(from)) return;
    const to = alongEdge(shift, vertical);
    if (shift) root.style.setProperty("translate", `${to.x}px ${to.y}px`);
    else root.style.removeProperty("translate");
    if (!moving) return;
    if (!step.shown.comingOut) {
      step.slide = { ...from, duration: glide };
      slideFrom(root, from, { id: SHIFT, duration: glide });
      return;
    }
    // Its actions fold away in it as they come out of it: it slides in step with that fold (still
    // while their content fades, then as they shrink), so its far edge stays where it is
    const { fade, change } = readTimings(root);
    const duration = fade + change;
    step.slide = { ...from, duration };
    const start = `${from.x}px ${from.y}px`;
    root.animate([{ translate: start }, { translate: start, offset: fade / (duration || 1) }, { translate: "0px 0px" }], {
      id: SHIFT,
      duration,
      easing: EASING,
      composite: "add",
    });
  }

  function giveRoom(step: Step, reserve: number) {
    const { root, placement, input, plan, timings } = step;
    // The room they'll take, at once: the navbar folds its label for it (PillNavbar/room.ts)
    setRoom(root, PLANNED_ROOM, reserve);
    const room = root.style.getPropertyValue(ROOM);
    // The room itself caps the host's length: while its label folds for it, the host is still longer,
    // and the cap would cut it short at once. It waits until the host is short enough, or the fold's
    // time (a centred host: elsewhere it also moves the host)
    const folding =
      reserve > (Number.parseFloat(room) || 0) &&
      plan.folds &&
      (placement === "top" || placement === "bottom") &&
      root.offsetWidth > input.viewport.width - input.offset * 2 - reserve + 0.5;
    const foldTime = timings.change * 2;
    const now = performance.now();
    if (!folding) foldingSince = undefined;
    else if (foldingSince === undefined) {
      foldingSince = now;
      setTimeout(follow, foldTime + MARGIN);
    }
    const waits = foldingSince !== undefined && now - foldingSince < foldTime;
    if (reserve) {
      // (set again if it went: the zone clears it as the host changes placement)
      if (!waits && room !== `${reserve}px`) setRoom(root, ROOM, reserve);
    } else if (given.reserve && room === `${given.reserve}px`) takeRoomBack(step);
  }

  function takeRoomBack({ root, shown: { host }, moving, timings }: Step) {
    const before = root.offsetWidth;
    setRoom(root, ROOM, 0);
    const after = root.offsetWidth;
    if (panelHeld) {
      // They're in: the panel opens now, into the room they freed
      panelHeld = false;
      host.holdPanel?.(false);
    } else if (moving && host.panel && Math.abs(after - before) > 0.5) {
      // An open panel would take the room at once (its max size): it grows into it as the group re-centres
      root.animate([{ inlineSize: `${before}px` }, { inlineSize: `${after}px` }], { id: SHIFT, duration: timings.change, easing: EASING });
    }
  }

  return {
    /** How far it moves along its edge to its planned shift. */
    toMove: (shift: number, vertical: boolean) => {
      const from = offsetFrom(shift, vertical);
      return -(vertical ? from.y : from.x);
    },

    move(step: Step) {
      const { animate, placement, vertical } = step;
      // At a new placement, the first pass that moves it is one that animates (a pass following a
      // resize, at once, may come first: the host would jump there)
      const arriving = !animate && given.placement !== undefined && given.placement !== placement;
      if (!step.holding && !step.joining && !arriving) {
        shiftHost(step);
        // Only beside a horizontal host: on a side, the property is the ladder's (Pill/zone.ts)
        const reserve = vertical ? 0 : step.trip.layout.reserve;
        giveRoom(step, reserve);
        given = { shift: step.trip.layout.shift, reserve, vertical, placement };
      }
      step.shift = given.shift;
    },

    /** They go into the pill for its panel, which waits for them to be in before it opens. */
    holdPanel({ root, animate, reduced, shown }: Pass) {
      const { holdPanel } = shown.host;
      if (!animate || reduced || !holdPanel || panelHeld) return;
      panelHeld = true;
      holdPanel(true);
      // It opens as their room goes (takeRoomBack), or at the latest once they've had the time to go in
      const timings = readTimings(root);
      setTimeout(() => {
        if (!panelHeld) return;
        panelHeld = false;
        holdPanel(false);
      }, closingTime(timings) + timings.exit + 200);
    },

    panelClosed: () => {
      panelHeld = false;
    },

    /** The layer goes: the host gets its own spot back, and their room (on a side, it's the ladder's). */
    clear(root: HTMLElement, { store }: SatelliteHost) {
      root.style.removeProperty("translate");
      if (given.reserve && root.style.getPropertyValue(ROOM) === `${given.reserve}px`) setRoom(root, ROOM, 0);
      setRoom(root, PLANNED_ROOM, 0);
      setHandoff(store, undefined);
      given = { shift: 0, reserve: 0, vertical: false };
    },
  };
}
