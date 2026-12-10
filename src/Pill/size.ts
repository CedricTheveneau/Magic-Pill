// The pill's size, as the motions that change it read it, hold it and set it:
// with its real width and height, never a scale(), which would distort the
// corners.
import { measureCopy } from "../utils/copy";
import { UNBOUND, cancel } from "../utils/motion";

export interface Size {
  width: number;
  height: number;
}

/** Tags the animations that change the pill's size, so a size change can stop the one before it. */
export const MORPH = "mp-morph";

/** Rounded up: a hair narrower, and a message that just fits would wrap. */
export const px = (value: number) => `${Math.max(0, Math.ceil(value * 100) / 100)}px`;
/**
 * The pill at a size. Nothing in the stylesheet may cap it meanwhile (the
 * circle clamps both axes, a panel scrolls past a maximum height).
 */
export const sized = (size: Size): Keyframe => ({
  ...UNBOUND,
  overflow: "hidden",
  width: px(size.width),
  height: px(size.height),
});
/**
 * A part held at its final width while the pill resizes, so a message doesn't
 * rewrap at every frame.
 */
export const held = (width: number): Keyframe => ({ flexShrink: 0, width: px(width) });

/**
 * Measures the pill's messages now (at their final width: before the pill's
 * own animation starts), to hold them there during an animation.
 */
export function holdMessages(element: HTMLElement): (options: KeyframeAnimationOptions) => Animation[] {
  const messages = [...element.querySelectorAll<HTMLElement>(':scope > :is([data-mp="message"], [data-mp="body"], [data-mp="card"])')].map(
    (message) => [message, held(message.getBoundingClientRect().width)] as const,
  );
  return (options) => messages.map(([message, frame]) => message.animate([frame, frame], options));
}
export const sameSize = (a: Size, b: Size) => Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1;

export const readSize = (element: HTMLElement): Size => ({ width: element.offsetWidth, height: element.offsetHeight });

/**
 * The size to the fraction of a pixel (offsetWidth rounds it): the copy of a
 * message that just fits would wrap otherwise. An open pill isn't scaled.
 */
export const readExactSize = (element: HTMLElement): Size => {
  const { width, height } = element.getBoundingClientRect();
  return { width, height };
};

/**
 * A copy of the pill laid out next to it as it ends up: hidden, with no transitions nor animations
 * (`[data-mp-measure]`), sharing no id or radio group with it. `read` measures it, then it's gone.
 */
export function onCopy<T>(element: HTMLElement, read: (copy: HTMLElement) => T, prepare?: (copy: HTMLElement) => void): T {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  copy.setAttribute("data-mp-measure", "");
  prepare?.(copy);
  return measureCopy(element, copy, read);
}

/**
 * Stops the size animations running on the pill (and in it), and drops the
 * copy of the content a swap slides out (but `keep`). Returns whether anything ran.
 */
export function stopMorphs(element: HTMLElement, keep?: Element): boolean {
  let stopped = cancel(element, MORPH, true);
  for (const outgoing of element.querySelectorAll(':scope > [data-mp="outgoing"]')) {
    if (outgoing !== keep) {
      outgoing.remove();
      stopped = true;
    }
  }
  return stopped;
}
