// The page's actions in a pill of their own: out of the host and back into it
// as a circle, turning across the pill or back, resizing for another list.
import type { Box } from "../Pill/droplet";
import { MOVE } from "../Pill/move";
import { MORPH } from "../Pill/size";
import { EASING, UNBOUND, animate, canAnimate, cancel, slideFrom, type Offset } from "../utils/motion";
import { readTimings } from "../utils/timing";
import { circleSpot, closeToCircle, closingTime, drawnAsCircle, openFromCircle, type Level } from "./circle";
import { dropIn, dropOut } from "./drop";
import { setHandoff } from "./handoff";
import { isBottom, isFarEdge, place, placedAt } from "./hostBox";
import { SHIFT } from "./measure";
import { MARGIN, alongEdge, between, changesSpot, isMove, isOut, outOfHost, slideAlong, tuckIn, type Controls, type Pass, type Step, type Track } from "./pass";
import type { ActionsStyle } from "./types";

/** The page's actions held at the size they had while they go into the host (another list laid out already) */
const HOLD_SIZE = "mp-satellite-hold";

export interface ActionsTrack extends Track {
  /** Switched into the pill: their own pill, if it was out, stays until it's in */
  goingIn?: boolean;
  /**
   * Turning across (or back): closing to a circle where they are, turned while a circle, sliding to
   * their new spot, then opening there the other way
   */
  turn?: "closing" | "turned" | "sliding";
}

const sideOf = (spot: string) => spot.split(" ")[0];
const size = ({ width, height }: { width: number; height: number }) => ({ width: `${width}px`, height: `${height}px` });

/** The screen's edge the host is against: they close to a circle at its level. */
const levelOf = ({ placement, vertical }: Pass): Level => (vertical ? (placement === "right" ? "right" : "left") : isBottom(placement) ? "bottom" : "top");

/**
 * Into the host as a circle: their content fades, they close to a circle at the host's level, then it
 * goes in (circle.ts). Returns how long that takes.
 */
function closeIn(pass: Pass, element: HTMLElement, width: number, height: number): number {
  const timings = readTimings(element);
  const level = levelOf(pass);
  const closing = closingTime(timings);
  dropIn(pass.root, element, { delay: closing, duration: timings.exit, spot: circleSpot(level) });
  closeToCircle(element, width, height, timings.exit, level, timings);
  return closing + timings.exit;
}

/** Out of the host as a circle, then opening to their pill, then their content showing (circle.ts). */
function openOut(step: Step, element: HTMLElement) {
  const level = levelOf(step);
  const timings = readTimings(element);
  // At their size as they are now: turned while they were in, they don't grow from their old shape
  cancel(element, MORPH, true);
  cancel(element, MOVE);
  dropOut(step.root, element, { duration: timings.enter, ...outOfHost(step), spot: circleSpot(level) });
  openFromCircle(element, timings, timings.enter, level);
}

/**
 * Whether their edge facing the host is their far one: an action's label opening grows away from the
 * host. In a row of their own above or below it, the end lined up with the host's.
 */
function facesForward({ root, vertical, spots }: Step, box: Box): boolean {
  const length = vertical ? root.offsetHeight : root.offsetWidth;
  const start = spots.centre - length / 2;
  const end = start + length;
  const boxStart = vertical ? box.top : box.left;
  const boxEnd = boxStart + (vertical ? box.height : box.width);
  const acrossHost = boxEnd > start + 0.5 && boxStart < end - 0.5;
  return acrossHost ? Math.abs(boxEnd - end) < Math.abs(boxStart - start) : spots.along(box) < spots.centre;
}

export function createActionsMoves(track: ActionsTrack, { refresh, setAcross, setWheelLength }: Controls) {
  /** Where they were placed last, at which size, and where they were when they started closing to turn */
  let placed: Box | undefined;
  let turnFrom: Box | undefined;
  let style: ActionsStyle | undefined;

  /**
   * Turning on the same side: to a circle at the pill's level, the host and the others waiting
   * meanwhile; turned once it's a circle, then placed (it slides there) and opened.
   */
  function turnInPlace(element: HTMLElement, across: boolean) {
    const { fade, change } = readTimings(element);
    const { offsetWidth: width, offsetHeight: height } = element;
    // Where they were, at the size they had: another list that makes them turn is laid out already
    turnFrom = placed ?? { left: 0, top: 0, ...placedAt(element, height), width, height };
    track.turn = "closing";
    track.rejoining = true;
    refresh();
    setTimeout(() => {
      track.rejoining = false;
      // Their spot is the turned one now: nothing to go back into the host for
      track.spot = undefined;
      track.turn = "turned";
      setAcross(across);
      refresh();
    }, fade + change + MARGIN);
  }

  /** Changing sides: back into the host as a circle, then out again on the new side (turned if they turn too). */
  function changeSide(step: Step, element: HTMLElement, across: boolean) {
    // At the size they had: another list that sends them to the other side is laid out already
    const { width, height } = placed ?? { width: element.offsetWidth, height: element.offsetHeight };
    const held = { ...size({ width, height }), ...UNBOUND };
    const hold = placed && canAnimate(element) ? animate(element, [held, held], { id: HOLD_SIZE, duration: 60_000, fill: "forwards" }) : undefined;
    track.rejoining = true;
    const lasts = closeIn(step, element, width, height);
    setTimeout(() => {
      track.rejoining = false;
      hold?.cancel();
      track.presence = "hidden";
      track.spot = undefined;
      setAcross(across);
      refresh();
    }, lasts + MARGIN);
  }

  /**
   * Closing to turn, as their size animates: towards their middle along the pill, and across it
   * against the screen's edge, where the pill is (a column next to a bottom pill closes down to its level).
   */
  function followTurn({ placement, vertical }: Step, element: HTMLElement, from: Box) {
    const { offsetWidth: width, offsetHeight: height } = element;
    const middle = { left: from.left + (from.width - width) / 2, top: from.top + (from.height - height) / 2 };
    const edge = isFarEdge(placement) ? { left: from.left + from.width - width, top: from.top + from.height - height } : from;
    // Turned, they slide to their spot from there
    placed = { left: vertical ? edge.left : middle.left, top: vertical ? middle.top : edge.top, width, height };
    place(element, placed, isBottom(placement));
  }

  /** Turned, a circle: it slides to its spot, then opens there. */
  function slideTurned({ moving, timings }: Step, element: HTMLElement, from?: Offset) {
    const open = () => {
      track.turn = undefined;
      refresh();
    };
    if (!moving || !from || !isMove(from)) return open();
    slideFrom(element, from, { id: SHIFT, duration: timings.change });
    track.turn = "sliding";
    setTimeout(open, timings.change);
  }

  function placeActions(step: Step, element: HTMLElement, box: Box) {
    const { animate, placement, vertical, spots } = step;
    const byBottom = isBottom(placement);
    const last = placed;
    // As a circle, they're drawn at its size: their size is the plan's then
    const circle = drawnAsCircle(element);
    const width = (!circle && element.offsetWidth) || box.width;
    const height = (!circle && element.offsetHeight) || box.height;
    const from = placedAt(element, last?.height ?? height);
    const before = facesForward(step, box);
    // By the edge that faces the host, and across it by the screen's edge, where the pill is: a column
    // next to a bottom pill grows up from its level as actions come
    const boxAt = ({ width, height }: { width: number; height: number }): Box => {
      const far = { left: box.left + box.width - width, top: box.top + box.height - height };
      const along = before ? far : box;
      const across = isFarEdge(placement) ? far : box;
      return { left: vertical ? across.left : along.left, top: vertical ? along.top : across.top, width, height };
    };
    const at = boxAt({ width, height });
    place(element, at, byBottom);
    track.spot = spots.of(box);
    placed = at;
    if (track.turn === "sliding") return; // it opens once there
    if (animate && track.turn === "turned") return slideTurned(step, element, from && between(from, at));
    if (animate && !isOut(track)) return openOut(step, element);
    if (!step.moving || !isOut(track) || !from) return;

    // Another list of actions, same spot: their own size changed, and their edge facing the host moved only
    // as the host did. They go with it, resizing as they slide; another satellite coming or going moves
    // them by their whole box
    const facing = (at: Box) => (vertical ? at.top + (before ? at.height : 0) : at.left + (before ? at.width : 0));
    const resized = last && (Math.abs(last.width - width) > 0.5 || Math.abs(last.height - height) > 0.5);
    if (!resized || Math.abs(facing(at) - facing(last) - step.hostMoves) > 1) return slideAlong(step, element, between(from, at), at);
    element.animate([size(last), size(at)], { id: SHIFT, duration: step.glide, easing: EASING });
    // From the first frame at the size they start from, by that edge
    place(element, boxAt(last), byBottom);
    slideAlong(step, element, alongEdge(facing(last) - facing(at), vertical), at);
  }

  /** Back into the host: none left on the page, switched into the pill, or going in for a panel. */
  function takeIn(step: Step, element: HTMLElement, switched: boolean) {
    const { store, actionsStyle } = step.shown.host;
    if (switched && actionsStyle === "inside" && track.goingIn) {
      // The pill shows them once they're in (handoff.ts)
      setHandoff(store, "in");
      const lasts = closeIn(step, element, element.offsetWidth, element.offsetHeight);
      setTimeout(() => {
        track.goingIn = false;
        setHandoff(store, undefined);
        refresh();
      }, lasts + MARGIN);
    } else if (step.shown.tucked) {
      tuckIn(step, element);
    } else {
      closeIn(step, element, element.offsetWidth, element.offsetHeight);
      // In from now on, even while the others hold their places: each pass would play it again
      track.presence = "hidden";
    }
    track.spot = undefined;
  }

  /** Their place in this pass. `wheel`: one action's length, and what each next one adds, if they were measured. */
  return function arrangeActions(step: Step, wheel?: { action: number; step: number }) {
    const { shown, animate, atomOut, reduced, plan } = step;
    const { actionsStyle } = shown.host;
    const switched = style !== undefined && style !== actionsStyle;
    if (animate) style = actionsStyle;
    const element = shown.atom.current;
    if (!element) return;
    const { actionsAcross, actionsShown, boxes } = plan.layout;
    const box = boxes.actions as Box | undefined;
    const wasOut = isOut(track);
    // Turning across: placed (and coming out) on the next pass, once they've turned
    const settled = actionsAcross === shown.across;
    const moved = changesSpot(track, step.spots, box);
    if (animate && atomOut && !track.rejoining && !step.spotsHeld && (!settled || moved)) {
      const sideChanged = moved && sideOf(track.spot!) !== sideOf(step.spots.of(box!));
      if (track.presence !== "compact" || reduced) {
        // (after a render only, never while following the host as it resizes: no back and forth)
        if (!settled) setAcross(actionsAcross);
      } else if (!settled && !sideChanged) turnInPlace(element, actionsAcross);
      else changeSide(step, element, actionsAcross);
    }
    if (track.turn === "closing" && turnFrom) followTurn(step, element, turnFrom);
    if (animate && atomOut && wheel) {
      // With a wheel, short of room: their row cut short to what shows
      const length = actionsShown !== undefined ? wheel.action + (actionsShown - 1) * wheel.step : undefined;
      if (length !== shown.wheelLength) setWheelLength(length);
    }
    const waits = track.rejoining || step.holding || step.joining || track.turn === "closing";
    // (not to a new spot in a pass following a resize: through the host, once it has settled)
    if (box && atomOut && settled && !waits && (animate || !moved)) placeActions(step, element, box);
    else if (animate && !atomOut && wasOut) takeIn(step, element, switched);
    if (animate && !track.rejoining && !step.holding && (settled || !atomOut)) track.presence = shown.actionsPresence;
  };
}
