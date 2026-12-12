// The goo: a pill splits out of another as a droplet (a neck forms between
// them, stretches and snaps), or joins back into it the other way round.
// Used by a sidebar's flag, and by the Electron and its satellites
// (docs/v9/electron-proposal.md, §7).
//
// The goo only runs while the pills move. At rest every pill is drawn by the
// stylesheet as usual: a goo layer left on melts shapes that sit close
// together and rounds their corners. Its blur rises and falls with the motion,
// so the overlay (gooOverlay.ts) starts and ends exactly as the pills look at
// rest.
import { animate, canAnimate, cancel, everyFrame, isRunning, taggedAnimations } from "../utils/motion";
import { prefersReducedMotion, readTimings } from "../utils/timing";
import { POP, SMOOTH, atPoint, centreOf, dropletEasing, gooAmount, readDroplet, splitEasing, tuckedOffset, type Inside } from "./droplet";
import { cornerOf, createOverlay, dropShadow, stackLevel, type Overlay, type Shadow } from "./gooOverlay";

export { DROPLET, atEdgeOf, gooAmount, splitEasing, springEasing, tuckedOffset } from "./droplet";
export { dropShadow } from "./gooOverlay";

/** The id of the moving pill's animations, so that a new split or join can stop the last one. */
export const SPLIT = "mp-split";

const NOTHING = () => {};
/** How long a pill waits to go under (styles.css) */
const LOWER = "--_mp-lower";

/** Animates with a curve that may be a `linear()` one: a browser without them gets the library's own pop. */
function animateOn(curve: string, element: HTMLElement, keyframes: Keyframe[], options: KeyframeAnimationOptions) {
  try {
    animate(element, keyframes, { ...options, easing: curve });
  } catch {
    animate(element, keyframes, { ...options, easing: POP });
  }
}

export interface SplitTiming {
  /** Before it starts moving: a join waits for the pill to close to a circle */
  delay: number;
  duration: number;
}

// The motion running on each moving pill, so that the next one stops it first
const running = new WeakMap<HTMLElement, () => void>();

// The moving pill's own look, transparent while the overlay draws it. Its
// transitions go too: a running transition beats even an !important
// declaration, so its fill would take its time to fade out under the overlay
const OWN_LOOK: Record<string, string> = {
  transition: "none",
  "background-color": "transparent",
  "background-image": "none",
  "box-shadow": "none",
};
// A glass pill's blur, which the overlay can't draw: off only while the
// moving pill overlaps the anchor (it would blur the anchor's own content)
const BLUR = ["backdrop-filter", "-webkit-backdrop-filter"];
const GLASS_FADE = 120;

/** The shortest distance between two boxes, in px: 0 when they touch or overlap. */
const gapBetween = (a: DOMRect, b: DOMRect) =>
  Math.hypot(Math.max(0, a.left - b.right, b.left - a.right), Math.max(0, a.top - b.bottom, b.top - a.bottom));

const overlaps = (a: DOMRect, b: DOMRect) =>
  a.left < b.right + 1 && a.right > b.left - 1 && a.top < b.bottom + 1 && a.bottom > b.top - 1;

/** Styles set over an element's own for a while, then put back as they were. */
function overrideStyles({ style }: HTMLElement) {
  const saved = new Map<string, [string, string]>();
  return {
    saved,
    set: (name: string, value: string) => {
      if (!saved.has(name)) saved.set(name, [style.getPropertyValue(name), style.getPropertyPriority(name)]);
      style.setProperty(name, value, "important");
    },
    restore: (name: string) => {
      const [value, priority] = saved.get(name) ?? ["", ""];
      if (value) style.setProperty(name, value, priority);
      else style.removeProperty(name);
    },
  };
}

/**
 * Draws the moving pill and its neck: the anchor is drawn blue and the moving
 * pill red, so that blue tells the anchor's inside apart, to cut it out (the
 * anchor keeps drawing itself: its glass, rim and shadow never change).
 */
const splitFilter = (shadow: Shadow | null) => `
    <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="anchor"/>
    <feMorphology in="anchor" operator="erode" radius="1" result="inside"/>
    <feComposite in="goo" in2="inside" operator="out" result="cut"/>
    <feFlood result="color"/>
    <feComposite in="color" in2="cut" operator="in" result="fill"/>
    <feGaussianBlur in="cut" stdDeviation="${shadow ? shadow.blur / 2 : 0}" result="spread"/>
    <feOffset in="spread" dx="${shadow?.x ?? 0}" dy="${shadow?.y ?? 0}" result="offset"/>
    <feFlood result="shade"/>
    <feComposite in="shade" in2="offset" operator="in" result="shadow"/>
    <feComposite in="shadow" in2="cut" operator="out" result="outside"/>
    <feMerge><feMergeNode in="outside"/><feMergeNode in="fill"/></feMerge>`;

/**
 * The overlay of a split, and what puts it around its two pills. Around the
 * moving pill only, as far as a neck can reach: a sidebar a flag comes out of
 * is as tall as the screen, and the filter would run over all of it at every
 * frame. The sidebar's shape is cut short past the overlay, far enough that its
 * cut ends (their corners, rounded by the blur too) stay out of sight.
 */
function splitOverlay(anchor: HTMLElement, moving: HTMLElement, goo: number): Overlay & { place: () => Placed } {
  const own = getComputedStyle(moving);
  const shadow = dropShadow(own.boxShadow);
  const overlay = createOverlay(stackLevel(moving) - 1, splitFilter(shadow), [own.backgroundColor, shadow?.color ?? "transparent"], true);
  const anchorCorner = cornerOf(anchor);
  const movingCorner = cornerOf(moving);
  const anchorShape = overlay.shape("rgb(0 0 255)");
  const movingShape = overlay.shape("rgb(255 0 0)");
  const margin = goo * 3 + (shadow ? shadow.blur + Math.max(Math.abs(shadow.x), Math.abs(shadow.y)) : 0) + 8;
  const place = () => {
    const a = anchor.getBoundingClientRect();
    const m = moving.getBoundingClientRect();
    const left = Math.max(Math.min(a.left, m.left), m.left - margin) - margin;
    const top = Math.max(Math.min(a.top, m.top), m.top - margin) - margin;
    const right = Math.min(Math.max(a.right, m.right), m.right + margin) + margin;
    const bottom = Math.min(Math.max(a.bottom, m.bottom), m.bottom + margin) + margin;
    overlay.frame(left, top, right, bottom);
    const corner = anchorCorner(a);
    const spare = margin + corner;
    const x = Math.max(a.left, left - spare);
    const y = Math.max(a.top, top - spare);
    const width = Math.max(0, Math.min(a.right, right + spare) - x);
    const height = Math.max(0, Math.min(a.bottom, bottom + spare) - y);
    anchorShape.put({ left: x, top: y, width, height }, corner);
    movingShape.put(m, movingCorner(m));
    return { anchor: a, moving: m };
  };
  return { ...overlay, place };
}

/** The two pills' boxes, as `place` read them: read once a frame, before anything is written. */
interface Placed {
  anchor: DOMRect;
  moving: DOMRect;
}

/**
 * The moving pill's way: from where it's tucked in, measured once it's a
 * circle at its spot, or back there.
 */
function moveSplit(anchor: HTMLElement, moving: HTMLElement, kind: "split" | "join", duration: number) {
  const { start, ease } = readDroplet(moving);
  const { fade } = readTimings(moving);
  const tucked = tuckedOffset(anchor.getBoundingClientRect(), moving.getBoundingClientRect(), start);
  const out = { translate: "0px 0px", scale: "1", transformOrigin: "center" };
  const tuck = { translate: `${tucked.x}px ${tucked.y}px`, scale: String(tucked.scale), transformOrigin: "center" };
  const splits = kind === "split";
  animateOn(dropletEasing(ease, splits ? "out" : "in"), moving, splits ? [tuck, out] : [out, tuck], {
    id: SPLIT,
    duration,
    fill: splits ? "backwards" : "forwards",
  });
  // Its content (a flag's icon) comes in once it's out, and goes first on the way back:
  // tucked in, it would show over the anchor's own. Out as a circle, only what a circle shows (its
  // icon): its message, squeezed to nothing, would wrap a word a line as it fades in
  const circle = splits && ["rest", "hidden"].includes(moving.dataset.presence ?? "");
  const total = duration + fade;
  for (const child of moving.children) {
    const part = child.getAttribute("data-mp") ?? "";
    if (part === "panel" || part === "outgoing" || (circle && part !== "icon")) continue;
    if (splits) {
      child.animate([{ opacity: 0 }, { opacity: 0, offset: (duration * 0.8) / total }, { opacity: 1 }], { id: SPLIT, duration: total });
    } else {
      // From where it is: faded already as the pill closed, it doesn't show again first
      const now = Number.parseFloat(getComputedStyle(child).opacity);
      animate(child, [{ opacity: Number.isFinite(now) ? now : 1 }, { opacity: 0 }], { id: SPLIT, duration: Math.max(1, fade), fill: "forwards" });
    }
  }
}

/**
 * Plays a split (the moving pill comes out of the anchor's edge, from where
 * it's tucked in to where it sits) or a join (the other way, after `delay`),
 * as a droplet: drawn out small, growing to its size, its content showing once
 * it's out. Reads `--mp-goo`, `--mp-electron-start` and `--mp-ease-split` on the
 * moving pill. Does nothing with reduced motion. Returns a function that
 * stops it at once.
 */
export function playSplit(anchor: HTMLElement, moving: HTMLElement, kind: "split" | "join", { delay, duration }: SplitTiming): () => void {
  running.get(moving)?.();
  cancel(moving, SPLIT, true);
  if (duration <= 0 || !canAnimate(moving)) return NOTHING;

  const { goo } = readDroplet(moving);
  const look = overrideStyles(moving);
  let overlay: ReturnType<typeof splitOverlay> | null = null;
  // A join starts apart, with its blur; a split starts inside the anchor, without
  let glass = kind === "join";
  let begun = false;
  let stopped = false;

  const setGlass = (on: boolean) => {
    if (on === glass) return;
    glass = on;
    if (on) {
      BLUR.forEach(look.restore);
      moving.animate([{ backdropFilter: "none", offset: 0 }], { id: SPLIT, duration: GLASS_FADE, easing: "ease-out" });
    } else {
      animate(moving, [{ backdropFilter: "none", offset: 1 }], { id: SPLIT, duration: GLASS_FADE, easing: "ease-in", fill: "forwards" });
    }
  };
  // Its fill comes back at once (no transition yet), the transitions only once that style is applied
  const restoreLook = () => {
    if (look.saved.size === 0) return;
    for (const name of look.saved.keys()) if (name !== "transition") look.restore(name);
    void getComputedStyle(moving).backgroundColor;
    look.restore("transition");
  };

  const begin = () => {
    begun = true;
    moveSplit(anchor, moving, kind, duration);
    if (goo <= 0) return;
    // The overlay takes its colours as they end up, not as a transition under way has them (a
    // flag coming out still has its hidden colours for a moment)
    look.set("transition", "none");
    overlay = splitOverlay(anchor, moving, goo);
    overlay.place();
    for (const [name, value] of Object.entries(OWN_LOOK)) look.set(name, value);
    if (kind === "split") for (const name of BLUR) look.set(name, "none");
  };

  const stop = () => {
    if (stopped) return;
    stopped = true;
    stopFrames();
    overlay?.remove();
    restoreLook();
    running.delete(moving);
  };

  const stopFrames = everyFrame((elapsed) => {
    if (!begun && elapsed >= delay) begin();
    if (overlay) {
      // The boxes it was placed from: read again after its writes, they cost a layout each frame
      const placed = overlay.place();
      overlay.blur(goo * gooAmount(Math.min(1, Math.max(0, (elapsed - delay) / duration))));
      setGlass(!overlaps(placed.moving, placed.anchor));
    }
    if (elapsed >= delay + duration) stop();
    return !stopped;
  });
  if (delay <= 0) begin();
  running.set(moving, stop);
  return stop;
}

export interface BudItem {
  element: HTMLElement;
  delay: number;
  /** How much of it shows at its spot (a wheel's faint ends). Default 1 */
  shown?: number;
  /** Where it's inside the anchor. Default: the anchor's centre, at 0.3 */
  from?: Inside;
  /**
   * A droplet (an electron, the page's actions): seen the whole way, small at first and growing
   * to its size, its content showing once it has; going back, the same played the other way
   */
  droplet?: boolean;
  /** It's seen the whole way: no fade. Default: for a droplet */
  opaque?: boolean;
}

/** Where a pill is drawn now, in the middle of a motion. */
interface Drawn {
  translate: string;
  scale: string;
  opacity: number;
}

function readDrawn(element: HTMLElement): Drawn {
  const { translate, scale, opacity } = getComputedStyle(element);
  return {
    translate: !translate || translate === "none" ? "0px 0px" : translate,
    scale: !scale || scale === "none" ? "1" : scale,
    opacity: Number.parseFloat(opacity) || 0,
  };
}

/**
 * Puts the pills under the anchor for `duration` ms: they come out from behind it and go back in
 * behind it, never drawn over it (an electron out of the one next to it is at its level otherwise).
 * A pill with a level of its own (a satellite) also goes under the others at that level: an electron
 * going back into the host passes behind the electrons it goes by, not over them.
 */
function lowerUnder(anchor: HTMLElement, pills: HTMLElement[], duration: number): () => void {
  const anchorLevel = stackLevel(anchor);
  const lowered = pills.flatMap((pill) => {
    const level = stackLevel(pill);
    const under = getComputedStyle(pill).zIndex !== "auto" ? Math.min(level, anchorLevel) - 1 : level >= anchorLevel ? anchorLevel - 1 : undefined;
    return under === undefined ? [] : [{ pill, under, zIndex: pill.style.zIndex, lower: pill.style.getPropertyValue(LOWER) }];
  });
  if (lowered.length === 0) return NOTHING;
  for (const { pill, under } of lowered) {
    // At once: a pill's level otherwise changes after its fade and change (a panel stays on top as it closes)
    pill.style.setProperty(LOWER, "0s");
    pill.style.zIndex = String(under);
  }
  let restored = false;
  const restore = () => {
    if (restored) return;
    restored = true;
    clearTimeout(timer);
    for (const { pill, zIndex, lower } of lowered) {
      pill.style.zIndex = zIndex;
      if (lower) pill.style.setProperty(LOWER, lower);
      else pill.style.removeProperty(LOWER);
    }
  };
  const timer = setTimeout(restore, duration);
  return restore;
}

interface BudMotion {
  kind: "open" | "close";
  duration: number;
  /** The anchor's `--mp-ease-split` */
  ease: string;
  /** Where it's inside the anchor, unless it says */
  from: Inside;
  /** Where it's drawn as it goes back in, if it was still on its way out */
  drawn?: Drawn;
}

/** One pill from inside the anchor to its spot, or back. */
function playBud(item: BudItem, { kind, duration, ease, from, drawn }: BudMotion) {
  const { element, delay, shown = 1, droplet = false, opaque = droplet } = item;
  const opens = kind === "open";
  const start = (item.from ?? from)(element.getBoundingClientRect(), element);
  const restScale = getComputedStyle(element).scale;
  const inside = { translate: `${start.x}px ${start.y}px`, scale: String(start.scale) };
  const out = drawn
    ? { translate: drawn.translate, scale: drawn.scale }
    : { translate: "0px 0px", scale: restScale === "none" ? "1" : restScale };
  // (going back, held where it starts during its delay too)
  const options: KeyframeAnimationOptions = { id: SPLIT, duration, delay, fill: opens ? "backwards" : "both" };
  const linear = { ...options, easing: "linear" };
  // Opacity and position on their own curves: the overshoot is the position's. A droplet's position
  // follows its size: drawn out small, attached by the neck, it comes free once it has nearly its size
  const curve = droplet ? dropletEasing(ease, opens ? "out" : "in") : opens ? splitEasing(ease) : SMOOTH;
  animateOn(curve, element, opens ? [inside, out] : [out, inside], options);
  if (!opaque) {
    // Seen only outside the anchor
    const opacity = drawn?.opacity ?? shown;
    animate(element, opens ? [{ opacity: 0 }, { opacity, offset: 0.35 }, { opacity }] : [{ opacity }, { opacity, offset: 0.65 }, { opacity: 0 }], linear);
  } else if (!opens) {
    // Gone as it gets there (what it went into shows it from then on). Turning back while on its way
    // out, no more than it was seen then: one still waiting, hidden, to come out stays hidden
    const opacity = Math.min(drawn?.opacity ?? shown, shown);
    animate(element, [{ opacity }, { opacity, offset: 0.85 }, { opacity: 0 }], linear);
  }
  if (!droplet) return;
  // Its content once it's grown to its size; going back, gone before it shrinks, from where it
  // is (no first keyframe): faded already as the pill closed, it doesn't show again first
  const content = opens ? [{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }] : [{ opacity: 0, offset: 0.3 }, { opacity: 0 }];
  for (const child of element.children) animate(child, content, linear);
}

// The motion each pill is in, so that the next one stops it first
const budding = new WeakMap<HTMLElement, () => void>();

/**
 * Pills budding out of another (or going back into it), one after the other:
 * from inside it, small and see-through, to their spot. The pills draw
 * themselves the whole time (their glass, rim and shadow stay); one overlay
 * under them draws only the necks between them and the anchor. An electron's
 * orbitals, an electron out of its host or out of the one next to it, the
 * page's actions.
 */
export function playOrbit(anchor: HTMLElement, items: BudItem[], kind: "open" | "close", { duration }: { duration: number }): () => void {
  // Going back in while still on its way out: from where it's drawn now, not from its spot
  const drawn = new Map<HTMLElement, Drawn>();
  for (const { element } of items) {
    if (kind === "close" && taggedAnimations(element, SPLIT).some(isRunning)) drawn.set(element, readDrawn(element));
  }
  for (const { element } of items) {
    budding.get(element)?.();
    cancel(element, SPLIT, true);
  }
  if (duration <= 0 || !canAnimate(anchor) || items.length === 0) return NOTHING;

  const { ease } = readDroplet(anchor);
  const { x, y } = centreOf(anchor.getBoundingClientRect());
  const longest = Math.max(...items.map(({ delay }) => delay)) + duration;
  const elements = items.map(({ element }) => element);
  const restoreLevels = lowerUnder(anchor, elements, longest);
  const seen = items.filter(({ shown = 1 }) => shown > 0);
  for (const item of seen) playBud(item, { kind, duration, ease, from: atPoint(x, y), drawn: drawn.get(item.element) });
  const stopNecks = playNecks([anchor, ...seen.map(({ element }) => element)], longest);
  const stop = () => {
    stopNecks();
    restoreLevels();
    for (const element of elements) if (budding.get(element) === stop) budding.delete(element);
  };
  for (const element of elements) budding.set(element, stop);
  return stop;
}

/** Draws only the necks: every pill's inside is cut out of them. */
const NECKS = `
    <feMorphology in="SourceAlpha" operator="erode" radius="1" result="inside"/>
    <feComposite in="goo" in2="inside" operator="out" result="necks"/>
    <feFlood result="color"/>
    <feComposite in="color" in2="necks" operator="in"/>`;

/**
 * The necks between pills, for `duration` ms: the goo of the moment under
 * them, in the first one's colour. The pills draw themselves. Pills sliding
 * past each other (or out of one another) seem to melt together as they meet
 * and part.
 */
export function playNecks(pills: HTMLElement[], duration: number): () => void {
  if (pills.length < 2 || duration <= 0 || prefersReducedMotion() || typeof document === "undefined") return NOTHING;
  const { goo } = readDroplet(pills[0]);
  if (goo <= 0) return NOTHING;

  // Under every pill it joins (an electron is under its host, its orbitals under it)
  const level = Math.min(...pills.map(stackLevel)) - 1;
  const overlay = createOverlay(level, NECKS, [getComputedStyle(pills[0]).backgroundColor]);
  const corners = pills.map(cornerOf);
  const shapes = pills.map(() => overlay.shape("#000"));
  const margin = goo * 3 + 8;
  // Past this gap no neck forms: the melt reaches across less than half of it, at its strongest
  const reach = goo * 3;
  const drawn = pills.map(() => true);

  const stopFrames = everyFrame((elapsed) => {
    // Everything read before anything is written: a read after a write costs a style and layout pass
    const rects = pills.map((pill) => pill.getBoundingClientRect());
    const opacities = pills.map((pill) => getComputedStyle(pill).opacity);
    // Only the pills a neck can reach, and the overlay only around them: the filter costs by the
    // pixel at every frame, and pills spread over a crowded screen are mostly far apart
    const near = rects.map((rect, index) => rects.some((other, at) => at !== index && gapBetween(rect, other) < reach));
    const nearRects = rects.filter((_, index) => near[index]);
    overlay.show(nearRects.length > 0);
    if (nearRects.length > 0) {
      overlay.frame(
        Math.min(...nearRects.map((rect) => rect.left)) - margin,
        Math.min(...nearRects.map((rect) => rect.top)) - margin,
        Math.max(...nearRects.map((rect) => rect.right)) + margin,
        Math.max(...nearRects.map((rect) => rect.bottom)) + margin,
      );
    }
    rects.forEach((rect, index) => {
      if (drawn[index] !== near[index]) {
        drawn[index] = near[index];
        shapes[index].element.style.display = near[index] ? "" : "none";
      }
      if (!near[index]) return;
      shapes[index].put(rect, corners[index](rect));
      // As see-through as the pill: the goo fades with it
      shapes[index].element.style.opacity = opacities[index];
    });
    overlay.blur(goo * gooAmount(Math.min(1, elapsed / duration)));
    if (elapsed >= duration) overlay.remove();
    return elapsed < duration;
  });
  return () => {
    stopFrames();
    overlay.remove();
  };
}
