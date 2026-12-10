// New content sliding into an open pill: a still copy of the old one slides
// out as the pill resizes and the new one comes in.
import { stripNames } from "../utils/copy";
import { EASING, canAnimate, cancel, play, type Motion } from "../utils/motion";
import { readTimings } from "../utils/timing";
import type { MorphTimings } from "./morph";
import { MOVE } from "./move";
import { MORPH, held, px, readExactSize, sized, stopMorphs, type Size } from "./size";

/** Where the content sits along the pill's inline axis while it resizes: the side that stays put. */
export type SwapAnchor = "start" | "center" | "end";

export interface SwapPlan {
  pill: Motion;
  outgoing: Motion;
  /** For each incoming child, from its natural (final) width */
  incoming: (width: number) => Motion;
}

/**
 * One content replacing another in an open pill, in one overlapping movement
 * (the "rubik's cube"): the old content slides out through the top, the pill
 * resizes, the new content comes in from the bottom (`down`: the other way
 * round, for a pill at the top of the screen). A row's content lines up on
 * the anchor side (`undefined`: a column, left alone). Pure, so it can be tested.
 */
export function planSwap(
  from: Size,
  to: Size,
  timings: MorphTimings,
  anchor?: SwapAnchor,
  down = false,
): SwapPlan | null {
  const total = timings.fade + timings.change;
  if (total <= 0) return null;
  const out = down ? "" : "-";
  const into = down ? "-" : "";
  const justify = anchor && { justifyContent: anchor === "center" ? anchor : `flex-${anchor}` };
  // Each content travels its own height; the new one is held at its final width
  return {
    pill: {
      keyframes: [{ ...sized(from), ...justify }, { ...sized(to), ...justify }],
      options: { id: MORPH, duration: total * 0.6, delay: total * 0.15, easing: EASING, fill: "backwards" },
    },
    outgoing: {
      keyframes: [{}, { transform: `translateY(${out}${px(from.height)})`, opacity: 0 }],
      options: { id: MORPH, duration: total * 0.45, easing: "ease-in", fill: "forwards" },
    },
    incoming: (width) => ({
      keyframes: [
        { ...held(width), transform: `translateY(${into}${px(to.height)})`, opacity: 0 },
        { ...held(width), transform: "none", opacity: 1 },
      ],
      options: { id: MORPH, duration: total * 0.65, delay: total * 0.35, easing: "ease-out", fill: "backwards" },
    }),
  };
}

/** The content a swap slides out, the pill's size when it left, the side that stays put, and the way it goes. */
export interface SwapCapture {
  from: Size;
  outgoing: HTMLElement;
  anchor?: SwapAnchor;
  down: boolean;
}

const CONTROLS = "input, textarea, select";

/** What lays a copy out the way the original is on screen, whatever the pill turns into. */
const FROZEN = ["flex-direction", "flex-wrap", "align-items", "justify-content", "align-self", "gap", "direction"];

/**
 * The copy laid out as the original is now, element by element: its sizes
 * and the directions its content runs in. For a pill that turns as the new
 * content comes in (a sidebar's notification, from a column to a row): the
 * stylesheet would lay the copy out again for the new orientation.
 */
function freezeLayout(from: Element, to: Element) {
  if (!(from instanceof HTMLElement || from instanceof SVGElement) || !("style" in to)) return;
  const computed = getComputedStyle(from);
  const style = (to as HTMLElement).style;
  for (const property of FROZEN) style.setProperty(property, computed.getPropertyValue(property));
  const { width, height } = from.getBoundingClientRect();
  if (computed.display !== "inline") {
    style.boxSizing = "border-box";
    style.width = px(width);
    style.height = px(height);
    style.flexShrink = "0";
  }
  [...from.children].forEach((child, index) => {
    const copy = to.children[index];
    if (copy) freezeLayout(child, copy);
  });
}

/** What was typed or chosen: a copied control starts from its default value. */
function copyValues(from: HTMLElement, to: HTMLElement) {
  const copies = to.querySelectorAll<HTMLInputElement>(CONTROLS);
  const originals = [...from.querySelectorAll<HTMLInputElement>(CONTROLS)].filter(
    (control) => !to.contains(control) && !control.closest('[data-mp="outgoing"]'),
  );
  originals.forEach((control, index) => {
    const copy = copies[index];
    if (!copy || control.type === "file") return;
    if (control.type === "checkbox" || control.type === "radio") copy.checked = control.checked;
    else copy.value = control.value;
  });
}

/**
 * Before new content replaces the pill's: a still copy of what's on screen,
 * laid over it, to slide out once the new content is in. Null when there's
 * nothing to animate (unstyled, reduced motion, no Web Animations API).
 */
export function captureSwap(element: HTMLElement | null, { freeze = false } = {}): SwapCapture | null {
  if (!element || element.hasAttribute("data-unstyled") || !canAnimate(element)) return null;
  const from = readExactSize(element);
  const outgoing = document.createElement("div");
  for (const child of element.children) {
    if (child.getAttribute("data-mp") === "outgoing") continue;
    const copy = child.cloneNode(true) as Element;
    if (freeze) freezeLayout(child, copy);
    outgoing.append(copy);
  }
  stopMorphs(element);
  copyValues(element, outgoing);
  // For the eyes only: no ids or radio groups shared with the real content
  stripNames(outgoing);
  outgoing.setAttribute("data-mp", "outgoing");
  outgoing.setAttribute("aria-hidden", "true");
  outgoing.setAttribute("inert", "");
  // A row stays put on the side its placement pins; a column, where its items line up
  const style = getComputedStyle(element);
  const row = style.flexDirection.startsWith("row");
  const placement = element.dataset.placement ?? "";
  const side = row ? placement.replace("inline", "-start") : style.alignItems;
  const anchor: SwapAnchor = /start$/.test(side) ? "start" : /end$/.test(side) ? "end" : "center";
  // Laid out like the pill, at the size it had, on that side
  outgoing.style.cssText = `position:absolute;inset-block:0;margin-block:auto;${
    anchor === "center" ? "inset-inline:0;margin-inline:auto" : `inset-inline-${anchor}:0`
  };box-sizing:border-box;width:${held(from.width).width};height:${px(from.height)};display:flex;flex-direction:inherit;align-items:inherit;justify-content:inherit;gap:inherit;padding:inherit;pointer-events:none`;
  element.append(outgoing);
  // A pill at the top of the screen turns the other way: out through its bottom edge, in from the top
  return { from, outgoing, anchor: row ? anchor : undefined, down: placement.startsWith("top") };
}

/** Once the new content is in: the swap prepared by `captureSwap`, played. */
export function playSwap(element: HTMLElement, { from, outgoing, anchor, down }: SwapCapture) {
  // Its natural size, free of an animation still running (e.g. the pill
  // growing, or moving as it turns: the swap resizes it itself)
  stopMorphs(element, outgoing);
  cancel(element, MOVE);
  const plan = planSwap(from, readExactSize(element), readTimings(element), anchor, down);
  const done = () => outgoing.remove();
  if (!plan) return done();
  const incoming = [...element.children].filter((child) => child !== outgoing);
  const widths = incoming.map((child) => child.getBoundingClientRect().width);
  play(element, plan.pill);
  incoming.forEach((child, index) => play(child, plan.incoming(widths[index])));
  play(outgoing, plan.outgoing).finished.then(done, done);
}
