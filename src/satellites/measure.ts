// Reading from script what the page draws: the stylesheet's values (a custom
// property's computed value keeps its unit, "1.5rem", and durations come as
// "500ms" or ".5s"), and where the other pills are.
import { parseDuration } from "../utils/timing";
import type { Box } from "./layout";

/** "1.5rem", "24px", "0.875em" → px; anything else → the fallback. */
export function toPixels(value: string, element: HTMLElement, fallback: number): number {
  const match = /^\s*(-?[\d.]+)(px|rem|em)?\s*$/.exec(value);
  if (!match) return fallback;
  const amount = Number.parseFloat(match[1]);
  if (match[2] === "rem") return amount * (Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);
  if (match[2] === "em") return amount * (Number.parseFloat(getComputedStyle(element).fontSize) || 16);
  return amount;
}

/** A satellite's slide along the host's edge, and the host's own as the group re-centres (Satellites.tsx) */
export const SHIFT = "mp-satellite-shift";

/**
 * Puts the slides that have just started (the host's, and the satellites' beside it: begun less than
 * `fresh` ms ago) on the curve of something that resizes the host and starts now: moving all the way
 * from their first keyframe to their last by `reached` of `duration`, then still. The page's actions
 * opening in the pill (Actions.tsx) start a frame after the slide the group plans for them, and grow
 * on their own curve: the host's far edge went in by 25 px and back, its slide ahead of its growth.
 */
export function slideInStep(host: HTMLElement, duration: number, reached: number, fresh = 100) {
  const elements = [host, ...document.querySelectorAll<HTMLElement>('[data-mp="pill"][data-satellite]')];
  for (const element of elements) {
    for (const animation of element.getAnimations?.() ?? []) {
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

/** A pill's timings, as the stylesheet sets them for it. */
export function durations(element: HTMLElement) {
  const style = getComputedStyle(element);
  return {
    enter: parseDuration(style.getPropertyValue("--_mp-enter"), 500),
    exit: parseDuration(style.getPropertyValue("--_mp-exit"), 300),
    fade: parseDuration(style.getPropertyValue("--_mp-fade"), 150),
    change: parseDuration(style.getPropertyValue("--_mp-change"), 250),
  };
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
