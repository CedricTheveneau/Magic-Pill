// A satellite out of the host's edge (or of the one next to it) as a droplet,
// or back into it (Pill/goo.ts plays it).
import { atEdgeOf, DROPLET, type Box, type Inside } from "../Pill/droplet";
import { playOrbit, SPLIT } from "../Pill/goo";
import { canAnimate, cancel, slideFrom, type Offset } from "../utils/motion";

/** The host sliding along its edge (to keep the group where its placement says): from this offset to its spot. */
export interface Slide extends Offset {
  duration: number;
}

/** A host's slide longer than this (px) can run against a droplet's way out */
const AGAINST = 24;

export interface DropOptions {
  duration: number;
  /** Before it goes in */
  delay?: number;
  /** Where the anchor is going, if it's moving */
  at?: () => Box;
  /** How the anchor gets there: a droplet coming out follows it while it's still attached */
  slide?: Slide;
  /** How long the anchor still changes size (ms): what comes out of it waits, hidden, for it to settle */
  settles?: number;
  /** The part of its box it comes out to and goes in from (the page's actions' circle, circle.ts) */
  spot?: (rect: Box) => Box;
}

/** Out of the anchor's edge, growing to its size and then showing its content. */
export function dropOut(anchor: HTMLElement, element: HTMLElement, options: DropOptions) {
  const { duration, slide, settles = 0 } = options;
  const from = edgeOf(anchor, options);
  const animates = canAnimate(element);
  let wait = animates ? settles : 0;
  if (animates && slide && Math.hypot(slide.x, slide.y) > AGAINST) {
    // Against the host's slide (the phone turned: the host slides one way, its spot is the other), it
    // would go one way and back the other. It waits for the host to get there, hidden, and comes out
    // of its edge there. Measured at its spot: its last motion has it tucked in still
    cancel(element, SPLIT);
    const out = from(element.getBoundingClientRect(), element);
    if (out.x * slide.x + out.y * slide.y < 0) wait = Math.max(wait, slide.duration);
  }
  playOrbit(anchor, [{ element, delay: wait, from, droplet: true }], "open", { duration });
  if (wait > 0) element.animate([{ opacity: 0 }, { opacity: 0 }], { id: SPLIT, duration: wait });
  else if (animates && slide) slideFrom(element, slide, { id: SPLIT, duration: slide.duration });
}

/** Back into the anchor's edge: the same, played backwards. */
export function dropIn(anchor: HTMLElement, element: HTMLElement, options: DropOptions) {
  const { duration, delay = 0 } = options;
  playOrbit(anchor, [{ element, delay, from: edgeOf(anchor, options), droplet: true }], "close", { duration });
}

function edgeOf(anchor: HTMLElement, { at, spot }: DropOptions): Inside {
  const edge = atEdgeOf(anchor, at, DROPLET);
  return spot ? (rect, element) => edge(spot(rect), element) : edge;
}
