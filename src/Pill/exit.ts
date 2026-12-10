"use client"
// The pill leaving: the stylesheet's own exit, played by script on top, and
// the way back when it's asked for before it's over.
import { Component, type RefObject } from "react";

import type { PillPresence } from "./types";
import { cancel, play, taggedAnimations, type Motion } from "../utils/motion";
import { parseDuration, readTimings, type Timings } from "../utils/timing";
import type { MorphTimings } from "./morph";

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
  pill: Motion;
  content?: Motion;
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
export function playExit(element: HTMLElement, timings: Timings): Animation[] {
  // From where a return under way had got to
  const style = getComputedStyle(element);
  const scale = style.scale && style.scale !== "none" ? style.scale : "1";
  cancel(element, EXIT, true);
  const content = fadingContent(element);
  const opacity = content.length > 0 ? getComputedStyle(content[0]).opacity : "0";
  const to = style.getPropertyValue("--_mp-exit-scale").trim() || undefined;
  const waitValue = style.getPropertyValue("--_mp-exit-wait").trim();
  const wait = waitValue ? parseDuration(waitValue, timings.fade + timings.change) : undefined;
  const plan = planExit({ scale, content: Number(opacity) > 0 ? opacity : undefined, to, wait }, timings, timings.exit);
  if (!plan) return [];
  return [play(element, plan.pill), ...(plan.content ? content.map((child) => play(child, plan.content!)) : [])];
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
    if (taggedAnimations(element, EXIT).length === 0) return null;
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
    const { enter } = readTimings(element);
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
