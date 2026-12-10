// Durations the stylesheet hands to JavaScript through its private custom properties.

/** "500ms" or "0.5s" → 500 (minified CSS writes 150ms as .15s); anything else → the fallback. */
export function parseDuration(value: string, fallback: number): number {
  const match = /^\s*([\d.]+)(ms|s)\s*$/.exec(value);
  if (!match) return fallback;
  const amount = Number.parseFloat(match[1]);
  return match[2] === "s" ? amount * 1000 : amount;
}

export interface Timings {
  /** hidden → rest: the pop */
  enter: number;
  /** The content fading out before the pill shrinks (and in once it has grown) */
  fade: number;
  /** The size change itself: rest ↔ compact */
  change: number;
  /** rest → hidden: the scale out */
  exit: number;
}

/** The timings the stylesheet uses for this pill, or its defaults (e.g. when unstyled). */
export function readTimings(element: HTMLElement | null): Timings {
  const style = element && getComputedStyle(element);
  const read = (name: string, fallback: number) => parseDuration(style?.getPropertyValue(name) ?? "", fallback);
  return {
    enter: read("--_mp-enter", 500),
    fade: read("--_mp-fade", 150),
    change: read("--_mp-change", 250),
    exit: read("--_mp-exit", 300),
  };
}

/** The user asked the system for less motion. */
export const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
