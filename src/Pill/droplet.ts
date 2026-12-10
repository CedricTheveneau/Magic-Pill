// A pill that comes out of another as a droplet, or goes back into it: the
// curves it moves on, and where it hides inside the other one. No animation
// here (goo.ts plays them).
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const centreOf = ({ left, top, width, height }: Box) => ({ x: left + width / 2, y: top + height / 2 });

export const POP = "cubic-bezier(0.34, 1.56, 0.64, 1)";
export const SMOOTH = "cubic-bezier(0.42, 0, 0.58, 1)";
/** A droplet's size on its way out: drawn out small, then growing to its size; going back, the same backwards */
const DROPLET_GROW = "cubic-bezier(0.6, 0, 0.35, 1)";
const DROPLET_SHRINK = "cubic-bezier(0.65, 0, 0.4, 1)";
/** The size a pill starts at as it comes out (a droplet), unless `--mp-electron-start` says */
export const DROPLET = 0.15;

/**
 * A spring as a CSS `linear()` curve: it overshoots, then settles with a
 * little wobble. The default for a split.
 */
export function springEasing(points = 40): string {
  const values: string[] = [];
  for (let index = 0; index <= points; index++) {
    const t = index / points;
    const value = t === 1 ? 1 : 1 - Math.exp(-6 * t) * Math.cos(2 * Math.PI * 1.35 * t);
    values.push(String(Number(value.toFixed(4))));
  }
  return `linear(${values.join(", ")})`;
}

const BOUNCY = springEasing();

/** `--mp-ease-split`: `bouncy` (default), `pop`, `smooth`, or any CSS easing. */
export function splitEasing(token: string): string {
  const value = token.trim();
  if (value === "" || value === "bouncy") return BOUNCY;
  if (value === "pop") return POP;
  if (value === "smooth") return SMOOTH;
  return value;
}

/**
 * A droplet's curve (its position and its size together): drawn out slowly, then growing, or the same
 * backwards. `--mp-ease-split`, when an app sets it, picks the curve out instead.
 */
export function dropletEasing(token: string, kind: "out" | "in"): string {
  if (kind === "in") return DROPLET_SHRINK;
  return token.trim() ? splitEasing(token) : DROPLET_GROW;
}

/** How much goo the motion needs at progress `k` (0 to 1): none at the ends, all of it while the neck forms. */
export function gooAmount(k: number): number {
  const step = (from: number, to: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  return step(0, 0.12, k) * (1 - step(0.72, 1, k));
}

/** Where the moving pill hides in the anchor: its offset from where it sits, in px, and its scale there. */
export interface Tucked {
  x: number;
  y: number;
  scale: number;
}

/**
 * Where the moving pill is tucked in: centred on the anchor's edge minus half
 * its own size, so that it's hidden behind the anchor's end and comes out of
 * it. It starts at `start` of its size (`--mp-electron-start`, 1 by default),
 * smaller when it wouldn't fit inside the anchor (a flag, wider than the
 * sidebar it comes out of), so that it can hide there. Pure, so it can be tested.
 */
export function tuckedOffset(anchor: Box, moving: Box, start = 1): Tucked {
  const from = centreOf(anchor);
  const spot = centreOf(moving);
  const dx = spot.x - from.x;
  const dy = spot.y - from.y;
  // Inside the anchor on both axes (a little over is fine: the goo covers it)
  const fits = (size: number, room: number) => size * start <= room * 1.05;
  let scale = start;
  if (!fits(moving.width, anchor.width)) scale = Math.min(scale, anchor.width / moving.width);
  if (!fits(moving.height, anchor.height)) scale = Math.min(scale, anchor.height / moving.height);
  scale = Math.max(0.1, scale);
  const width = moving.width * scale;
  const height = moving.height * scale;
  // Across, inside the anchor too: the middle of an upright column beside a pill is above that pill
  const within = (centre: number, edge: number, room: number, size: number) =>
    size >= room ? edge + room / 2 : Math.min(Math.max(centre, edge + size / 2), edge + room - size / 2);
  const sideways = Math.abs(dx) / (anchor.width / 2 + moving.width / 2) >= Math.abs(dy) / (anchor.height / 2 + moving.height / 2);
  if (sideways) {
    const sign = Math.sign(dx) || 1;
    const edge = from.x + (sign * anchor.width) / 2;
    return { x: edge - (sign * width) / 2 - spot.x, y: within(spot.y, anchor.top, anchor.height, height) - spot.y, scale };
  }
  const sign = Math.sign(dy) || 1;
  const edge = from.y + (sign * anchor.height) / 2;
  return { x: within(spot.x, anchor.left, anchor.width, width) - spot.x, y: edge - (sign * height) / 2 - spot.y, scale };
}

/** Where a pill starts (or ends) inside another, from its spot (its box on the screen). */
export type Inside = (rect: Box, element: HTMLElement) => Tucked;

/**
 * Inside the anchor at its nearest edge, as a flag goes into its sidebar, at `--mp-electron-start` of
 * its size (`start` by default). `at`: where the anchor is going, if it's moving.
 */
export const atEdgeOf =
  (anchor: HTMLElement, at?: () => Box, start = 1): Inside =>
  (rect, element) =>
    tuckedOffset(at?.() ?? anchor.getBoundingClientRect(), rect, readDroplet(element, start).start);

/** Inside the anchor at a point of the screen (where a pill closing to a circle ends), small. */
export const atPoint =
  (x: number, y: number, scale = 0.3): Inside =>
  (rect) => {
    const spot = centreOf(rect);
    return { x: x - spot.x, y: y - spot.y, scale };
  };

/** How sticky the goo is by default: the blur behind the neck, in px. */
const DEFAULT_GOO = 12;

/** The droplet's tokens on a pill: `--mp-goo`, `--mp-electron-start` and `--mp-ease-split`. */
export function readDroplet(element: HTMLElement, defaultStart = DROPLET) {
  const style = getComputedStyle(element);
  const number = (name: string, fallback: number) => {
    const value = Number.parseFloat(style.getPropertyValue(name));
    return Number.isFinite(value) ? value : fallback;
  };
  return {
    goo: number("--mp-goo", DEFAULT_GOO),
    start: number("--mp-electron-start", defaultStart),
    ease: style.getPropertyValue("--mp-ease-split"),
  };
}
