// What every animation played by script shares: whether an element can be
// animated now, finding and stopping its animations, and the keyframes that
// come back (a size nothing caps, a slide from an offset).
import { prefersReducedMotion } from "./timing";

export const EASING = "ease-in-out";

/** Whether to animate the element: not with reduced motion, nor without the Web Animations API. */
export const canAnimate = (element: Element): boolean => typeof element.animate === "function" && !prefersReducedMotion();

/** The element's animations (none without the Web Animations API). */
export const animationsOf = (element: Element, options?: GetAnimationsOptions): Animation[] => element.getAnimations?.(options) ?? [];

/** The ones tagged with this id. */
export const taggedAnimations = (element: Element, id: string, options?: GetAnimationsOptions): Animation[] =>
  animationsOf(element, options).filter((animation) => animation.id === id);

/** Stops the element's animations with this id (and the ones in it). Returns whether anything ran. */
export function cancel(element: Element, id: string, subtree?: boolean): boolean {
  const tagged = taggedAnimations(element, id, { subtree });
  tagged.forEach((animation) => animation.cancel());
  return tagged.length > 0;
}

/**
 * No bound on the size, for keyframes that set it: the stylesheet's caps (the
 * circle clamps both axes) or another animation's would win over it.
 */
export const UNBOUND = { minWidth: "0px", minHeight: "0px", maxWidth: "none", maxHeight: "none" } as const;

export interface Offset {
  x: number;
  y: number;
}

/** Slides the element from an offset to its spot, added to whatever else moves it. */
export function slideFrom(element: Element, { x, y }: Offset, options: KeyframeAnimationOptions): Animation {
  return element.animate([{ translate: `${x}px ${y}px` }, { translate: "0px 0px" }], {
    easing: EASING,
    composite: "add",
    ...options,
  });
}
