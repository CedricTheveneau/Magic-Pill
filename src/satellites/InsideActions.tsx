"use client"
// The page's actions in the pill itself (`actionsStyle="inside"`), after a
// divider. They open out of nothing as they come, and fold away before they go.
import { useRef, useState } from "react";

import { PillDivider } from "../Pill/parts";
import { EASING, animate, canAnimate, cancel } from "../utils/motion";
import { pillOf } from "../utils/page";
import { useIsomorphicLayoutEffect } from "../utils/react";
import { readTimings } from "../utils/timing";
import { ActionList } from "./ActionList";
import { getHandoff, setHandoff, useFrameAfter, useHandoff } from "./handoff";
import { INSIDE, slideInStep } from "./measure";
import { useHostActions } from "./pageActions";
import type { SatelliteHost } from "./types";

/** Their row and its divider, in the pill. */
interface Parts {
  pill: HTMLElement;
  list: HTMLElement;
  line: HTMLElement;
}

/** Both parts as they are with nothing of them left (no length, no gap on either side of the divider), and at their length. */
function sizesOf({ pill, list, line }: Parts) {
  const vertical = pill.dataset.orientation === "vertical";
  const size = vertical ? "height" : "width";
  const [start, end] = vertical ? ["marginBlockStart", "marginBlockEnd"] : ["marginInlineStart", "marginInlineEnd"];
  const style = getComputedStyle(pill);
  const gap = `${-(Number.parseFloat(vertical ? style.rowGap : style.columnGap) || 0)}px`;
  const lengthOf = (element: HTMLElement) => `${vertical ? element.offsetHeight : element.offsetWidth}px`;
  return {
    closed: { list: { opacity: 0, [size]: "0px" }, line: { opacity: 0, [size]: "0px", [start]: gap, [end]: gap } },
    grown: () => ({ list: { [size]: lengthOf(list) }, line: { [size]: lengthOf(line), [start]: "0px", [end]: "0px" } }),
  };
}

/**
 * Opening out of nothing (their row growing, then showing), or folding back into nothing: the pill
 * follows its content at each frame, and the satellites follow the pill. Undefined: no motion.
 */
function playInside(parts: Parts, kind: "in" | "out"): Animation | undefined {
  const { pill, list, line } = parts;
  const { fade, change } = readTimings(pill);
  const duration = fade + change;
  if (!canAnimate(list) || duration <= 0) return undefined;
  const { closed, grown } = sizesOf(parts);
  const open = grown();
  const frames = (part: "list" | "line"): Keyframe[] =>
    kind === "in"
      ? [closed[part], { ...open[part], opacity: 0, offset: change / duration }, { ...open[part], opacity: 1 }]
      : [{ ...open[part], opacity: 1 }, { ...open[part], opacity: 0, offset: fade / duration }, closed[part]];
  const options: KeyframeAnimationOptions = { id: INSIDE, duration, easing: EASING, fill: kind === "out" ? "forwards" : "none" };
  // Cut to the length they have meanwhile (a wheel's row scrolls: clipped the same)
  list.style.overflow = "clip";
  const animation = animate(list, frames("list"), options);
  animate(line, frames("line"), options);
  const done = () => list.style.removeProperty("overflow");
  animation.finished.then(done, done);
  return animation;
}

/** Stops their motion (an opening, a fold, the hold before they open) */
const stop = ({ list, line }: Parts) => [list, line].forEach((element) => cancel(element, INSIDE));

const placeOf = (side: string) => (side === "end" ? "end" : "start");

/**
 * One of their two places in the pill: before its content (`side`, "start") or after it. Switching to
 * the pill, they wait for their own pill to go back into it; switching away, their own pill waits for
 * them to have gone; moving to the pill's other place, they open there once they've gone from here
 * (handoff.ts).
 */
export function InsideActions({ host, side }: { host: SatelliteHost; side?: "start" | "end" }) {
  const { store, actionsStyle, actionsSide } = host;
  const items = useHostActions(host);
  const handoff = useHandoff(store);
  const here = side ?? placeOf(actionsSide);
  const mine = placeOf(actionsSide) === here;
  const inside = actionsStyle === "inside";
  // Just switched here: a frame to hear whether their own pill, or the other place, still has them
  const styleWaits = useFrameAfter(actionsStyle, (before) => inside && before === "detached" && !!items);
  const sideWaits = useFrameAfter(actionsSide, (before) => inside && mine && placeOf(before) !== here && !!items);
  const taken = handoff === "in" || handoff === "side" || styleWaits || sideWaits;
  const wanted = inside && mine && !taken ? items : null;
  // What shows: the ones wanted, or the last ones while they fold away
  const [shown, setShown] = useState(wanted);
  if (wanted && wanted !== shown) setShown(wanted);
  const listed = wanted ?? shown;
  const leaving = !wanted && !!shown;
  const open = !!wanted;

  const divider = useRef<HTMLSpanElement | null>(null);
  const partsOf = (): Parts | undefined => {
    const line = divider.current;
    const list = (here === "end" ? line?.nextElementSibling : line?.previousElementSibling) as HTMLElement | null | undefined;
    const pill = pillOf(list);
    return line && list && pill ? { pill, list, line } : undefined;
  };

  // Coming: held closed at first (laid out so, their wheel's cut is decided), opening on the next
  // frame at the length they have then. Held by an animation: the copies the pill and the navbar
  // measure themselves on (Pill/morph.ts, PillNavbar/room.ts) have them at their length
  useIsomorphicLayoutEffect(() => {
    const parts = partsOf();
    if (!open || !parts || !canAnimate(parts.list)) return;
    const { pill, list, line } = parts;
    const { closed } = sizesOf(parts);
    const hold = { id: INSIDE, duration: 60_000, fill: "forwards" as const };
    list.style.overflow = "clip";
    animate(list, [closed.list, closed.list], hold);
    animate(line, [closed.line, closed.line], hold);
    const frame = requestAnimationFrame(() => {
      stop(parts);
      if (!playInside(parts, "in")) return;
      // The group's slide for them, planned a frame ago on the change's curve: on theirs now, so the
      // host's far edge (and an electron beside it) moves only by what their length doesn't make up
      const { fade, change } = readTimings(pill);
      slideInStep(pill, fade + change, change / (fade + change));
    });
    return () => {
      cancelAnimationFrame(frame);
      stop(parts);
      list.style.removeProperty("overflow");
    };
  }, [open]);

  // Going: folded away, then gone
  useIsomorphicLayoutEffect(() => {
    if (!leaving) return;
    // What comes next waits for them: their own pill, or the pill's other place
    if (items && !inside) setHandoff(store, "out");
    if (items && inside && !mine) setHandoff(store, "side");
    const release = () => {
      const now = getHandoff(store);
      if (now === "out" || now === "side") setHandoff(store, undefined);
    };
    const parts = partsOf();
    let cancelled = false;
    const gone = () => {
      if (cancelled) return;
      setShown(null);
      release();
    };
    if (parts) stop(parts);
    const animation = parts && playInside(parts, "out");
    if (animation) animation.finished.then(gone, () => {});
    else gone();
    return () => {
      cancelled = true;
      if (parts) {
        stop(parts);
        parts.list.style.removeProperty("overflow");
      }
      release();
    };
  }, [leaving]);

  if (!listed) return null;
  const list = <ActionList key="list" items={listed} host={host} inside leaving={leaving} />;
  const line = <PillDivider key="line" ref={divider} data-leaving={leaving ? "" : undefined} />;
  return <>{here === "end" ? [line, list] : [list, line]}</>;
}
