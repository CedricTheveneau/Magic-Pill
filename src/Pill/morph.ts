"use client"
// The pill's size animation. A pill's size follows its content, and CSS
// transitions don't run on content-driven size changes (a message wrapping to
// three lines, a panel opening): the pill would jump. So when the presence
// changes, the pill is animated from the size it had on screen to its new
// natural size, with its real width and height (never a scale(), which would
// distort the corners). The corners follow by themselves: the stylesheet gives
// the pill a fixed radius, and the browser shrinks it to half the height while
// the pill is smaller than that.
import { Component, useRef, type RefObject } from "react";

import { useIsomorphicLayoutEffect } from "../utils/react";
import type { PillPresence } from "./types";
import { parseDuration, prefersReducedMotion } from "../utils/timing";

export interface Size {
  width: number;
  height: number;
}

export interface MorphTimings {
  /** The content fading out before the pill shrinks */
  fade: number;
  /** The size change itself */
  change: number;
}

/** Where a panel sits in the pill, to reveal its content as the pill grows. */
export interface PanelBox {
  /** From the pill's top edge to the panel's */
  top: number;
  /** The panel's width once open (kept during the animation, so it doesn't reflow) */
  width: number;
  /** Right-to-left: the clipped side is the left one */
  rtl: boolean;
}

export interface MorphPlan {
  pill: Keyframe[];
  panel?: Keyframe[];
  options: KeyframeAnimationOptions;
  /** The pill's other content, back from behind a closing panel: hidden until the pill has shrunk */
  content?: { keyframes: Keyframe[]; options: KeyframeAnimationOptions };
}

const CLOSED: ReadonlySet<PillPresence> = new Set(["rest", "hidden"]);
/** Tags this module's animations, so a size change can stop the one before it. */
export const MORPH = "mp-morph";
/** Tags the placement animation, which runs alongside the size ones. */
export const MOVE = "mp-move";
/** The length of the fading edge over the panel's clipped content. */
const EDGE = 48;
export const EASING = "ease-in-out";

/** Rounded up: a hair narrower, and a message that just fits would wrap. */
const px = (value: number) => `${Math.max(0, Math.ceil(value * 100) / 100)}px`;
/**
 * The pill at a size. Nothing in the stylesheet may cap it meanwhile (the
 * circle clamps both axes, a panel scrolls past a maximum height).
 */
const sized = (size: Size): Keyframe => ({
  minWidth: "0px",
  minHeight: "0px",
  maxWidth: "none",
  maxHeight: "none",
  overflow: "hidden",
  width: px(size.width),
  height: px(size.height),
});
/**
 * A part held at its final width while the pill resizes, so a message doesn't
 * rewrap at every frame.
 */
const held = (width: number): Keyframe => ({ flexShrink: 0, width: px(width) });

/**
 * Measures the pill's messages now (at their final width: before the pill's
 * own animation starts), to hold them there during an animation.
 */
function holdMessages(element: HTMLElement): (options: KeyframeAnimationOptions) => Animation[] {
  const messages = [...element.querySelectorAll<HTMLElement>(':scope > :is([data-mp="message"], [data-mp="body"], [data-mp="card"])')].map(
    (message) => [message, held(message.getBoundingClientRect().width)] as const,
  );
  return (options) => messages.map(([message, frame]) => message.animate([frame, frame], options));
}
const sameSize = (a: Size, b: Size) => Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1;

/**
 * The panel's content, cut by the pill's edges while it grows or shrinks: a
 * mask that shows what's inside the pill, and fades it out along the bottom
 * and the inline-end edges instead of cutting it (the corner stays hidden).
 */
function revealMask(panel: PanelBox, size: Size, edges: number): Keyframe {
  const visibleHeight = Math.max(0, size.height - panel.top);
  const visibleWidth = Math.min(panel.width, size.width);
  const fadeY = Math.min(edges, visibleHeight);
  const fadeX = visibleWidth < panel.width ? Math.min(edges, visibleWidth) : 0;
  const solidW = visibleWidth - fadeX;
  const solidH = visibleHeight - fadeY;
  // Physical positions: the solid block and the bottom fade start on the
  // inline-start side, the side fade sits on the inline-end one
  const startX = panel.rtl ? panel.width - visibleWidth : 0;
  const solidX = panel.rtl ? startX + fadeX : startX;
  const sideX = panel.rtl ? startX : startX + solidW;
  return {
    width: px(panel.width),
    maskImage: `linear-gradient(#000,#000),linear-gradient(to top,transparent,#000),linear-gradient(to ${panel.rtl ? "right" : "left"},transparent,#000)`,
    maskRepeat: "no-repeat",
    maskSize: `${px(solidW)} ${px(solidH)},${px(solidW)} ${px(fadeY)},${px(fadeX)} ${px(solidH)}`,
    maskPosition: `${px(solidX)} 0px,${px(solidX)} ${px(solidH)},${px(sideX)} 0px`,
  };
}

/**
 * How the pill goes from `from` (on screen) to `to` (its new natural size),
 * or null when there's nothing to animate. Pure, so it can be tested.
 */
export function planMorph(
  from: Size,
  to: Size,
  previous: PillPresence,
  next: PillPresence,
  timings: MorphTimings,
  panel?: PanelBox,
): MorphPlan | null {
  if (timings.change <= 0 || sameSize(from, to)) return null;
  // Closing to the circle: the content fades out first, then the pill shrinks
  const delay = CLOSED.has(next) && !CLOSED.has(previous) ? timings.fade : 0;
  const plan: MorphPlan = {
    pill: [sized(from), sized(to)],
    options: { duration: timings.change, delay, easing: EASING, fill: "backwards" },
  };
  // A panel opening (or closing): its content shows as the pill grows (or
  // hides as it shrinks), behind an edge that fades out as it settles
  const opening = next === "panel" && previous !== "panel";
  const closing = previous === "panel" && next !== "panel";
  if (panel && (opening || closing)) {
    plan.panel = opening
      ? [revealMask(panel, from, EDGE), revealMask(panel, to, 0)]
      : [revealMask(panel, from, 0), revealMask(panel, to, EDGE)];
  }
  // Back to the pill's own content (not when it closes altogether)
  if (closing && !CLOSED.has(next)) {
    const total = timings.change + timings.fade;
    plan.content = {
      keyframes: [{ opacity: 0 }, { opacity: 0, offset: timings.change / total }, { opacity: 1 }],
      options: { duration: total, easing: "ease-out" },
    };
  }
  return plan;
}

/** Tags the exit played by script (see `planExit`). */
export const EXIT = "mp-exit";

/** What the exit starts from: where the pill and its content are now (an entry may be under way). */
export interface ExitStart {
  scale: string;
  /** The content's opacity, or nothing if it's already out of sight */
  content?: string;
  /** The scale it ends at: 0, or what the stylesheet says (`--_mp-exit-scale`: a flag goes back into its sidebar at its own size) */
  to?: string;
  /** How long it waits before it goes, in ms: its content's fade and its size change, or what the stylesheet says (`--_mp-exit-wait`: an electron never changes size) */
  wait?: number;
}

export interface ExitPlan {
  pill: { keyframes: Keyframe[]; options: KeyframeAnimationOptions };
  content?: { keyframes: Keyframe[]; options: KeyframeAnimationOptions };
}

/**
 * The pill leaving, as the stylesheet times it: its content fades out, it
 * shrinks to the circle (the size morph), scales out, then stops being
 * visible. The stylesheet does it with delayed transitions, which a restyle
 * of the whole page can cut short: on iOS, the toolbar folding away as the
 * page scrolls resizes the viewport, and the pill vanished at once instead.
 * Played by script on top, the exit keeps its course. Pure, so it can be tested.
 */
export function planExit(start: ExitStart, timings: MorphTimings, exit: number): ExitPlan | null {
  const wait = start.wait ?? timings.fade + timings.change;
  const total = wait + exit;
  if (exit <= 0 || total <= 0) return null;
  const plan: ExitPlan = {
    pill: {
      keyframes: [
        { scale: start.scale, visibility: "visible" },
        { scale: start.scale, visibility: "visible", offset: wait / total, easing: "ease-in" },
        { scale: start.to ?? "0", visibility: "visible" },
      ],
      options: { id: EXIT, duration: total },
    },
  };
  if (start.content !== undefined && timings.fade > 0) {
    plan.content = {
      keyframes: [{ opacity: start.content }, { opacity: "0" }],
      options: { id: EXIT, duration: timings.fade, easing: "ease-in" },
    };
  }
  return plan;
}

/** The pill's own content: what fades out as it closes (not its icon, panels or a swap's copy). */
const fadingContent = (element: HTMLElement) =>
  [...element.children].filter(
    (child): child is HTMLElement =>
      child instanceof HTMLElement && !["icon", "panel", "outgoing"].includes(child.getAttribute("data-mp") ?? ""),
  );

/** Plays the exit on the pill that has just been hidden. */
function playExit(element: HTMLElement, timings: MorphTimings): Animation[] {
  // From where a return under way had got to
  const style = getComputedStyle(element);
  const scale = style.scale && style.scale !== "none" ? style.scale : "1";
  cancel(element, EXIT, true);
  const content = fadingContent(element);
  const opacity = content.length > 0 ? getComputedStyle(content[0]).opacity : "0";
  const exit = parseDuration(style.getPropertyValue("--_mp-exit"), 300);
  const to = style.getPropertyValue("--_mp-exit-scale").trim() || undefined;
  const waitValue = style.getPropertyValue("--_mp-exit-wait").trim();
  const wait = waitValue ? parseDuration(waitValue, timings.fade + timings.change) : undefined;
  const plan = planExit({ scale, content: Number(opacity) > 0 ? opacity : undefined, to, wait }, timings, exit);
  if (!plan) return [];
  const animations = [element.animate(plan.pill.keyframes, plan.pill.options)];
  if (plan.content) {
    const { keyframes, options } = plan.content;
    for (const child of content) animations.push(child.animate(keyframes, options));
  }
  return animations;
}

const readSize = (element: HTMLElement): Size => ({ width: element.offsetWidth, height: element.offsetHeight });

/**
 * Its size once what's changing inside it has got there: a label folding as a panel closes is still
 * open when the pill measures where it's going (a transition). Measured then on a copy laid out with
 * no transitions, so the pill goes there in one motion, instead of shrinking, then jumping (or
 * settling in a second step) as the label folds.
 */
function readSettledSize(element: HTMLElement): Size {
  const changing =
    typeof CSSTransition !== "undefined" &&
    (element.getAnimations?.({ subtree: true }) ?? []).some((animation) => animation instanceof CSSTransition && animation.effect instanceof KeyframeEffect && animation.effect.target !== element);
  if (!changing || element.tagName === "DIALOG") return readSize(element);
  return onCopy(element, readSize, (copy) => {
    // Laid out as the pill is: an action under the pointer or focused keeps its label open
    const actions = element.querySelectorAll('[data-mp="action"]');
    copy.querySelectorAll('[data-mp="action"]').forEach((action, index) => {
      if (actions[index]?.matches(":hover, :focus-visible")) action.setAttribute("data-pointed", "");
    });
  });
}

/**
 * A copy of the pill laid out next to it as it ends up: hidden, with no transitions nor animations
 * (`[data-mp-measure]`), sharing no id or radio group with it. `read` measures it, then it's gone.
 */
export function onCopy<T>(element: HTMLElement, read: (copy: HTMLElement) => T, prepare?: (copy: HTMLElement) => void): T {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("[id], [name]").forEach((node) => {
    node.removeAttribute("id");
    node.removeAttribute("name");
  });
  copy.removeAttribute("id");
  copy.setAttribute("data-mp-measure", "");
  copy.inert = true;
  copy.style.visibility = "hidden";
  copy.style.pointerEvents = "none";
  prepare?.(copy);
  element.after(copy);
  try {
    return read(copy);
  } finally {
    copy.remove();
  }
}

/** Stops the pill's animations with this id (and the ones in it). Returns whether anything ran. */
export function cancel(element: HTMLElement, id: string, subtree?: boolean): boolean {
  let cancelled = false;
  for (const animation of element.getAnimations?.({ subtree }) ?? []) {
    if (animation.id === id) {
      animation.cancel();
      cancelled = true;
    }
  }
  return cancelled;
}

/**
 * Stops the size animations running on the pill (and in it), and drops the
 * copy of the content a swap slides out (but `keep`). Returns whether anything ran.
 */
function stopMorphs(element: HTMLElement, keep?: Element): boolean {
  let stopped = cancel(element, MORPH, true);
  for (const outgoing of element.querySelectorAll(':scope > [data-mp="outgoing"]')) {
    if (outgoing !== keep) {
      outgoing.remove();
      stopped = true;
    }
  }
  return stopped;
}

/**
 * The size to the fraction of a pixel (offsetWidth rounds it): the copy of a
 * message that just fits would wrap otherwise. An open pill isn't scaled.
 */
const readExactSize = (element: HTMLElement): Size => {
  const { width, height } = element.getBoundingClientRect();
  return { width, height };
};

/** Where the content sits along the pill's inline axis while it resizes: the side that stays put. */
export type SwapAnchor = "start" | "center" | "end";

export interface SwapPlan {
  pill: { keyframes: Keyframe[]; options: KeyframeAnimationOptions };
  outgoing: { keyframes: Keyframe[]; options: KeyframeAnimationOptions };
  /** For each incoming child, from its natural (final) width */
  incoming: (width: number) => { keyframes: Keyframe[]; options: KeyframeAnimationOptions };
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
  if (!element || element.hasAttribute("data-unstyled") || !element.animate || prefersReducedMotion()) return null;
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
  for (const node of outgoing.querySelectorAll("[id], [name]")) {
    node.removeAttribute("id");
    node.removeAttribute("name");
  }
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
  const plan = planSwap(from, readExactSize(element), readMorphTimings(element), anchor, down);
  const done = () => outgoing.remove();
  if (!plan) return done();
  const incoming = [...element.children].filter((child) => child !== outgoing);
  const widths = incoming.map((child) => child.getBoundingClientRect().width);
  element.animate(plan.pill.keyframes, plan.pill.options);
  incoming.forEach((child, index) => {
    const { keyframes, options } = plan.incoming(widths[index]);
    child.animate(keyframes, options);
  });
  outgoing.animate(plan.outgoing.keyframes, plan.outgoing.options).finished.then(done, done);
}

export function readMorphTimings(element: HTMLElement): MorphTimings {
  const style = getComputedStyle(element);
  return {
    fade: parseDuration(style.getPropertyValue("--_mp-fade"), 150),
    change: parseDuration(style.getPropertyValue("--_mp-change"), 250),
  };
}

function readPanel(pill: HTMLElement): { element: HTMLElement; box: PanelBox } | undefined {
  // The open one, or the one closing: it's still displayed while it fades
  const shown = [...pill.querySelectorAll<HTMLElement>(':scope > [data-mp="panel"]')].filter(
    (panel) => getComputedStyle(panel).display !== "none",
  );
  const element = shown.find((panel) => panel.hasAttribute("data-open")) ?? shown[0];
  if (!element) return undefined;
  const pillRect = pill.getBoundingClientRect();
  const rect = element.getBoundingClientRect();
  return {
    element,
    box: { top: rect.top - pillRect.top, width: rect.width, rtl: getComputedStyle(pill).direction === "rtl" },
  };
}

/**
 * A panel opening, held at its start (`holdOpening`) while what makes room for it moves out of the
 * way (an electron going into the pill, magic-pill/satellites), then played again (`replayOpening`)
 * to the size it has once that room is free: one motion. It opened part way as the electron went
 * in, then widened again once it was in (A36).
 */
export function holdOpening(element: HTMLElement): boolean {
  let held = false;
  for (const animation of element.getAnimations?.({ subtree: true }) ?? []) {
    if (animation.id !== MORPH) continue;
    animation.pause();
    animation.currentTime = 0;
    held = true;
  }
  return held;
}

/** The opening `holdOpening` held, from where it's held to the pill's size now. Whether one was held. */
export function replayOpening(element: HTMLElement): boolean {
  const held = (element.getAnimations?.({ subtree: true }) ?? []).filter((animation) => animation.id === MORPH && animation.playState === "paused");
  if (held.length === 0) return false;
  // As drawn, held at its first frame
  const from = readSize(element);
  cancel(element, MORPH, true);
  if (prefersReducedMotion()) return true;
  const to = readSettledSize(element);
  const panel = readPanel(element);
  const plan = planMorph(from, to, "compact", "panel", readMorphTimings(element), panel?.box);
  if (!plan) return true;
  const options = { ...plan.options, id: MORPH };
  element.animate(plan.pill, options);
  if (plan.panel && panel) {
    panel.element.animate(plan.panel, options);
    const footer = panel.element.querySelector<HTMLElement>('[data-mp="panel-footer"]');
    if (footer) footer.animate([{ position: "relative" }, { position: "relative" }], options);
  }
  return true;
}

/**
 * Animates the pill's size on each presence change. Off for `unstyled` pills,
 * with reduced motion, and where the Web Animations API is missing.
 */
export function useSizeMorph(
  rootRef: RefObject<HTMLElement | null>,
  presence: PillPresence,
  enabled: boolean,
  /** The size on screen, kept up to date between changes */
  lastSize: RefObject<Size | null>,
) {
  const lastPresence = useRef(presence);
  const running = useRef<Animation[]>([]);
  // The open panel's box: once it closes, it's out of the flow and can't be measured as it was
  const openPanel = useRef<PanelBox | undefined>(undefined);

  useIsomorphicLayoutEffect(() => {
    const element = rootRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      // To the fraction of a pixel: rounded down, a closing pill would wrap
      // the message it still shows (not in vertical writing, whose box is turned)
      const size = readSize(element);
      const box = entries?.[0]?.borderBoxSize?.[0];
      const exact = box && { width: box.inlineSize, height: box.blockSize };
      lastSize.current = exact && sameSize(exact, size) ? exact : size;
      if (lastPresence.current === "panel" && running.current.length === 0) openPanel.current = readPanel(element)?.box;
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      running.current.forEach((animation) => animation.cancel());
    };
  }, [rootRef, lastSize]);

  useIsomorphicLayoutEffect(() => {
    const element = rootRef.current;
    const previous = lastPresence.current;
    lastPresence.current = presence;
    if (!element || previous === presence) return;
    if (!enabled || typeof element.animate !== "function" || prefersReducedMotion()) {
      running.current.forEach((animation) => animation.cancel());
      running.current = [];
      return;
    }

    // Interrupted mid-way (by this or a swap): start again from where it is now
    const current = readSize(element);
    const interrupted = stopMorphs(element) || running.current.length > 0;
    const from = interrupted ? current : lastSize.current;
    running.current.forEach((animation) => animation.cancel());
    running.current = [];
    const to = readSettledSize(element);
    lastSize.current = to;
    if (!from) return;

    const panel = readPanel(element);
    if (presence === "panel") openPanel.current = panel?.box;
    const panelBox = previous === "panel" ? openPanel.current : panel?.box;
    const timings = readMorphTimings(element);
    const plan = planMorph(from, to, previous, presence, timings, panelBox);
    const animations: Animation[] = [];
    if (plan) {
      const hold = holdMessages(element);
      const options = { ...plan.options, id: MORPH };
      animations.push(element.animate(plan.pill, options));
      if (plan.panel && panel) {
        animations.push(panel.element.animate(plan.panel, options));
        // The close button sticks to the bottom of a scrolling panel: while the
        // pill resizes, it stays with the content instead of riding the edge
        const footer = panel.element.querySelector<HTMLElement>('[data-mp="panel-footer"]');
        if (footer) animations.push(footer.animate([{ position: "relative" }, { position: "relative" }], options));
      }
      // Growing into an open pill: its message is laid out at its final width
      // from the start (the pill clips it), instead of wrapping on many lines
      // in the narrow pill and unwrapping just as it fades in
      if (!CLOSED.has(presence) && presence !== "panel") animations.push(...hold(options));
      if (plan.content) {
        const { keyframes, options } = plan.content;
        for (const child of element.children) {
          if (child !== panel?.element) animations.push(child.animate(keyframes, { ...options, id: MORPH }));
        }
      }
    }
    // Leaving: from a circle too, which has no size to change
    if (presence === "hidden") animations.push(...playExit(element, timings));
    if (animations.length === 0) return;
    running.current = animations;
    void animations[0].finished
      .then(() => {
        if (running.current !== animations) return;
        running.current = [];
        // Its content changed size meanwhile (a navbar folding its labels for the room it has, a frame
        // after it was measured): it gets there smoothly, instead of jumping as the animation lets go
        const now = readSize(element);
        if (CLOSED.has(presence) || (Math.abs(now.width - to.width) <= 1 && Math.abs(now.height - to.height) <= 1)) return;
        lastSize.current = now;
        running.current = [
          element.animate(
            [
              { width: `${to.width}px`, height: `${to.height}px` },
              { width: `${now.width}px`, height: `${now.height}px` },
            ],
            { id: MORPH, duration: timings.change, easing: "ease-in-out" },
          ),
        ];
      })
      .catch(() => {
        // Cancelled by the next change
      });
  }, [rootRef, presence, enabled, lastSize]);
}

/**
 * When the pill is asked back before its exit is over: the exit played by
 * script stops, and the pill grows back from the scale it had got to, as
 * the stylesheet's entry does. The stylesheet can't do it here: browsers
 * don't turn a transition back once a script has animated the same property,
 * so it would carry on scaling out first. Its leftover transition is dropped.
 */
export class ExitWatch extends Component<{ presence: PillPresence; target: RefObject<HTMLElement | null> }> {
  getSnapshotBeforeUpdate(previous: Readonly<{ presence: PillPresence }>): string | null {
    const element = this.props.target.current;
    if (!element || previous.presence !== "hidden" || this.props.presence === "hidden") return null;
    const exit = (element.getAnimations?.() ?? []).filter(({ id }) => id === EXIT);
    if (exit.length === 0) return null;
    // Where it is on screen, before the page changes
    const { scale } = getComputedStyle(element);
    cancel(element, EXIT, true);
    return scale && scale !== "none" ? scale : "1";
  }

  componentDidUpdate(_props: unknown, _state: unknown, scale: string | null) {
    const element = this.props.target.current;
    if (scale === null || !element) return;
    for (const animation of element.getAnimations()) {
      if ((animation as CSSTransition).transitionProperty === "scale") animation.cancel();
    }
    if (Number(scale) >= 1) return;
    const style = getComputedStyle(element);
    const enter = parseDuration(style.getPropertyValue("--_mp-enter"), 500);
    // Shortened by how far it had gone, as browsers do when they turn a transition back.
    // Tagged with the exit: hiding again stops it
    element.animate([{ scale }, { scale: "1" }], {
      id: EXIT,
      duration: enter * Math.min(1, 1 - Number(scale)),
      easing: style.getPropertyValue("--_mp-ease-enter").trim() || "ease-out",
    });
  }

  render() {
    return null;
  }
}


/**
 * The pill moved to another placement (or orientation): it travels there
 * from where it was (`from`), resizing on the way if its size changed.
 */
export function animateMove(element: HTMLElement, from: DOMRect) {
  if (!from.width || element.hasAttribute("data-unstyled") || !element.animate || prefersReducedMotion()) return;
  cancel(element, MOVE);
  const to = readExactSize(element);
  const resized = !sameSize(from, to);
  const hold = holdMessages(element);
  // Where its new placement puts it at its former size: the move starts there
  const style = element.style.cssText;
  if (resized) Object.assign(element.style, sized(from));
  const start = element.getBoundingClientRect();
  element.style.cssText = style;
  const shift = `${from.left - start.left}px ${from.top - start.top}px`;
  const { fade, change } = readMorphTimings(element);
  const options: KeyframeAnimationOptions = { id: MOVE, duration: fade + change, easing: EASING };
  // Added to the pill's own translate (its satellites' shift, which may change on the way, with a
  // shift of their own added too): replacing it, the pill travelled without it, then jumped by it
  element.animate([{ translate: shift }, { translate: "0px 0px" }], { ...options, composite: "add" });
  if (resized) {
    element.animate([sized(from), sized(to)], options);
    hold(options);
  }
}

/**
 * Remembers where the pill is just before its placement changes (React calls
 * this before it updates the page), then moves it from there.
 */
export class PlacementWatch extends Component<{ placement: string; target: RefObject<HTMLElement | null> }> {
  getSnapshotBeforeUpdate(previous: Readonly<{ placement: string }>): DOMRect | null {
    return previous.placement !== this.props.placement ? (this.props.target.current?.getBoundingClientRect() ?? null) : null;
  }

  componentDidUpdate(_props: unknown, _state: unknown, from: DOMRect | null) {
    const element = this.props.target.current;
    if (from && element) animateMove(element, from);
  }

  render() {
    return null;
  }
}
