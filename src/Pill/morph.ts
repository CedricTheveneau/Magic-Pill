"use client"
// The pill's size animation. A pill's size follows its content, and CSS
// transitions don't run on content-driven size changes (a message wrapping to
// three lines, a panel opening): the pill would jump. So when the presence
// changes, the pill is animated from the size it had on screen to its new
// natural size, with its real width and height (never a scale(), which would
// distort the corners). The corners follow by themselves: the stylesheet gives
// the pill a fixed radius, and the browser shrinks it to half the height while
// the pill is smaller than that.
import { useRef, type RefObject } from "react";

import { playExit } from "./exit";
import { isClosed } from "./presence";
import { MORPH, holdMessages, onCopy, px, readSize, sameSize, sized, stopMorphs, type Size } from "./size";
import type { PillPresence } from "./types";
import { EASING, animationsOf, canAnimate, type Motion } from "../utils/motion";
import { isRtl, onResize } from "../utils/page";
import { useIsomorphicLayoutEffect } from "../utils/react";
import { readTimings, type Timings } from "../utils/timing";

export type MorphTimings = Pick<Timings, "fade" | "change">;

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
  content?: Motion;
}

/** The length of the fading edge over the panel's clipped content. */
const EDGE = 48;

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
  const delay = isClosed(next) && !isClosed(previous) ? timings.fade : 0;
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
  if (closing && !isClosed(next)) {
    const total = timings.change + timings.fade;
    plan.content = {
      keyframes: [{ opacity: 0 }, { opacity: 0, offset: timings.change / total }, { opacity: 1 }],
      options: { duration: total, easing: "ease-out" },
    };
  }
  return plan;
}

/**
 * Its size once what's changing inside it has got there: a label folding as a panel closes is still
 * open when the pill measures where it's going (a transition). Measured then on a copy laid out with
 * no transitions, so the pill goes there in one motion, instead of shrinking, then jumping (or
 * settling in a second step) as the label folds.
 */
function readSettledSize(element: HTMLElement): Size {
  const changing =
    typeof CSSTransition !== "undefined" &&
    animationsOf(element, { subtree: true }).some((animation) => animation instanceof CSSTransition && animation.effect instanceof KeyframeEffect && animation.effect.target !== element);
  if (!changing || element.tagName === "DIALOG") return readSize(element);
  return onCopy(element, readSize, (copy) => {
    // Laid out as the pill is: an action under the pointer or focused keeps its label open
    const actions = element.querySelectorAll('[data-mp="action"]');
    copy.querySelectorAll('[data-mp="action"]').forEach((action, index) => {
      if (actions[index]?.matches(":hover, :focus-visible")) action.setAttribute("data-pointed", "");
    });
  });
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
    box: { top: rect.top - pillRect.top, width: rect.width, rtl: isRtl(pill) },
  };
}

/** Plays the plan on the pill and what's in it. Its own size animation comes first. */
function playMorph(element: HTMLElement, plan: MorphPlan, next: PillPresence, panel?: HTMLElement): Animation[] {
  const hold = holdMessages(element);
  const options = { ...plan.options, id: MORPH };
  const animations = [element.animate(plan.pill, options)];
  if (plan.panel && panel) {
    animations.push(panel.animate(plan.panel, options));
    // The close button sticks to the bottom of a scrolling panel: while the
    // pill resizes, it stays with the content instead of riding the edge
    const footer = panel.querySelector('[data-mp="panel-footer"]');
    if (footer) animations.push(footer.animate([{ position: "relative" }, { position: "relative" }], options));
  }
  // Growing into an open pill: its message is laid out at its final width
  // from the start (the pill clips it), instead of wrapping on many lines
  // in the narrow pill and unwrapping just as it fades in
  if (!isClosed(next) && next !== "panel") animations.push(...hold(options));
  if (plan.content) {
    const { keyframes, options } = plan.content;
    for (const child of element.children) {
      if (child !== panel) animations.push(child.animate(keyframes, { ...options, id: MORPH }));
    }
  }
  return animations;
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
  const stopRunning = () => {
    running.current.forEach((animation) => animation.cancel());
    running.current = [];
  };

  useIsomorphicLayoutEffect(() => {
    const element = rootRef.current;
    if (!element) return;
    const stopFollowing = onResize([element], (entries) => {
      // To the fraction of a pixel: rounded down, a closing pill would wrap
      // the message it still shows (not in vertical writing, whose box is turned)
      const size = readSize(element);
      const box = entries?.[0]?.borderBoxSize?.[0];
      const exact = box && { width: box.inlineSize, height: box.blockSize };
      lastSize.current = exact && sameSize(exact, size) ? exact : size;
      if (lastPresence.current === "panel" && running.current.length === 0) openPanel.current = readPanel(element)?.box;
    });
    return () => {
      stopFollowing();
      stopRunning();
    };
  }, [rootRef, lastSize]);

  useIsomorphicLayoutEffect(() => {
    const element = rootRef.current;
    const previous = lastPresence.current;
    lastPresence.current = presence;
    if (!element || previous === presence) return;
    if (!enabled || !canAnimate(element)) return stopRunning();

    // Interrupted mid-way (by this or a swap): start again from where it is now
    const current = readSize(element);
    const interrupted = stopMorphs(element) || running.current.length > 0;
    const from = interrupted ? current : lastSize.current;
    stopRunning();
    const to = readSettledSize(element);
    lastSize.current = to;
    if (!from) return;

    const panel = readPanel(element);
    if (presence === "panel") openPanel.current = panel?.box;
    const panelBox = previous === "panel" ? openPanel.current : panel?.box;
    const timings = readTimings(element);
    const plan = planMorph(from, to, previous, presence, timings, panelBox);
    const animations = plan ? playMorph(element, plan, presence, panel?.element) : [];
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
        if (isClosed(presence) || (Math.abs(now.width - to.width) <= 1 && Math.abs(now.height - to.height) <= 1)) return;
        lastSize.current = now;
        const settle = element.animate(
          [
            { width: `${to.width}px`, height: `${to.height}px` },
            { width: `${now.width}px`, height: `${now.height}px` },
          ],
          { id: MORPH, duration: timings.change, easing: EASING },
        );
        running.current = [settle];
        // Once there, nothing's under way: left listed, the next change took itself for an interruption,
        // started from the size the pill already had for it, and jumped (an iPhone's modal closing)
        void settle.finished
          .then(() => {
            if (running.current[0] === settle) running.current = [];
          })
          .catch(() => {});
      })
      .catch(() => {
        // Cancelled by the next change
      });
  }, [rootRef, presence, enabled, lastSize]);
}

