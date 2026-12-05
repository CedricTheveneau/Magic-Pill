"use client"
// The current page's actions (beta), the design's wide atom: one or more
// actions next to the pill, set by the page that shows (usePillActions), in a
// pill of their own (the satellites' layer places it) or in the pill itself,
// after a divider.
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";

import { readMorphTimings } from "../Pill/morph";
import PillAction from "../Pill/PillAction";
import { PillActions, PillDivider } from "../Pill/parts";
import { getStore, type PillActionItem } from "../store/store";
import { useIsomorphicLayoutEffect } from "../utils/react";
import { prefersReducedMotion } from "../utils/timing";
import { getHandoff, setHandoff, useHandoff } from "./handoff";
import { slideInStep } from "./measure";
import type { SatelliteHost } from "./types";

/**
 * Sets the current page's actions while the calling component is mounted:
 * call it in a page, and they show next to the pill there, and go when the
 * page goes. `null` or none: no actions. Give a stable array (a constant or
 * `useMemo`), or they're set again at every render.
 */
export function usePillActions(items: readonly PillActionItem[] | null, options: { pill?: string } = {}): void {
  const store = getStore(options.pill ?? "main");
  useEffect(() => {
    store.setActions(items);
    // Only if they're still this page's: the next page may have set its own already
    return () => {
      if (store.getActions() === items) store.setActions(null);
    };
  }, [store, items]);
}

/** The host's page actions, as they change. */
export function useHostActions(host: SatelliteHost): readonly PillActionItem[] | null {
  return useSyncExternalStore(host.store.subscribe, host.store.getActions, () => null);
}

/**
 * A row of actions cut short (`data-wheel`) turns like a wheel: a mouse
 * wheel, a drag, a swipe or the arrow keys bring the others in, each one
 * snapping into place, and the ends that hide some fade out.
 */
export function useActionsWheel(track: { current: HTMLElement | null }): void {
  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const vertical = () => getComputedStyle(element).flexDirection.startsWith("column");
    const cut = () => element.hasAttribute("data-wheel");
    // Which ends hide some: they fade there
    const ends = () => {
      const along = vertical();
      const position = Math.abs(along ? element.scrollTop : element.scrollLeft);
      const room = along ? element.scrollHeight - element.clientHeight : element.scrollWidth - element.clientWidth;
      element.toggleAttribute("data-more-start", cut() && position > 1);
      element.toggleAttribute("data-more-end", cut() && position < room - 1);
    };
    const onWheel = (event: WheelEvent) => {
      if (!cut() || vertical()) return;
      // A vertical mouse wheel turns a row too
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      element.scrollBy({ left: event.deltaY });
    };
    // A mouse drag turns it; a click doesn't follow a drag
    let drag: { x: number; y: number; start: number; moved: boolean } | null = null;
    let swallowClick = false;
    const onPointerDown = (event: PointerEvent) => {
      if (!cut() || event.pointerType !== "mouse" || event.button !== 0) return;
      drag = { x: event.clientX, y: event.clientY, start: vertical() ? element.scrollTop : element.scrollLeft, moved: false };
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!drag) return;
      const along = vertical();
      const delta = along ? event.clientY - drag.y : event.clientX - drag.x;
      if (!drag.moved && Math.abs(delta) < 6) return;
      if (!drag.moved) {
        drag.moved = true;
        element.style.scrollSnapType = "none";
      }
      if (along) element.scrollTop = drag.start - delta;
      else element.scrollLeft = drag.start - delta;
    };
    const onPointerUp = () => {
      if (!drag) return;
      if (drag.moved) {
        swallowClick = true;
        element.style.removeProperty("scroll-snap-type");
        setTimeout(() => (swallowClick = false), 0);
      }
      drag = null;
    };
    const onClick = (event: MouseEvent) => {
      if (!swallowClick) return;
      event.preventDefault();
      event.stopPropagation();
      swallowClick = false;
    };
    // The arrows go from one action to the next, the wheel turning to show it
    const onKeyDown = (event: KeyboardEvent) => {
      if (!cut()) return;
      const along = vertical();
      const rtl = getComputedStyle(element).direction === "rtl";
      const next = along ? "ArrowDown" : rtl ? "ArrowLeft" : "ArrowRight";
      const previous = along ? "ArrowUp" : rtl ? "ArrowRight" : "ArrowLeft";
      if (event.key !== next && event.key !== previous) return;
      const actions = [...element.children] as HTMLElement[];
      const index = actions.findIndex((action) => action.contains(document.activeElement));
      if (index < 0) return;
      const target = actions[index + (event.key === next ? 1 : -1)];
      const focusable = target?.matches("a, button") ? target : target?.querySelector<HTMLElement>("a, button");
      if (!focusable) return;
      event.preventDefault();
      focusable.focus({ preventScroll: true });
      target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    };
    const observer = typeof MutationObserver === "undefined" ? undefined : new MutationObserver(ends);
    observer?.observe(element, { attributes: true, attributeFilter: ["data-wheel", "style"] });
    element.addEventListener("scroll", ends, { passive: true });
    element.addEventListener("wheel", onWheel, { passive: false });
    element.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    element.addEventListener("click", onClick, true);
    element.addEventListener("keydown", onKeyDown);
    ends();
    return () => {
      observer?.disconnect();
      element.removeEventListener("scroll", ends);
      element.removeEventListener("wheel", onWheel);
      element.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      element.removeEventListener("click", onClick, true);
      element.removeEventListener("keydown", onKeyDown);
    };
  }, [track]);
}

/**
 * The actions themselves, as the pill's own: their label on hover and focus,
 * a link or a button. `wheel`: cut short to that length, in px, turning to
 * show the others.
 */
export function ActionList({
  items,
  host,
  wheel,
  inside,
  leaving,
}: {
  items: readonly PillActionItem[];
  host: SatelliteHost;
  wheel?: number;
  inside?: boolean;
  /** In the pill, folding away: what measures the pill leaves them out (PillNavbar/room.ts) */
  leaving?: boolean;
}): ReactNode {
  const track = useRef<HTMLDivElement | null>(null);
  useActionsWheel(track);
  const gone = useGoneActions(items, track, wheel === undefined);
  useInsideResize(items, track, !!inside && wheel === undefined && !leaving);
  const draw = (item: PillActionItem, spot?: Spot) => {
    const key = keyOf(item);
    // Gone from the list: where it was, out of the row (the pill's size is the new list's), out of reach
    const leavingProps = spot
      ? {
          "data-action-leaving": "",
          "aria-hidden": true,
          tabIndex: -1,
          style: { position: "absolute", left: spot.left, top: spot.top, margin: 0, pointerEvents: "none" } as CSSProperties,
        }
      : {};
    return item.href !== undefined ? (
      <PillAction
        key={key}
        icon={item.icon}
        label={item.label}
        expanded={item.expanded}
        href={item.href}
        linkComponent={host.linkComponent}
        onClick={item.onClick}
        {...leavingProps}
      />
    ) : (
      <PillAction key={key} icon={item.icon} label={item.label} expanded={item.expanded} onClick={item.onClick} {...leavingProps} />
    );
  };
  return (
    <PillActions
      ref={track}
      data-inside={inside ? "" : undefined}
      data-leaving={leaving ? "" : undefined}
      data-wheel={wheel !== undefined ? "" : undefined}
      style={
        {
          ...(wheel !== undefined ? { "--_mp-wheel-length": `${wheel}px` } : {}),
          // In the pill: the ones leaving are placed in the row, which clips them as it shrinks (B13)
          ...(inside ? { position: "relative" } : {}),
        } as CSSProperties
      }
    >
      {items.map((item) => draw(item))}
      {gone.map(({ item, spot }) => draw(item, spot))}
    </PillActions>
  );
}

const keyOf = (item: PillActionItem) => item.id ?? item.label;

/**
 * In the pill itself, another list (two actions, then four): their row resizes from one list's length
 * to the other, the pill following it at each frame (and the satellites the pill, over the same
 * time), and a shorter list shrinks over the ones leaving (useGoneActions). It changed in one frame
 * (B13). Not while they open or fold away (playInside), nor cut short by a wheel (its row scrolls).
 */
function useInsideResize(items: readonly PillActionItem[], track: { current: HTMLElement | null }, resizes: boolean) {
  const length = useRef<number | undefined>(undefined);
  // Its length as drawn, whatever changed it: measured only as the list changed, it was still the
  // length two actions had in full when their wheel then cut them short, and the first list after
  // grew from there before shrinking to its cut (round 4)
  useEffect(() => {
    const row = track.current;
    if (!row || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      length.current = getComputedStyle(row).flexDirection.startsWith("column") ? row.offsetHeight : row.offsetWidth;
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, [track]);
  useIsomorphicLayoutEffect(() => {
    const row = track.current;
    if (!row) return;
    const vertical = getComputedStyle(row).flexDirection.startsWith("column");
    const now = vertical ? row.offsetHeight : row.offsetWidth;
    const before = length.current;
    length.current = now;
    if (!resizes || before === undefined || Math.abs(before - now) < 0.5) return;
    const pill = row.closest<HTMLElement>('[data-mp="pill"]');
    if (!pill || typeof row.animate !== "function" || prefersReducedMotion()) return;
    // (opening or folding away: their own motion has the row's length)
    if ((row.getAnimations?.() ?? []).some((animation) => animation.id === INSIDE)) return;
    const { change } = readMorphTimings(pill);
    if (change <= 0) return;
    const size = vertical ? "height" : "width";
    const bounds = vertical ? { minHeight: "0px", maxHeight: "none" } : { minWidth: "0px", maxWidth: "none" };
    row.style.overflow = "clip";
    const resize = row.animate([{ ...bounds, [size]: `${before}px` }, { ...bounds, [size]: `${now}px` }], {
      id: INSIDE,
      duration: change,
      easing: "ease-in-out",
    });
    const done = () => row.style.removeProperty("overflow");
    resize.finished.then(done, done);
  }, [items]);
}

/** Where an action is drawn in its pill (from the pill's padding edge, as an absolute box is placed) */
interface Spot {
  left: number;
  top: number;
}

/**
 * The actions gone from the list, for a moment: the pill shrinks to the new list over them (it clips
 * them), then they go, fading as it ends. They used to vanish at once, the pill shrinking after.
 * Only for the pill of actions, not cut short by a wheel (`keep`): a wheel's row scrolls.
 */
function useGoneActions(items: readonly PillActionItem[], track: { current: HTMLElement | null }, keep: boolean) {
  const spots = useRef(new Map<string, Spot>());
  const [shown, setShown] = useState(items);
  const [gone, setGone] = useState<{ item: PillActionItem; spot: Spot }[]>([]);
  if (items !== shown) {
    // (set while rendering: the ones leaving show in the same frame as the new list)
    const now = new Set(items.map(keyOf));
    const leaving = keep
      ? shown.filter((item) => !now.has(keyOf(item)) && spots.current.has(keyOf(item))).map((item) => ({ item, spot: spots.current.get(keyOf(item))! }))
      : [];
    setShown(items);
    if (leaving.length > 0 || gone.length > 0) setGone([...gone.filter(({ item }) => !now.has(keyOf(item)) && !leaving.some((one) => keyOf(one.item) === keyOf(item))), ...leaving]);
  }

  // Where each one is, once laid out: where it stays as it leaves
  useIsomorphicLayoutEffect(() => {
    const row = track.current;
    if (!row) return;
    const drawn = [...row.children].filter((child) => !child.hasAttribute("data-action-leaving")) as HTMLElement[];
    spots.current = new Map(items.flatMap((item, index) => (drawn[index] ? [[keyOf(item), { left: drawn[index].offsetLeft, top: drawn[index].offsetTop }]] : [])));
  });

  // Gone once the pill has shrunk over them: they fade as it ends
  const goneKeys = gone.map(({ item }) => keyOf(item)).join("\n");
  useEffect(() => {
    const row = track.current;
    if (!row || gone.length === 0) return;
    const leaving = [...row.querySelectorAll<HTMLElement>(":scope > [data-action-leaving]")];
    const pill = row.closest<HTMLElement>('[data-mp="pill"]') ?? row;
    const { change } = readMorphTimings(pill);
    if (prefersReducedMotion() || change <= 0 || leaving.some((element) => typeof element.animate !== "function")) {
      setGone([]);
      return;
    }
    const fades = leaving.map((element) =>
      element.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: change, easing: "linear", fill: "forwards" }),
    );
    const timer = setTimeout(() => setGone([]), change);
    return () => {
      clearTimeout(timer);
      fades.forEach((fade) => fade.cancel());
    };
  }, [goneKeys]);

  return gone;
}

/** The actions in the pill opening or folding away (playInside), or held closed until they open */
const INSIDE = "mp-inside-actions";

/** Their row and its divider with nothing of them left: no length, no gap on either side of the divider */
function closedFrames(pill: HTMLElement) {
  const vertical = pill.dataset.orientation === "vertical";
  const size = vertical ? "height" : "width";
  const [start, end] = vertical ? ["marginBlockStart", "marginBlockEnd"] : ["marginInlineStart", "marginInlineEnd"];
  const style = getComputedStyle(pill);
  const gap = Number.parseFloat(vertical ? style.rowGap : style.columnGap) || 0;
  return {
    size,
    start,
    end,
    list: { opacity: 0, [size]: "0px" } as Keyframe,
    divider: { opacity: 0, [size]: "0px", [start]: `${-gap}px`, [end]: `${-gap}px` } as Keyframe,
  };
}

/**
 * The actions in the pill opening out of nothing as they come (their row growing, then showing), or
 * folding back into nothing before they go: the pill follows its content at each frame, and the
 * satellites follow the pill. Their divider and its gaps go with them. Undefined: no motion.
 */
function playInside(list: HTMLElement, divider: HTMLElement, kind: "in" | "out"): Animation | undefined {
  const pill = list.closest<HTMLElement>('[data-mp="pill"]');
  if (!pill || typeof list.animate !== "function" || prefersReducedMotion()) return undefined;
  const { fade, change } = readMorphTimings(pill);
  if (fade + change <= 0) return undefined;
  const closed = closedFrames(pill);
  const { size, start, end } = closed;
  const vertical = size === "height";
  const length = vertical ? list.offsetHeight : list.offsetWidth;
  const thickness = vertical ? divider.offsetHeight : divider.offsetWidth;
  // Grown first, then showing; going, the other way round
  const grown = { list: { [size]: `${length}px` }, divider: { [size]: `${thickness}px`, [start]: "0px", [end]: "0px" } };
  const frames = (part: "list" | "divider"): Keyframe[] =>
    kind === "in"
      ? [closed[part], { ...grown[part], opacity: 0, offset: change / (fade + change) }, { ...grown[part], opacity: 1 }]
      : [{ ...grown[part], opacity: 1 }, { ...grown[part], opacity: 0, offset: fade / (fade + change) }, closed[part]];
  const options: KeyframeAnimationOptions = { id: INSIDE, duration: fade + change, easing: "ease-in-out", fill: kind === "out" ? "forwards" : "none" };
  // Cut to the length they have meanwhile (a wheel's row scrolls: clipped the same)
  list.style.overflow = "clip";
  const animation = list.animate(frames("list"), options);
  divider.animate(frames("divider"), options);
  const done = () => list.style.removeProperty("overflow");
  animation.finished.then(done, done);
  return animation;
}

/** Stops their motion (an opening, a fold, the hold before they open) */
const stopInside = (...elements: (Element | null | undefined)[]) => {
  for (const element of elements) for (const animation of element?.getAnimations?.() ?? []) if (animation.id === INSIDE) animation.cancel();
};

/**
 * In the pill itself (`actionsStyle="inside"`): the actions, then a divider (the other way round on
 * the end side). They open out of nothing as they come, and fold away before they go. Switching to
 * the pill, they wait for their own pill to go back into it; switching away, their own pill waits
 * for them to have gone (handoff.ts).
 */
export function InsideActions({ host, side }: { host: SatelliteHost; side?: "start" | "end" }) {
  const items = useHostActions(host);
  const handoff = useHandoff(host.store);
  // Theirs is this place (before the pill's content, or after it), if the pill gives it one
  const placeOf = (actionsSide: string) => (actionsSide === "end" ? "end" : "start");
  const here = side ?? placeOf(host.actionsSide);
  const mine = placeOf(host.actionsSide) === here;
  const inside = host.actionsStyle === "inside";
  // Just switched to the pill: a frame to hear whether their own pill goes back into it first
  const [style, setStyle] = useState(host.actionsStyle);
  const [waiting, setWaiting] = useState(false);
  // (decided in this very pass too: it goes on with the state it had, before React runs it again)
  const waits = style !== host.actionsStyle ? inside && style === "detached" && !!items : waiting;
  if (style !== host.actionsStyle) {
    setStyle(host.actionsStyle);
    setWaiting(waits);
  }
  useEffect(() => {
    if (waiting) setWaiting(false);
  }, [waiting]);
  // Just moved here from the pill's other place: a frame to hear whether they're still there, folding
  // away (handoff "side"); they open here once they've gone
  const [sideSeen, setSideSeen] = useState(host.actionsSide);
  const [sideWaiting, setSideWaiting] = useState(false);
  const sideWaits = sideSeen !== host.actionsSide ? inside && mine && placeOf(sideSeen) !== here && !!items : sideWaiting;
  if (sideSeen !== host.actionsSide) {
    setSideSeen(host.actionsSide);
    setSideWaiting(sideWaits);
  }
  useEffect(() => {
    if (sideWaiting) setSideWaiting(false);
  }, [sideWaiting]);
  const wanted = inside && mine && handoff !== "in" && handoff !== "side" && !waits && !sideWaits ? items : null;
  // What shows: the ones wanted, or the last ones while they fold away
  const [shown, setShown] = useState(wanted);
  if (wanted && wanted !== shown) setShown(wanted);
  const listed = wanted ?? shown;
  const leaving = !wanted && !!shown;
  const divider = useRef<HTMLSpanElement | null>(null);
  const store = host.store;
  // Switching away, their own pill waits for them to have gone; moving to the pill's other place, the
  // other one does
  const handingOut = leaving && !inside && !!items;
  const movingOver = leaving && inside && !mine && !!items;

  // Coming: held closed at first (laid out so, their wheel's cut is decided), opening on the next
  // frame at the length they have then. Held by an animation: the copies the pill and the navbar
  // measure themselves on (Pill/morph.ts, PillNavbar/room.ts) have them at their length
  const open = !!listed && !leaving;
  const sideOf = () => {
    const line = divider.current;
    const list = (here === "end" ? line?.nextElementSibling : line?.previousElementSibling) as HTMLElement | null | undefined;
    return { line, list: list ?? null };
  };
  useIsomorphicLayoutEffect(() => {
    const { line, list } = sideOf();
    const pill = list?.closest<HTMLElement>('[data-mp="pill"]');
    if (!open || !line || !list || !pill || typeof list.animate !== "function" || prefersReducedMotion()) return;
    const closed = closedFrames(pill);
    const hold = { id: INSIDE, duration: 60_000, fill: "forwards" as const };
    list.style.overflow = "clip";
    list.animate([closed.list, closed.list], hold);
    line.animate([closed.divider, closed.divider], hold);
    const frame = requestAnimationFrame(() => {
      stopInside(list, line);
      const opening = playInside(list, line, "in");
      // The group's slide for them, planned a frame ago on the change's curve: on theirs now, so the
      // host's far edge (and an electron beside it) moves only by what their length doesn't make up (A34)
      const timing = opening?.effect?.getTiming();
      if (timing && typeof timing.duration === "number") {
        const { fade, change } = readMorphTimings(pill);
        slideInStep(pill, timing.duration, change / (fade + change));
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      stopInside(list, line);
      list.style.removeProperty("overflow");
    };
  }, [open]);

  // Going: folded away, then gone
  useIsomorphicLayoutEffect(() => {
    if (!leaving) return;
    if (handingOut) setHandoff(store, "out");
    if (movingOver) setHandoff(store, "side");
    const { line, list } = sideOf();
    let cancelled = false;
    const gone = () => {
      if (cancelled) return;
      setShown(null);
      if (getHandoff(store) === "out" || getHandoff(store) === "side") setHandoff(store, undefined);
    };
    stopInside(list, line);
    const animation = list && line ? playInside(list, line, "out") : undefined;
    if (animation) animation.finished.then(gone, () => {});
    else gone();
    return () => {
      cancelled = true;
      stopInside(list, line);
      list?.style.removeProperty("overflow");
      if (getHandoff(store) === "out" || getHandoff(store) === "side") setHandoff(store, undefined);
    };
  }, [leaving]);

  if (!listed) return null;
  const list = <ActionList items={listed} host={host} inside leaving={leaving} />;
  const line = <PillDivider ref={divider} data-leaving={leaving ? "" : undefined} />;
  return here === "end" ? (
    <>
      {line}
      {list}
    </>
  ) : (
    <>
      {list}
      {line}
    </>
  );
}
