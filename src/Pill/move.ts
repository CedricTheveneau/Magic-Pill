"use client"
// The pill changing placement (or orientation): it travels there.
import { Component, type RefObject } from "react";

import { EASING, canAnimate, cancel, slideFrom } from "../utils/motion";
import { readTimings } from "../utils/timing";
import { holdMessages, readExactSize, sameSize, sized } from "./size";

/** Tags the placement animation, which runs alongside the size ones. */
export const MOVE = "mp-move";

/**
 * The pill moved to another placement (or orientation): it travels there
 * from where it was (`from`), resizing on the way if its size changed.
 */
export function animateMove(element: HTMLElement, from: DOMRect) {
  if (!from.width || element.hasAttribute("data-unstyled") || !canAnimate(element)) return;
  cancel(element, MOVE);
  const to = readExactSize(element);
  const resized = !sameSize(from, to);
  const hold = holdMessages(element);
  // Where its new placement puts it at its former size: the move starts there
  const style = element.style.cssText;
  if (resized) Object.assign(element.style, sized(from));
  const start = element.getBoundingClientRect();
  element.style.cssText = style;
  const shift = { x: from.left - start.left, y: from.top - start.top };
  const { fade, change } = readTimings(element);
  const options: KeyframeAnimationOptions = { id: MOVE, duration: fade + change, easing: EASING };
  // Added to the pill's own translate (its satellites' shift, which may change on the way, with a
  // shift of their own added too): replacing it, the pill travelled without it, then jumped by it
  slideFrom(element, shift, options);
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
