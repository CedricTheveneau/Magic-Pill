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

export const isRunning = ({ playState }: Animation): boolean => playState === "running";

/** Stops the element's animations with this id (and the ones in it). Returns whether anything ran. */
export function cancel(element: Element, id: string, subtree?: boolean): boolean {
  const tagged = taggedAnimations(element, id, { subtree });
  tagged.forEach((animation) => animation.cancel());
  return tagged.length > 0;
}

/**
 * The animations that fill (forwards or both), by element. Chromium forgets one that has finished once no
 * script holds it: its last keyframe stays on the element, but getAnimations() no longer lists it, so
 * nothing can stop it (a satellite that went in came out again at its tucked scale). Held here as long as
 * their element is, until they're cancelled or replaced.
 */
const filling = new WeakMap<Element, Set<Animation>>();

/** Plays keyframes on the element. One that fills goes through here (see `filling`). */
export function animate(element: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions): Animation {
  const animation = element.animate(keyframes, options);
  if (options.fill === "forwards" || options.fill === "both") hold(element, animation);
  return animation;
}

function hold(element: Element, animation: Animation) {
  const held = filling.get(element) ?? new Set<Animation>();
  // Those that no longer show: cancelled, or replaced by a later one on the same properties
  for (const old of held) {
    if (old.playState === "idle" || old.replaceState === "removed") held.delete(old);
  }
  held.add(animation);
  filling.set(element, held);
}

/** What an element plays, planned before it does. */
export interface Motion {
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
}

export const play = (element: Element, { keyframes, options }: Motion): Animation => animate(element, keyframes, options);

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
  return animate(element, [{ translate: `${x}px ${y}px` }, { translate: "0px 0px" }], {
    easing: EASING,
    composite: "add",
    ...options,
  });
}

/** Calls `draw` at every frame with the time since now (ms), until it returns false. Returns a function that stops it. */
export function everyFrame(draw: (elapsed: number) => boolean): () => void {
  const startedAt = performance.now();
  const step = (now: number) => {
    if (draw(now - startedAt)) frame = requestAnimationFrame(step);
  };
  let frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}
