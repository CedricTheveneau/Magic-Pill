import { type Box, SPLIT } from "../Pill/goo";
import { prefersReducedMotion } from "../utils/timing";

/**
 * The page's actions going into the host as a circle, and coming out of it as one (round 4, C1, the
 * user's pick). Going in: their content fades, they close to a circle where they stand, then the
 * circle goes in as a droplet. Coming out: the droplet comes out as a circle, opens to their pill,
 * then their content shows. They used to go in as a small pill, at their own proportions.
 * Leaving the page too (the user, after an A/B page): the host waits for them to close before it
 * takes the next page's shape.
 *
 * The circle is at the host's level: in the middle of their length along the host's edge, and against
 * the screen's edge across it, where the host is. A column beside a bottom pill closes down to the
 * pill's level, as it does to turn, instead of floating in its middle (the user, same page).
 *
 * Going into the pill for a panel (no room for them beside it), they round into the circle as the
 * droplet takes them in, at once: the panel waits for them.
 *
 * Played on top of their droplet (drop, in Satellites.tsx), so they're set off after it. Under the
 * droplet's id: the next way in or out (playOrbit) stops them first, as it stops the droplet.
 */

/** The screen's edge the host is against (a bottom placement's is "bottom", a sidebar's its side) */
export type Level = "top" | "bottom" | "left" | "right";

interface Timings {
  /** Their content fading (--_mp-fade) */
  fade: number;
  /** Their pill closing to a circle or opening from one (--_mp-change) */
  change: number;
}

/**
 * Their circle at the host's level, in their box (`rect`): what their droplet goes in from, and comes
 * out to (drop's `spot`). From their whole box, a column's circle ended below a bottom pill, the
 * droplet heading for the host from the column's middle.
 */
export function circleSpot(level: Level) {
  return (rect: Box): Box => {
    const side = Math.min(rect.width, rect.height);
    const left = level === "left" ? rect.left : level === "right" ? rect.left + rect.width - side : rect.left + (rect.width - side) / 2;
    const top = level === "top" ? rect.top : level === "bottom" ? rect.top + rect.height - side : rect.top + (rect.height - side) / 2;
    return { left, top, width: side, height: side };
  };
}

/** How long the droplet going in waits: their content fading, then their pill closing to a circle */
export function closingTime({ fade, change }: Timings): number {
  return fade + change;
}

/**
 * Going in: their content fades, they close to a circle at the host's level, and stay one (filled
 * forwards) while the droplet takes them in. `width` and `height`: their size as laid out, which
 * they're held at until they close (still coming out, they're drawn small: A33). Without `first`
 * (into the pill for a panel), they round into it over the droplet's time, their content fading in
 * the droplet as an electron's does (playOrbit).
 */
export function closeToCircle(element: HTMLElement, width: number, height: number, droplet: number, level: Level, first?: Timings) {
  if (prefersReducedMotion() || typeof element.animate !== "function" || width <= 0 || height <= 0) return;
  const side = Math.min(width, height);
  const pill = shape(element, width, height, width, height);
  if (!first) {
    // (their droplet heads for the host from their middle)
    play(element, [pill, shape(element, width, height, side, side)], { id: SPLIT, duration: droplet, easing: "ease-in", fill: "forwards" });
    return;
  }
  // Their droplet goes in from there (drop's `spot`: circleSpot)
  const circle = shape(element, width, height, side, side, level);
  const closing = closingTime(first);
  const total = closing + droplet;
  play(element, [pill, { ...pill, offset: first.fade / total }, { ...circle, offset: closing / total }, circle], {
    id: SPLIT,
    duration: total,
    easing: "ease-in-out",
    fill: "forwards",
  });
  for (const child of element.children) {
    (child as HTMLElement).animate?.([{ opacity: 1 }, { opacity: 0, offset: first.fade / total }, { opacity: 0 }], {
      id: SPLIT,
      duration: total,
      fill: "forwards",
    });
  }
}

/**
 * Coming out: a circle while the droplet comes out (and while it waits to), then their pill opening
 * from it, then their content showing. At their size as laid out now; the circle at the host's level.
 */
export function openFromCircle(element: HTMLElement, timings: Timings, droplet: number, level: Level) {
  if (prefersReducedMotion() || typeof element.animate !== "function") return;
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  if (width <= 0 || height <= 0) return;
  // As long as the droplet waits (for the host to settle, or to slide where it comes out)
  const delay = Math.max(
    0,
    ...(element.getAnimations?.() ?? []).filter((animation) => animation.id === SPLIT).map((animation) => Number(animation.effect?.getTiming().delay ?? 0)),
  );
  const total = droplet + timings.change + timings.fade;
  const side = Math.min(width, height);
  const pill = shape(element, width, height, width, height);
  // Their droplet comes out to there (drop's `spot`: circleSpot)
  const circle = shape(element, width, height, side, side, level);
  play(element, [circle, { ...circle, offset: droplet / total }, { ...pill, offset: (droplet + timings.change) / total }, pill], {
    id: SPLIT,
    delay,
    duration: total,
    easing: "ease-in-out",
    fill: "backwards",
  });
  for (const child of element.children) {
    (child as HTMLElement).animate?.([{ opacity: 0 }, { opacity: 0, offset: (droplet + timings.change) / total }, { opacity: 1 }], {
      id: SPLIT,
      delay,
      duration: total,
      fill: "backwards",
    });
  }
}

type Frame = Keyframe & { translate: string };

// The size animations played here, while they last (filled forwards, a closed circle's too)
const sizes = new WeakSet<Animation>();

/**
 * Whether they're drawn at a size of the circle's (closing, a circle, or opening from one) instead of
 * their own: their offsetWidth and offsetHeight are the circle's then, not their size as laid out.
 */
export function drawnAsCircle(element: HTMLElement): boolean {
  return (element.getAnimations?.() ?? []).some((animation) => sizes.has(animation));
}

/**
 * Their box at a size, in their box as laid out (`fullWidth` by `fullHeight`): in its middle, or with
 * `level`, against its edge on that side (and in its middle the other way). Every size bound is set
 * too: held by their width and height only, the bounds a morph had set won (a column turned into a
 * circle in one frame, A38).
 */
function shape(element: HTMLElement, fullWidth: number, fullHeight: number, width: number, height: number, level?: Level): Frame {
  // Placed by their left, and by their bottom near the bottom of the screen (place, in Satellites.tsx):
  // a box shorter than theirs has its top edge lower there, where it is with nothing added
  const placedTop = element.style.top === "auto" ? fullHeight - height : 0;
  const x = level === "left" ? 0 : level === "right" ? fullWidth - width : (fullWidth - width) / 2;
  const top = level === "top" ? 0 : level === "bottom" ? fullHeight - height : (fullHeight - height) / 2;
  const y = top - placedTop;
  return {
    width: `${width}px`,
    height: `${height}px`,
    minWidth: "0px",
    maxWidth: "none",
    minHeight: "0px",
    maxHeight: "none",
    translate: `${x}px ${y}px`,
  };
}

/**
 * The size as it is, and the offset to their circle's spot added to whatever else moves them (the
 * droplet's way in or out, a slide with the host): one animation for both, and the droplet's own
 * translate was lost.
 */
function play(element: HTMLElement, frames: Frame[], options: KeyframeAnimationOptions) {
  const size = element.animate(
    frames.map(({ translate: _translate, ...size }) => size),
    { ...options, composite: "replace" },
  );
  sizes.add(size);
  element.animate(
    frames.map(({ translate, offset }) => (offset === undefined ? { translate } : { translate, offset })),
    { ...options, composite: "add" },
  );
}
