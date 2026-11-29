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
