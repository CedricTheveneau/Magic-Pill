// The page's actions go into the host as a circle, and come out of it as one.
// Going in: their content fades, they close to a circle where they stand, then
// the circle goes in as a droplet. Coming out: the droplet comes out as a
// circle, opens to their pill, then their content shows. Only tucked in with
// the host (a notification, a trip) do they go in otherwise, with it.
//
// The circle is at the host's level: in the middle of their length along the
// host's edge, and against the screen's edge across it, where the host is.
//
// Played on top of their droplet (drop.ts), so set off after it, and under its
// id: the next way in or out (playOrbit) stops them first, as it stops the droplet.
import type { Box } from "../Pill/droplet";
import { SPLIT } from "../Pill/goo";
import { EASING, UNBOUND, animate, animationsOf, canAnimate, taggedAnimations } from "../utils/motion";
import type { Timings as PillTimings } from "../utils/timing";

/** The screen's edge the host is against (a bottom placement's is "bottom", a sidebar's its side) */
export type Level = "top" | "bottom" | "left" | "right";

/** Their content fading, and their pill closing to a circle or opening from one */
type Timings = Pick<PillTimings, "fade" | "change">;

/** How far a box goes in another one: in its middle, or against its edge on that side (and in its middle the other way). */
const inset = (width: number, height: number, level?: Level) => ({
  x: level === "left" ? 0 : level === "right" ? width : width / 2,
  y: level === "top" ? 0 : level === "bottom" ? height : height / 2,
});

/** Their circle at the host's level, in their box: what their droplet goes in from, and comes out to. */
export function circleSpot(level: Level) {
  return ({ left, top, width, height }: Box): Box => {
    const side = Math.min(width, height);
    const { x, y } = inset(width - side, height - side, level);
    return { left: left + x, top: top + y, width: side, height: side };
  };
}

/** How long the droplet going in waits: their content fading, then their pill closing to a circle */
export const closingTime = ({ fade, change }: Timings): number => fade + change;

/**
 * Going in: their content fades, they close to a circle at the host's level, and stay one (filled
 * forwards) while the droplet takes them in. `width` and `height`: their size as laid out, which
 * they're held at until they close (still coming out, they're drawn small).
 */
export function closeToCircle(element: HTMLElement, width: number, height: number, droplet: number, level: Level, timings: Timings) {
  if (width <= 0 || height <= 0) return;
  const closing = closingTime(timings);
  const total = closing + droplet;
  const { pill, circle } = shapes(element, width, height, level);
  const faded = timings.fade / total;
  play(
    element,
    [pill, { ...pill, offset: faded }, { ...circle, offset: closing / total }, circle],
    [{ opacity: 1 }, { opacity: 0, offset: faded }, { opacity: 0 }],
    { duration: total, fill: "forwards" },
  );
}

/**
 * Coming out: a circle while the droplet comes out (and while it waits to), then their pill opening
 * from it, then their content showing. At their size as laid out now; the circle at the host's level.
 */
export function openFromCircle(element: HTMLElement, timings: Timings, droplet: number, level: Level) {
  // As long as the droplet waits (for the host to settle, or to slide where it comes out)
  const delay = Math.max(0, ...taggedAnimations(element, SPLIT).map((animation) => Number(animation.effect?.getTiming().delay ?? 0)));
  const total = droplet + timings.change + timings.fade;
  const { offsetWidth: width, offsetHeight: height } = element;
  if (width <= 0 || height <= 0) return;
  const { pill, circle } = shapes(element, width, height, level);
  const opened = (droplet + timings.change) / total;
  play(
    element,
    [circle, { ...circle, offset: droplet / total }, { ...pill, offset: opened }, pill],
    [{ opacity: 0 }, { opacity: 0, offset: opened }, { opacity: 1 }],
    { delay, duration: total, fill: "backwards" },
  );
}

type Frame = Keyframe & { translate: string };

/** Their pill and their circle, in their box as laid out. No bound may cap them: one a morph had set would win. */
function shapes(element: HTMLElement, width: number, height: number, level: Level) {
  const shape = (w: number, h: number): Frame => {
    const { x, y } = inset(width - w, height - h, level);
    // Placed by their left, and by their bottom near the bottom of the screen (place, hostBox.ts):
    // a box shorter than theirs has its top edge lower there, where it is with nothing added
    const top = element.style.top === "auto" ? y - (height - h) : y;
    return { width: `${w}px`, height: `${h}px`, ...UNBOUND, translate: `${x}px ${top}px` };
  };
  const side = Math.min(width, height);
  return { pill: shape(width, height), circle: shape(side, side) };
}

// The size animations played here, while they last (filled forwards, a closed circle's too)
const sizes = new WeakSet<Animation>();

/**
 * Whether they're drawn at a size of the circle's (closing, a circle, or opening from one) instead of
 * their own: their offsetWidth and offsetHeight are the circle's then, not their size as laid out.
 */
export const drawnAsCircle = (element: HTMLElement): boolean => animationsOf(element).some((animation) => sizes.has(animation));

/**
 * The size as it is, and the offset to their circle's spot added to whatever else moves them (the
 * droplet's way in or out, a slide with the host): in one animation, the droplet's own translate
 * would be lost.
 */
function play(element: HTMLElement, frames: Frame[], content: Keyframe[], options: KeyframeAnimationOptions) {
  if (!canAnimate(element)) return;
  const tagged = { ...options, id: SPLIT };
  const eased = { ...tagged, easing: EASING };
  sizes.add(animate(element, frames.map(({ translate: _translate, ...size }) => size), { ...eased, composite: "replace" }));
  animate(
    element,
    frames.map(({ translate, offset }) => (offset === undefined ? { translate } : { translate, offset })),
    { ...eased, composite: "add" },
  );
  for (const child of element.children) {
    if (typeof child.animate === "function") animate(child, content, tagged);
  }
}
