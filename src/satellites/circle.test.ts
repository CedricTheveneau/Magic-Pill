import { describe, expect, it } from "vitest";

import { circleSpot, closeToCircle, drawnAsCircle, openFromCircle } from "./circle";

const TIMINGS = { fade: 150, change: 250 };

/** An element whose animations are kept as WAAPI keeps them, until cancelled */
function watched(width: number, height: number) {
  const element = document.createElement("div");
  element.append(document.createElement("span"));
  let animations: Animation[] = [];
  Object.defineProperty(element, "offsetWidth", { value: width });
  Object.defineProperty(element, "offsetHeight", { value: height });
  Object.assign(element, {
    animate: (_frames: Keyframe[], options: KeyframeAnimationOptions) => {
      const animation = {
        id: options.id ?? "",
        effect: { getTiming: () => ({ delay: options.delay ?? 0 }) },
        cancel: () => (animations = animations.filter((other) => other !== animation)),
      } as unknown as Animation;
      animations.push(animation);
      return animation;
    },
    getAnimations: () => animations,
  });
  return { element, cancelAll: () => [...animations].forEach((animation) => animation.cancel()) };
}

describe("drawnAsCircle", () => {
  it("is true while they open from a circle, and once that's cancelled no longer", () => {
    const { element, cancelAll } = watched(240, 72);
    expect(drawnAsCircle(element)).toBe(false);
    openFromCircle(element, TIMINGS, 500, "bottom");
    // Drawn at the circle's size meanwhile: a pass reading their size then read 72 px, not 240 (round 4, C1)
    expect(drawnAsCircle(element)).toBe(true);
    cancelAll();
    expect(drawnAsCircle(element)).toBe(false);
  });

  it("is true while they close to a circle, and while they stay one", () => {
    const { element } = watched(72, 240);
    closeToCircle(element, 72, 240, 300, "bottom", TIMINGS);
    expect(drawnAsCircle(element)).toBe(true);
  });

  it("isn't set by other animations on them", () => {
    const { element } = watched(240, 72);
    element.animate([{ opacity: 0 }, { opacity: 1 }], { id: "mp-split", duration: 300 });
    expect(drawnAsCircle(element)).toBe(false);
  });
});

describe("circleSpot", () => {
  it("is their circle at the host's level: against the screen's edge across it, in their middle along it", () => {
    const column = { left: 30, top: 580, width: 72, height: 240 };
    expect(circleSpot("bottom")(column)).toEqual({ left: 30, top: 748, width: 72, height: 72 });
    expect(circleSpot("top")(column)).toEqual({ left: 30, top: 580, width: 72, height: 72 });
    const row = { left: 100, top: 20, width: 240, height: 72 };
    expect(circleSpot("bottom")(row)).toEqual({ left: 184, top: 20, width: 72, height: 72 });
    expect(circleSpot("right")(row)).toEqual({ left: 268, top: 20, width: 72, height: 72 });
    expect(circleSpot("left")(row)).toEqual({ left: 100, top: 20, width: 72, height: 72 });
  });
});
