import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { playSplit } from "../Pill/goo";
import { closeToCircle } from "../satellites/circle";
import { animate, cancel } from "./motion";

// The test workers run with --expose-gc (vitest.config.mts)
const collectGarbage = (globalThis as { gc?: () => void }).gc;

// ES2021, past the lib the package is checked against (es2020): the test runs on Node, which has it
declare class WeakRef<T extends object> {
  constructor(target: T);
  deref(): T | undefined;
}

/** What an animation leaves on its element: still drawn after it's done when it fills, until it's cancelled. */
interface Effect {
  id: string;
  fills: boolean;
  cancelled: boolean;
}

/**
 * The Web Animations API as Chromium has it (L33): a finished animation's effect stays on its element,
 * but getAnimations() lists the animation only while something holds it. Collected, it can't be stopped.
 */
function asInChromium() {
  const effects = new Map<Element, Effect[]>();
  const listed = new Map<Element, WeakRef<Animation>[]>();
  function animateStub(this: Element, _keyframes: Keyframe[], options: KeyframeAnimationOptions = {}) {
    const effect: Effect = { id: options.id ?? "", fills: options.fill === "forwards" || options.fill === "both", cancelled: false };
    effects.set(this, [...(effects.get(this) ?? []), effect]);
    // Nothing in it points back to the animation: the effect doesn't keep it alive
    let playState: AnimationPlayState = "finished";
    const animation = {
      id: effect.id,
      get playState() {
        return playState;
      },
      replaceState: "active",
      effect: { getTiming: () => ({ delay: options.delay ?? 0 }) },
      finished: new Promise(() => {}),
      cancel() {
        effect.cancelled = true;
        playState = "idle";
      },
    } as unknown as Animation;
    listed.set(this, [...(listed.get(this) ?? []), new WeakRef(animation)]);
    return animation;
  }
  function getAnimationsStub(this: Element, options?: GetAnimationsOptions) {
    const elements = options?.subtree ? [this, ...this.querySelectorAll("*")] : [this];
    return elements.flatMap((element) =>
      (listed.get(element) ?? []).map((ref) => ref.deref()).filter((animation) => animation !== undefined && animation.playState !== "idle"),
    );
  }
  Object.defineProperty(Element.prototype, "animate", { value: animateStub, configurable: true, writable: true });
  Object.defineProperty(Element.prototype, "getAnimations", { value: getAnimationsStub, configurable: true, writable: true });
  /** The effects that fill and still show on the element. */
  return { showing: (element: Element) => (effects.get(element) ?? []).filter((effect) => effect.fills && !effect.cancelled) };
}

/** What nothing holds goes. A WeakRef keeps its target until the job that made it ends: a task later. */
async function collect() {
  await new Promise((resolve) => setTimeout(resolve, 0));
  collectGarbage!();
}

describe("animations that fill, once nothing else holds them (L33)", () => {
  let showing: ReturnType<typeof asInChromium>["showing"];

  beforeEach(() => {
    ({ showing } = asInChromium());
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => setTimeout(() => callback(performance.now()), 8));
    vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
  });

  afterEach(() => {
    delete (Element.prototype as Partial<Element>).animate;
    delete (Element.prototype as Partial<Element>).getAnimations;
    document.body.innerHTML = "";
  });

  it("runs where the garbage can be collected", () => {
    expect(collectGarbage).toBeTypeOf("function");
  });

  it("can still be cancelled after a collection", async () => {
    const element = document.createElement("div");
    animate(element, [{ opacity: 1 }, { opacity: 0.3 }], { id: "test", duration: 30, fill: "forwards" });
    animate(element, [{ scale: "1" }, { scale: "0.3" }], { id: "test", duration: 30, fill: "both" });
    await collect();
    expect(cancel(element, "test")).toBe(true);
    expect(showing(element)).toEqual([]);
  });

  it("aren't held once cancelled, nor are those that don't fill", async () => {
    const element = document.createElement("div");
    // (no variable keeps the cancelled one: the test's own would hold it)
    const cancelled = () => {
      const animation = animate(element, [{ opacity: 1 }, { opacity: 0 }], { duration: 30, fill: "forwards" });
      animation.cancel();
      return animation;
    };
    const refs = [
      new WeakRef(animate(element, [{ opacity: 1 }, { opacity: 0 }], { duration: 30 })),
      new WeakRef(animate(element, [{ opacity: 1 }, { opacity: 0 }], { duration: 30, fill: "backwards" })),
      new WeakRef(cancelled()),
    ];
    // The next one lets go of it
    animate(element, [{ scale: "1" }, { scale: "0.3" }], { duration: 30, fill: "forwards" });
    await collect();
    expect(refs.map((ref) => ref.deref())).toEqual([undefined, undefined, undefined]);
  });

  it("don't stay on a satellite that went in when it comes out again", async () => {
    const anchor = document.createElement("div");
    const moving = document.createElement("div");
    moving.append(document.createElement("span"));
    document.body.append(anchor, moving);
    // Going in: closing to a circle, then the droplet taking it in, both held at their end
    closeToCircle(moving, 240, 72, 300, "bottom", { fade: 150, change: 250 });
    playSplit(anchor, moving, "join", { delay: 0, duration: 300 });
    expect(showing(moving).length + showing(moving.firstElementChild!).length).toBeGreaterThan(0);
    await collect();
    // Coming out stops what's left of the way in (its tucked scale, its faded content)
    playSplit(anchor, moving, "split", { delay: 0, duration: 300 })();
    expect(showing(moving)).toEqual([]);
    expect(showing(moving.firstElementChild!)).toEqual([]);
  });
});
