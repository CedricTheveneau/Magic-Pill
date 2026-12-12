import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { atEdgeOf, DROPLET, dropShadow, gooAmount, playNecks, playOrbit, playSplit, splitEasing, springEasing, tuckedOffset } from "./goo";

describe("the curves", () => {
  it("bouncy is a spring that overshoots and settles at 1", () => {
    const curve = springEasing();
    const values = /^linear\((.*)\)$/.exec(curve)![1].split(", ").map(Number);
    expect(values[0]).toBe(0);
    expect(values[values.length - 1]).toBe(1);
    expect(Math.max(...values)).toBeGreaterThan(1);
  });

  it("reads --mp-ease-split: a name, or any easing", () => {
    expect(splitEasing("")).toBe(springEasing());
    expect(splitEasing(" bouncy ")).toBe(springEasing());
    expect(splitEasing("pop")).toBe("cubic-bezier(0.34, 1.56, 0.64, 1)");
    expect(splitEasing("smooth")).toBe("cubic-bezier(0.42, 0, 0.58, 1)");
    expect(splitEasing("ease-out")).toBe("ease-out");
  });

  it("only needs goo while the neck forms, none at the ends", () => {
    expect(gooAmount(0)).toBe(0);
    expect(gooAmount(1)).toBe(0);
    expect(gooAmount(0.4)).toBe(1);
    expect(gooAmount(0.05)).toBeGreaterThan(0);
    expect(gooAmount(0.05)).toBeLessThan(1);
  });
});

describe("tuckedOffset", () => {
  const sidebar = { left: 24, top: 100, width: 72, height: 228 };

  it("hides a circle behind a left sidebar's edge, at full size", () => {
    const circle = { left: 24 + 72 + 16, top: 178, width: 72, height: 72 };
    expect(tuckedOffset(sidebar, circle)).toEqual({ x: -(16 + 72), y: 0, scale: 1 });
  });

  it("the other way for a right sidebar", () => {
    const right = { left: 900, top: 100, width: 72, height: 228 };
    const circle = { left: 900 - 16 - 72, top: 178, width: 72, height: 72 };
    expect(tuckedOffset(right, circle)).toEqual({ x: 16 + 72, y: 0, scale: 1 });
  });

  it("under a pill, it comes out of its bottom edge", () => {
    const pill = { left: 100, top: 100, width: 72, height: 228 };
    const below = { left: 100, top: 100 + 228 + 16, width: 72, height: 72 };
    expect(tuckedOffset(pill, below)).toEqual({ x: 0, y: -(16 + 72), scale: 1 });
  });

  it("starts smaller when asked, or when it's longer than the anchor is thick", () => {
    const circle = { left: 112, top: 178, width: 72, height: 72 };
    expect(tuckedOffset(sidebar, circle, 0.5)).toEqual({ x: 96 - 18 - 148, y: 0, scale: 0.5 });
    const long = { left: 112, top: 178, width: 300, height: 72 };
    expect(tuckedOffset(sidebar, long)).toEqual({ x: 96 - 36 - 262, y: 0, scale: 0.24 });
  });

  it("an upright column beside a pill goes into the pill, not level with its own middle (A37)", () => {
    // The page's actions standing upright to the right of a bottom pill, their middle well above it
    const pill = { left: 32, top: 756, width: 240, height: 72 };
    const column = { left: 289, top: 588, width: 72, height: 240 };
    const { x, y, scale } = tuckedOffset(pill, column, 0.15);
    const middle = { x: column.left + column.width / 2 + x, y: column.top + column.height / 2 + y };
    // Its droplet ends inside the pill's height, by its end, instead of 70 px above it
    expect(middle.y - (column.height * scale) / 2).toBeGreaterThanOrEqual(pill.top);
    expect(middle.y + (column.height * scale) / 2).toBeLessThanOrEqual(pill.top + pill.height);
    expect(middle.x + (column.width * scale) / 2).toBeCloseTo(pill.left + pill.width);
  });

  it("an electron above a pill's end goes into the pill, not past its end", () => {
    const pill = { left: 32, top: 756, width: 240, height: 72 };
    const above = { left: 250, top: 668, width: 72, height: 72 };
    const { x, scale } = tuckedOffset(pill, above, 0.15);
    expect(above.left + above.width / 2 + x + (above.width * scale) / 2).toBeLessThanOrEqual(pill.left + pill.width);
  });
});

describe("dropShadow", () => {
  it("reads the first outer shadow", () => {
    expect(dropShadow("rgba(20, 20, 20, 0.45) 0px 8px 8px 0px")).toEqual({ color: "rgba(20, 20, 20, 0.45)", x: 0, y: 8, blur: 8 });
  });

  it("skips a theme's inset rim", () => {
    expect(dropShadow("rgba(255, 255, 255, 0.3) 0px 0px 0px 1px inset, color(srgb 0.08 0.08 0.08 / 0.28) 0px 8px 20px 0px")).toEqual({
      color: "color(srgb 0.08 0.08 0.08 / 0.28)",
      x: 0,
      y: 8,
      blur: 20,
    });
  });

  it("none is none", () => {
    expect(dropShadow("none")).toBeNull();
    expect(dropShadow("")).toBeNull();
  });
});

describe("playSplit", () => {
  let animate: ReturnType<typeof vi.fn>;
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const pills = () => {
    const anchor = document.createElement("div");
    const moving = document.createElement("div");
    moving.style.background = "rgb(20 20 20)";
    document.body.append(anchor, moving);
    return { anchor, moving };
  };

  beforeEach(() => {
    animate = vi.fn(() => ({ id: "", cancel() {} }));
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true, writable: true });
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => setTimeout(() => callback(performance.now()), 8));
    vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
  });

  afterEach(() => {
    delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    document.body.innerHTML = "";
  });

  it("draws a long anchor (a sidebar) only around the moving pill: the filter runs on that much", async () => {
    const { anchor, moving } = pills();
    vi.spyOn(anchor, "getBoundingClientRect").mockReturnValue({ left: 24, top: 0, right: 199, bottom: 2000, width: 175, height: 2000 } as DOMRect);
    vi.spyOn(moving, "getBoundingClientRect").mockReturnValue({ left: 211, top: 990, right: 283, bottom: 1062, width: 72, height: 72 } as DOMRect);
    playSplit(anchor, moving, "split", { delay: 0, duration: 200 });
    await sleep(30);
    const [shape] = [...document.querySelectorAll<HTMLElement>('[data-mp="goo"] div > div')];
    const root = document.querySelector<HTMLElement>('[data-mp="goo"]')!;
    // Past the overlay at both ends (its cut ends never show), far short of the sidebar's 2000 px
    expect(Number.parseFloat(shape.style.height)).toBeGreaterThan(Number.parseFloat(root.style.height));
    expect(Number.parseFloat(shape.style.height)).toBeLessThan(1000);
  });

  it("out as a circle, fades in only what a circle shows: its icon, not its message", async () => {
    const { anchor, moving } = pills();
    moving.dataset.presence = "rest";
    const icon = document.createElement("span");
    icon.dataset.mp = "icon";
    const message = document.createElement("span");
    message.dataset.mp = "message";
    moving.append(icon, message);
    playSplit(anchor, moving, "split", { delay: 0, duration: 40 });
    await sleep(30);
    const animated = new Set(animate.mock.contexts);
    expect(animated.has(icon)).toBe(true);
    // Squeezed to nothing in the circle, it wrapped a word a line as it faded in
    expect(animated.has(message)).toBe(false);
  });

  it("draws the moving pill in the overlay while it splits, then hands it back", async () => {
    const { anchor, moving } = pills();
    playSplit(anchor, moving, "split", { delay: 0, duration: 40 });
    expect(document.querySelector('[data-mp="goo"]')).not.toBeNull();
    expect(moving.style.getPropertyValue("background-color")).toBe("transparent");
    expect(moving.style.getPropertyPriority("background-color")).toBe("important");
    // Its own transitions would fade its fill out under the overlay, over the anchor
    expect(moving.style.getPropertyValue("transition")).toBe("none");
    expect(animate).toHaveBeenCalled();
    await sleep(120);
    expect(document.querySelector('[data-mp="goo"]')).toBeNull();
    expect(moving.style.getPropertyValue("background-color")).toBe("rgb(20, 20, 20)");
    expect(moving.style.getPropertyPriority("background-color")).toBe("");
    expect(moving.style.getPropertyValue("transition")).toBe("");
  });

  it("only covers the two pills, not the whole screen (a filter per orbital made them stutter)", () => {
    const { anchor, moving } = pills();
    playSplit(anchor, moving, "split", { delay: 0, duration: 40 });
    const overlay = document.querySelector<HTMLElement>('[data-mp="goo"]')!;
    expect(overlay.style.inset).toBe("");
    expect(overlay.style.width).not.toBe("");
    expect(overlay.style.width).not.toBe("100%");
  });

  it("covers only the part of a long anchor near the moving pill (a flag out of a screen-tall sidebar)", () => {
    const { anchor, moving } = pills();
    vi.spyOn(anchor, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, right: 200, bottom: 850, width: 200, height: 850 } as DOMRect);
    vi.spyOn(moving, "getBoundingClientRect").mockReturnValue({ left: 210, top: 400, right: 450, bottom: 456, width: 240, height: 56 } as DOMRect);
    playSplit(anchor, moving, "split", { delay: 0, duration: 40 });
    const overlay = document.querySelector<HTMLElement>('[data-mp="goo"]')!;
    // Around the flag and as far as a neck can reach, clipped; the anchor's shape runs past it
    expect(Number.parseFloat(overlay.style.height)).toBeLessThan(400);
    expect(overlay.style.overflow).toBe("hidden");
    expect(overlay.style.transform).toMatch(/translate\(-?\d+(\.\d+)?px, [1-3]\d\dpx\)/);
    vi.restoreAllMocks();
  });

  it("comes out as a droplet: small, on the droplet's curve, unless --mp-ease-split picks another", () => {
    const { anchor, moving } = pills();
    playSplit(anchor, moving, "split", { delay: 0, duration: 40 });
    const [frames, options] = animate.mock.calls.find(([keyframes]) => "scale" in keyframes[0])!;
    expect(Number(frames[0].scale)).toBeCloseTo(DROPLET);
    expect(options.easing).toBe("cubic-bezier(0.6, 0, 0.35, 1)");
    animate.mockClear();
    moving.style.setProperty("--mp-ease-split", "smooth");
    playSplit(anchor, moving, "split", { delay: 0, duration: 40 });
    const [, chosen] = animate.mock.calls.find(([keyframes]) => "scale" in keyframes[0])!;
    expect(chosen.easing).not.toBe("cubic-bezier(0.6, 0, 0.35, 1)");
  });

  it("a join fades its content from where it is (faded already, it doesn't show again)", () => {
    const { anchor, moving } = pills();
    const content = document.createElement("span");
    content.style.opacity = "0";
    moving.append(content);
    playSplit(anchor, moving, "join", { delay: 0, duration: 40 });
    const [frames] = animate.mock.calls.find(([keyframes]) => "opacity" in keyframes[0])!;
    expect(frames[0].opacity).toBe(0);
  });

  it("a join waits for its delay before it moves", async () => {
    const { anchor, moving } = pills();
    playSplit(anchor, moving, "join", { delay: 60, duration: 40 });
    expect(document.querySelector('[data-mp="goo"]')).toBeNull();
    expect(animate).not.toHaveBeenCalled();
    await sleep(80);
    expect(document.querySelector('[data-mp="goo"]')).not.toBeNull();
    expect(animate).toHaveBeenCalled();
    await sleep(100);
    expect(document.querySelector('[data-mp="goo"]')).toBeNull();
  });

  it("a new one stops the last one at once", () => {
    const { anchor, moving } = pills();
    playSplit(anchor, moving, "split", { delay: 0, duration: 1000 });
    playSplit(anchor, moving, "join", { delay: 500, duration: 300 });
    expect(document.querySelectorAll('[data-mp="goo"]')).toHaveLength(0);
    expect(moving.style.getPropertyValue("background-color")).toBe("rgb(20, 20, 20)");
  });

  describe("at each frame", () => {
    // Frames played by hand, at the elapsed time asked for
    const frames: FrameRequestCallback[] = [];
    const play = (elapsed: number) => frames.splice(0).forEach((frame) => frame(start + elapsed));
    let start = 0;

    beforeEach(() => {
      frames.length = 0;
      vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
      vi.stubGlobal("cancelAnimationFrame", () => {});
      start = performance.now();
      vi.spyOn(performance, "now").mockReturnValue(start);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("reads each pill's box once: read again after the overlay's writes, it cost a layout", () => {
      const { anchor, moving } = pills();
      const anchorBox = vi.spyOn(anchor, "getBoundingClientRect");
      const movingBox = vi.spyOn(moving, "getBoundingClientRect");
      const stop = playSplit(anchor, moving, "split", { delay: 0, duration: 1000 });
      anchorBox.mockClear();
      movingBox.mockClear();
      for (const elapsed of [100, 200, 300]) play(elapsed);
      expect(anchorBox).toHaveBeenCalledTimes(3);
      expect(movingBox).toHaveBeenCalledTimes(3);
      stop();
    });

    it("sets the blur only when it changes: it holds still most of the way, and each change redraws the filter", () => {
      const { anchor, moving } = pills();
      const set = vi.spyOn(Element.prototype, "setAttribute");
      const stop = playSplit(anchor, moving, "split", { delay: 0, duration: 1000 });
      // All of the goo from 12% to 72% of the way
      for (const elapsed of [300, 400, 500, 600]) play(elapsed);
      const blurs = set.mock.calls.filter(([name]) => name === "stdDeviation").map(([, value]) => value);
      expect(blurs).toEqual(["12.00"]);
      stop();
    });
  });

  it("without goo, it only moves", () => {
    const { anchor, moving } = pills();
    moving.style.setProperty("--mp-goo", "0");
    playSplit(anchor, moving, "split", { delay: 0, duration: 40 });
    expect(animate).toHaveBeenCalled();
    expect(document.querySelector('[data-mp="goo"]')).toBeNull();
  });

  it("does nothing with reduced motion", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce") }));
    const { anchor, moving } = pills();
    playSplit(anchor, moving, "split", { delay: 0, duration: 40 });
    expect(animate).not.toHaveBeenCalled();
    expect(document.querySelector('[data-mp="goo"]')).toBeNull();
  });
});

describe("playOrbit, a droplet", () => {
  let animate: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    animate = vi.fn(() => ({ id: "", cancel() {} }));
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true, writable: true });
  });
  afterEach(() => {
    delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    document.body.innerHTML = "";
  });

  const pills = () => {
    const anchor = document.createElement("div");
    const moving = document.createElement("div");
    const content = document.createElement("span");
    moving.append(content);
    document.body.append(anchor, moving);
    vi.spyOn(anchor, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, width: 300, height: 72 } as DOMRect);
    vi.spyOn(moving, "getBoundingClientRect").mockReturnValue({ left: 316, top: 0, width: 72, height: 72 } as DOMRect);
    return { anchor, moving, content };
  };
  const calls = (element: HTMLElement) => animate.mock.contexts.flatMap((context, index) => (context === element ? [animate.mock.calls[index]] : []));

  it("going back while still on its way out, starts from where it's drawn, held there through its delay", () => {
    const { anchor, moving } = pills();
    // On its way out: a running split, drawn 30 px short of its spot at 0.6 of its size
    Object.assign(moving, { getAnimations: () => [{ id: "mp-split", playState: "running", cancel() {} }] });
    moving.style.translate = "-30px 0px";
    moving.style.scale = "0.6";
    moving.style.opacity = "0.8";
    playOrbit(anchor, [{ element: moving, delay: 120, from: atEdgeOf(anchor, undefined, DROPLET) }], "close", { duration: 300 });
    const [frames, options] = calls(moving)[0] as [Keyframe[], KeyframeAnimationOptions];
    expect(frames[0]).toEqual({ translate: "-30px", scale: "0.6" });
    expect(options).toMatchObject({ delay: 120, fill: "both" });
  });

  it("a droplet still waiting, hidden, to come out goes back in hidden, instead of showing where it waited (A33)", () => {
    const { anchor, moving } = pills();
    Object.assign(moving, { getAnimations: () => [{ id: "mp-split", playState: "running", cancel() {} }] });
    moving.style.translate = "-90px 0px";
    moving.style.scale = "0.15";
    moving.style.opacity = "0";
    playOrbit(anchor, [{ element: moving, delay: 0, from: atEdgeOf(anchor, undefined, DROPLET), droplet: true }], "close", { duration: 300 });
    const [[fade]] = calls(moving).filter(([frames]) => "opacity" in frames[0]);
    expect(fade.every((frame: Keyframe) => frame.opacity === 0)).toBe(true);
  });

  it("starts small at the anchor's edge, seen the whole way, and shows its content once grown", () => {
    const { anchor, moving, content } = pills();
    playOrbit(anchor, [{ element: moving, delay: 0, from: atEdgeOf(anchor, undefined, DROPLET), droplet: true }], "open", { duration: 500 });
    const [[motion]] = calls(moving).filter(([frames]) => "scale" in frames[0]);
    expect(Number(motion[0].scale)).toBeCloseTo(DROPLET);
    expect(motion[1]).toMatchObject({ translate: "0px 0px" });
    // Opaque: no fade of its own; its content waits until it has grown
    expect(calls(moving).some(([frames]) => "opacity" in frames[0])).toBe(false);
    const [[shown]] = calls(content);
    expect(shown[0]).toMatchObject({ opacity: 0 });
    expect(shown[1]).toMatchObject({ opacity: 0, offset: 0.7 });
    expect(shown[2]).toMatchObject({ opacity: 1 });
  });

  it("goes back the other way: its content first, then smaller into the edge, gone as it gets there", () => {
    const { anchor, moving, content } = pills();
    playOrbit(anchor, [{ element: moving, delay: 0, from: atEdgeOf(anchor, undefined, DROPLET), droplet: true }], "close", { duration: 300 });
    const [[motion]] = calls(moving).filter(([frames]) => "scale" in frames[0]);
    expect(Number(motion[1].scale)).toBeCloseTo(DROPLET);
    // From where it is (no first keyframe): faded already as the pill closed, it doesn't show again first
    const [[gone]] = calls(content);
    expect(gone[0]).toMatchObject({ opacity: 0, offset: 0.3 });
    expect(gone.some((frame: Keyframe) => frame.opacity === 1)).toBe(false);
    const [[fade]] = calls(moving).filter(([frames]) => "opacity" in frames[0]);
    expect(fade.at(-1)).toMatchObject({ opacity: 0 });
  });

  it("goes under its anchor while it buds and joins, then back to its own level", () => {
    const { anchor, moving } = pills();
    anchor.style.zIndex = "50";
    moving.style.zIndex = "50";
    vi.useFakeTimers();
    try {
      playOrbit(anchor, [{ element: moving, delay: 0, droplet: true }], "open", { duration: 300 });
      expect(moving.style.zIndex).toBe("49");
      vi.advanceTimersByTime(300);
      expect(moving.style.zIndex).toBe("50");
    } finally {
      vi.useRealTimers();
    }
  });

  it("goes under the pills at its level too: an electron going back into the host passes behind the others", () => {
    const { anchor, moving } = pills();
    anchor.style.zIndex = "50";
    moving.style.zIndex = "49";
    vi.useFakeTimers();
    try {
      playOrbit(anchor, [{ element: moving, delay: 0, droplet: true }], "close", { duration: 300 });
      expect(moving.style.zIndex).toBe("48");
      // At once, not after its fade and change as a pill's level otherwise goes down
      expect(moving.style.getPropertyValue("--_mp-lower")).toBe("0s");
      vi.advanceTimersByTime(300);
      expect(moving.style.zIndex).toBe("49");
      expect(moving.style.getPropertyValue("--_mp-lower")).toBe("");
    } finally {
      vi.useRealTimers();
    }
  });

  it("leaves a pill with no level of its own (an orbital, in its menu) under its anchor as it is", () => {
    const { anchor, moving } = pills();
    anchor.style.zIndex = "50";
    const menu = document.createElement("div");
    menu.style.zIndex = "49";
    document.body.append(menu);
    menu.append(moving);
    playOrbit(anchor, [{ element: moving, delay: 0, droplet: true }], "close", { duration: 300 });
    expect(moving.style.zIndex).toBe("");
  });
});

describe("playNecks", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("draws each pill's goo as see-through as the pill: it fades with them, with no leftovers", () => {
    // Orbitals fading into their electron: their necks to each other were drawn at full strength
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
    vi.stubGlobal("cancelAnimationFrame", () => {});
    const electron = document.createElement("div");
    const orbital = document.createElement("div");
    orbital.style.opacity = "0.4";
    document.body.append(electron, orbital);
    vi.spyOn(electron, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, width: 72, height: 72, right: 72, bottom: 72 } as DOMRect);
    vi.spyOn(orbital, "getBoundingClientRect").mockReturnValue({ left: 80, top: 0, width: 44, height: 44, right: 124, bottom: 44 } as DOMRect);
    const stop = playNecks([electron, orbital], 300);
    frames.shift()?.(performance.now());
    const shapes = [...document.querySelectorAll<HTMLElement>('[data-mp="goo"] div > div')];
    expect(shapes.map((shape) => shape.style.opacity)).toEqual(["1", "0.4"]);
    stop();
  });

  it("draws only the pills a neck can reach, and nothing once none can: the filter costs by the pixel", () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
    vi.stubGlobal("cancelAnimationFrame", () => {});
    const box = (left: number, top: number) => ({ left, top, width: 72, height: 72, right: left + 72, bottom: top + 72 }) as DOMRect;
    const [host, near, far] = [0, 1, 2].map(() => document.createElement("div"));
    document.body.append(host, near, far);
    vi.spyOn(host, "getBoundingClientRect").mockReturnValue(box(0, 0));
    const nearBox = vi.spyOn(near, "getBoundingClientRect").mockReturnValue(box(88, 0));
    // 200 px away: no neck reaches it (the goo is 12 px by default)
    vi.spyOn(far, "getBoundingClientRect").mockReturnValue(box(0, 272));
    const stop = playNecks([host, near, far], 300);
    frames.shift()?.(performance.now());
    const root = document.querySelector<HTMLElement>('[data-mp="goo"]')!;
    const shapes = [...document.querySelectorAll<HTMLElement>('[data-mp="goo"] div > div')];
    expect(shapes.map((shape) => shape.style.display)).toEqual(["", "", "none"]);
    // Around the two that melt together, not down to the far one
    expect(Number.parseFloat(root.style.height)).toBeLessThan(200);
    nearBox.mockReturnValue(box(400, 0));
    frames.shift()?.(performance.now());
    expect(root.style.display).toBe("none");
    stop();
  });

  it("reads every pill before it draws any: a read after a write cost a style pass per pill", () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
    vi.stubGlobal("cancelAnimationFrame", () => {});
    const pills = [0, 1, 2].map(() => document.createElement("div"));
    document.body.append(...pills);
    const stop = playNecks(pills, 300);
    const shapes = [...document.querySelectorAll<HTMLElement>('[data-mp="goo"] div > div')];
    const drawnWhenRead: number[] = [];
    const read = window.getComputedStyle;
    vi.stubGlobal("getComputedStyle", (element: Element) => {
      drawnWhenRead.push(shapes.filter((shape) => shape.style.transform).length);
      return read(element);
    });
    frames.shift()?.(performance.now());
    expect(drawnWhenRead).toEqual([0, 0, 0]);
    stop();
  });
});
