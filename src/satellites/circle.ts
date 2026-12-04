import { SPLIT } from "../Pill/goo";
import { prefersReducedMotion } from "../utils/timing";

/**
 * The page's actions going into the host as a circle, and coming out of it as one (round 4, C1, the
 * user's pick). Going in: their content fades, they close to a circle where they stand, then the
 * circle goes in as a droplet. Coming out: the droplet comes out as a circle, opens to their pill,
 * then their content shows. They used to go in as a small pill, at their own proportions.
 *
 * Going in with the electrons (leaving the page), they round into the circle as the droplet takes them
 * in, in the electrons' time: the host takes the next page's shape once those are in, and they'd still
 * be out, closing; standing still while the electrons went in was A38's complaint.
 *
 * Played on top of their droplet (drop, in Satellites.tsx), so they're set off after it. Under the
 * droplet's id: the next way in or out (playOrbit) stops them first, as it stops the droplet.
 */

interface Timings {
  /** Their content fading (--_mp-fade) */
  fade: number;
  /** Their pill closing to a circle or opening from one (--_mp-change) */
  change: number;
}

/** How long the droplet going in waits: their content fading, then their pill closing to a circle */
export function closingTime({ fade, change }: Timings): number {
  return fade + change;
}

/**
 * Going in: their content fades, they close to a circle around their centre, and stay one (filled
 * forwards) while the droplet takes them in. `width` and `height`: their size as laid out, which
 * they're held at until they close (still coming out, they're drawn small: A33). Without `first`
 * (going in with the electrons), they round into it over the droplet's time, their content fading
 * in the droplet as an electron's does (playOrbit).
 */
export function closeToCircle(element: HTMLElement, width: number, height: number, droplet: number, first?: Timings) {
  if (prefersReducedMotion() || typeof element.animate !== "function" || width <= 0 || height <= 0) return;
  const pill = shape(element, width, height, width, height);
  const circle = shape(element, width, height, Math.min(width, height), Math.min(width, height));
  if (!first) {
    play(element, [pill, circle], { id: SPLIT, duration: droplet, easing: "ease-in", fill: "forwards" });
    return;
  }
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
 * from it around its centre, then their content showing. At their size as laid out now.
 */
export function openFromCircle(element: HTMLElement, timings: Timings, droplet: number) {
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
  const pill = shape(element, width, height, width, height);
  const circle = shape(element, width, height, Math.min(width, height), Math.min(width, height));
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

/**
 * Their box at a size, kept around the centre of their box as laid out (`fullWidth` by `fullHeight`).
 * Every size bound is set too: held by their width and height only, the bounds a morph had set won
 * (a column turned into a circle in one frame, A38).
 */
function shape(element: HTMLElement, fullWidth: number, fullHeight: number, width: number, height: number): Frame {
  // Placed by their left, and by their bottom near the bottom of the screen (place, in Satellites.tsx):
  // a box shorter than theirs moves its top edge down there, its bottom edge up otherwise
  const byBottom = element.style.top === "auto";
  const x = (fullWidth - width) / 2;
  const y = ((fullHeight - height) / 2) * (byBottom ? -1 : 1);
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
 * The size as it is, and the centring added to whatever else moves them (the droplet's way in or out,
 * a slide with the host): one animation for both, and the droplet's own translate was lost.
 */
function play(element: HTMLElement, frames: Frame[], options: KeyframeAnimationOptions) {
  element.animate(
    frames.map(({ translate: _translate, ...size }) => size),
    { ...options, composite: "replace" },
  );
  element.animate(
    frames.map(({ translate, offset }) => (offset === undefined ? { translate } : { translate, offset })),
    { ...options, composite: "add" },
  );
}
