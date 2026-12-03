import { describe, expect, it, vi } from "vitest";

import { SHIFT, slideInStep } from "./measure";

/** A running animation, as WAAPI gives it, with what slideInStep changes watched */
function running(id: string, currentTime: number, frames: Keyframe[]) {
  const effect = {
    getKeyframes: () => frames.map((frame, index) => ({ ...frame, offset: null, computedOffset: index / (frames.length - 1), easing: "linear", composite: "auto" })),
    setKeyframes: vi.fn(),
    updateTiming: vi.fn(),
  };
  return { id, playState: "running", currentTime, effect } as unknown as Animation & { effect: typeof effect };
}

describe("slideInStep", () => {
  it("puts a slide that has just started on the curve of what resizes the host (A34)", () => {
    const host = document.createElement("div");
    const slide = running(SHIFT, 30, [{ translate: "128px 0px" }, { translate: "0px 0px" }]);
    Object.assign(host, { getAnimations: () => [slide] });
    slideInStep(host, 400, 0.625);
    expect(slide.effect.setKeyframes).toHaveBeenCalledWith([
      { translate: "128px 0px" },
      { translate: "0px 0px", offset: 0.625 },
      { translate: "0px 0px" },
    ]);
    expect(slide.effect.updateTiming).toHaveBeenCalledWith({ duration: 400 });
    expect(slide.currentTime).toBe(0);
  });

  it("the satellites' slides beside it too", () => {
    const host = document.createElement("div");
    Object.assign(host, { getAnimations: () => [] });
    const electron = document.createElement("div");
    electron.dataset.mp = "pill";
    electron.dataset.satellite = "electron";
    const slide = running(SHIFT, 0, [{ translate: "6px 0px" }, { translate: "0px 0px" }]);
    Object.assign(electron, { getAnimations: () => [slide] });
    document.body.append(electron);
    slideInStep(host, 400, 0.625);
    expect(slide.effect.updateTiming).toHaveBeenCalledWith({ duration: 400 });
    electron.remove();
  });

  it("leaves alone a slide well under way, another animation, and a length animating", () => {
    const host = document.createElement("div");
    const old = running(SHIFT, 500, [{ translate: "128px 0px" }, { translate: "0px 0px" }]);
    const other = running("mp-morph", 0, [{ translate: "1px 0px" }, { translate: "0px 0px" }]);
    const length = running(SHIFT, 0, [{ inlineSize: "300px" }, { inlineSize: "400px" }]);
    Object.assign(host, { getAnimations: () => [old, other, length] });
    slideInStep(host, 400, 0.625);
    for (const animation of [old, other, length]) expect(animation.effect.setKeyframes).not.toHaveBeenCalled();
  });
});
