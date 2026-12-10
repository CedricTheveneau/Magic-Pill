// Reading from script what the page draws: the stylesheet's lengths (a custom
// property's computed value keeps its unit, "1.5rem"), and where the other
// pills are.
import { MORPH } from "../Pill/size";
import { animationsOf, taggedAnimations } from "../utils/motion";
import type { Box } from "../Pill/droplet";

/** "1.5rem", "24px", "0.875em" → px; anything else → the fallback. */
export function toPixels(value: string, element: HTMLElement, fallback: number): number {
  const match = /^\s*(-?[\d.]+)(px|rem|em)?\s*$/.exec(value);
  if (!match) return fallback;
  const amount = Number.parseFloat(match[1]);
  if (match[2] === "rem") return amount * (Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);
  if (match[2] === "em") return amount * (Number.parseFloat(getComputedStyle(element).fontSize) || 16);
  return amount;
}

/** A satellite's slide along the host's edge, and the host's own as the group re-centres (arranger.ts) */
export const SHIFT = "mp-satellite-shift";
/** The page's actions folding away in the pill, opening in it, or held closed until they open (InsideActions.tsx) */
export const INSIDE = "mp-inside-actions";

/** Longer than this, an animation holds a size rather than moving to one */
const HOLD = 10_000;
/** What changes a pill's size as it animates: its navbar's labels, its padding… */
const SIZING = /^(grid-template-columns|width|height|inline-size|block-size|max-width|max-inline-size|padding|margin)/;

/**
 * How long (ms) until the host stops changing size: its morph, its labels or its actions folding or
 * opening. What comes out of it waits for that (the host settles first, then they come out of it).
 */
export function settlesIn(root: HTMLElement): number {
  let left = 0;
  for (const animation of animationsOf(root, { subtree: true })) {
    const property = (animation as Animation & { transitionProperty?: string }).transitionProperty;
    if (animation.id !== MORPH && animation.id !== INSIDE && !(property && SIZING.test(property))) continue;
    const end = animation.effect?.getComputedTiming().endTime;
    if (animation.playState !== "running" || typeof end !== "number" || end > HOLD) continue;
    left = Math.max(left, end - Number(animation.currentTime ?? 0));
  }
  return left;
}

/**
 * The host's height once its morph is over (a panel closing, ms after the satellites come out): they're
 * planned beside the host as it will be, not as it's drawn.
 */
export function settledHeight(root: HTMLElement): number {
  for (const animation of taggedAnimations(root, MORPH)) {
    if (animation.playState !== "running") continue;
    const frames = (animation.effect as KeyframeEffect | null)?.getKeyframes?.() ?? [];
    const height = Number.parseFloat(String(frames[frames.length - 1]?.height ?? ""));
    if (height > 0) return height;
  }
  return root.offsetHeight;
}

/**
 * Puts the slides that have just started (the host's, and the satellites' beside it: begun less than
 * `fresh` ms ago) on the curve of something that resizes the host and starts now: moving all the way
 * from their first keyframe to their last by `reached` of `duration`, then still. The page's actions
 * opening in the pill (InsideActions.tsx) start a frame after the slide the group plans for them, and grow
 * on their own curve: the host's far edge went in by 25 px and back, its slide ahead of its growth.
 */
export function slideInStep(host: HTMLElement, duration: number, reached: number, fresh = 100) {
  const elements = [host, ...document.querySelectorAll<HTMLElement>('[data-mp="pill"][data-satellite]')];
  for (const element of elements) {
    for (const animation of animationsOf(element)) {
      if (animation.id !== SHIFT || animation.playState !== "running" || Number(animation.currentTime ?? 0) > fresh) continue;
      const effect = animation.effect as KeyframeEffect | null;
      const frames = effect?.getKeyframes?.();
      if (!effect || !frames || frames.length < 2) continue;
      // Only a slide (the host's length animating on a panel's way is left alone)
      const first = frames[0].translate;
      const last = frames[frames.length - 1].translate;
      if (first === undefined || last === undefined) continue;
      effect.setKeyframes([{ translate: first }, { translate: last, offset: reached }, { translate: last }]);
      effect.updateTiming({ duration });
      animation.currentTime = 0;
    }
  }
}

/**
 * The other pills on the screen (a sidebar, a help pill…), for the satellites to keep clear of:
 * the fixed ones that show, not the host, nor what's in it, nor any satellite (inline pills).
 * The electrons and the page's actions go elsewhere over one; an electron's orbitals turn away.
 */
export function otherPills(root: HTMLElement): Box[] {
  const boxes: Box[] = [];
  for (const element of document.querySelectorAll<HTMLElement>('[data-mp="pill"][data-placement]')) {
    const { placement, presence } = element.dataset;
    if (placement === "inline" || placement === "overlay" || presence === "hidden") continue;
    if (element === root || root.contains(element) || element.contains(root)) continue;
    const { left, top, width, height } = element.getBoundingClientRect();
    if (width > 0 && height > 0) boxes.push({ left, top, width, height });
  }
  return boxes;
}
