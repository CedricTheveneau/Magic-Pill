"use client"
// The satellites' layer (beta): the host's electrons, each a small round pill
// that splits out of the host with the goo, tucks back in on its own page and
// while a notification has the pill, and goes back (or pops away) when its
// activity ends. Where they go is planned by layout.ts; this file measures,
// moves and animates.
import {
  useEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";

import Pill from "../Pill/Pill";
import { atEdgeOf, atPoint, DROPLET, playNecks, playOrbit, SPLIT, type Inside } from "../Pill/goo";
import { cancel, MORPH, MOVE } from "../Pill/morph";
import { PillProgress } from "../Pill/PillProgress";
import type { PillPlacement, PillPresence } from "../Pill/types";
import { findActiveIndex } from "../PillNavbar/matchPath";
import { foldedWidth, openSize, unfoldedWidth } from "../PillNavbar/room";
import { NO_ELECTRONS, type Electron } from "../store/store";
import { useIsomorphicLayoutEffect } from "../utils/react";
import { prefersReducedMotion } from "../utils/timing";
import { VISUALLY_HIDDEN } from "../utils/visuallyHidden";
import { planSatellites, type Box, type SatelliteLayout } from "./layout";
import { setHandoff, useHandoff } from "./handoff";
import { durations, otherPills, SHIFT, toPixels } from "./measure";
import { Orbitals } from "./Orbitals";
import { ActionList, useHostActions } from "./Actions";
import { circleSpot, closeToCircle, closingTime, drawnAsCircle, type Level, openFromCircle } from "./circle";
import type { SatelliteHost } from "./types";

// Fixed on the screen, placed by script; the stylesheet's inline placement gives it no z-index.
// One level under the host: an electron (or the page's actions) comes out from behind it and goes
// back in behind it, its face never drawn over the pill (their orbitals are one level lower still)
const ELECTRON_STYLE = { position: "fixed", zIndex: "calc(var(--mp-z-index, 50) - 1)", margin: 0 } as CSSProperties;
/** The page's actions held at the size they had while they go into the host (another list laid out already) */
const HOLD_SIZE = "mp-satellite-hold";
/** The room the satellites take beside a horizontal host, as planned (`--_mp-shift-x` applies it, maybe later) */
const PLANNED_ROOM = "--_mp-room-x";
/** The page's actions' entry among the satellites' presences */
const ACTIONS = "\u0000actions";
const SIDE_PLACEMENTS = new Set(["left", "right"]);

/** The page's actions' box along the pill, with all of them, and what a wheel needs to cut it short. */
interface AlongBox {
  width: number;
  height: number;
  /** Measured along a sidebar (a column) or along a top or bottom pill (a row) */
  vertical: boolean;
  /** How many there are, the pill's length with one, what each next one adds, and one action's length */
  wheel: { count: number; first: number; step: number; action: number };
}

/**
 * The page's actions' box along the pill, whichever way their pill runs now
 * and even while its size animates: laid out on a hidden copy, turned along,
 * open, with all of them (not cut short by a wheel).
 */
function alongBox(atom: HTMLElement, vertical: boolean): AlongBox {
  const copy = atom.cloneNode(true) as HTMLElement;
  copy.setAttribute("data-orientation", vertical ? "vertical" : "horizontal");
  // Open: a circle for a moment (turning, or moving with the group), they'd seem to take no room
  if (copy.dataset.presence === "rest") copy.dataset.presence = "compact";
  copy.removeAttribute("id");
  copy.inert = true;
  copy.style.visibility = "hidden";
  copy.style.pointerEvents = "none";
  copy.style.translate = "none";
  copy.style.scale = "none";
  copy.querySelector('[data-mp="actions"]')?.removeAttribute("data-wheel");
  atom.after(copy);
  const width = copy.offsetWidth;
  const height = copy.offsetHeight;
  // (not the ones leaving, drawn out of the row while the pill shrinks over them: ActionList)
  const actions = [...copy.querySelectorAll<HTMLElement>('[data-mp="actions"] > :not([data-action-leaving])')];
  const along = (element: HTMLElement) => (vertical ? element.offsetTop : element.offsetLeft);
  const action = actions[0] ? (vertical ? actions[0].offsetHeight : actions[0].offsetWidth) : 0;
  const step = actions.length > 1 ? Math.abs(along(actions[1]) - along(actions[0])) : action;
  const length = vertical ? height : width;
  copy.remove();
  return { width, height, vertical, wheel: { count: actions.length, first: length - Math.max(0, actions.length - 1) * step, step, action } };
}

/**
 * Out of the anchor (or back into it) with the goo, drawing itself the whole
 * way, as the orbitals do: from inside it at its nearest edge by default.
 */
/** Out of the anchor from a point inside it, or back into it there (seen the whole way: `opaque`). */
const bud = (anchor: HTMLElement, element: HTMLElement, kind: "split" | "join", delay: number, duration: number, from: Inside, opaque = false) =>
  playOrbit(anchor, [{ element, delay, from, opaque }], kind === "split" ? "open" : "close", { duration });

/** The host sliding along its edge (to keep the group where its placement says): from this offset to its spot. */
interface Slide {
  x: number;
  y: number;
  duration: number;
}

/**
 * How long the screen (or the host) stays the same size before the satellites decide again: a drag
 * of the window's edge sends one event per frame. Was 200 ms: a pause you could feel once you let go
 */
const SETTLED = 120;

/** How long a panel opens (styles.css, [data-presence="panel"]'s max size), without the satellites' room */
const panelLength = (offset: number) => `min(var(--mp-panel-width, 32rem), 100vw - ${offset * 2}px)`;

/** A host's slide longer than this (px) can run against a droplet's way out (see drop) */
const AGAINST = 24;

/**
 * Out of the anchor's edge as a droplet, growing to its size and then showing its content, or back
 * into it the same way played backwards. `at`: where the anchor is going, if it's moving; `slide`:
 * how it gets there, which a droplet coming out follows while it's still attached (from its edge
 * where it is to its edge where it goes), or it would come out where the anchor no longer is.
 * `spot`: the part of its box it comes out to and goes in from (the page's actions' circle, circle.ts).
 */
export function drop(
  anchor: HTMLElement,
  element: HTMLElement,
  kind: "split" | "join",
  delay: number,
  duration: number,
  at?: () => Box,
  slide?: Slide,
  settles = 0,
  spot?: (rect: Box) => Box,
) {
  const edge = atEdgeOf(anchor, at, DROPLET);
  const from: Inside = spot ? (rect, measured) => edge(spot(rect), measured) : edge;
  const animates = !prefersReducedMotion() && typeof element.animate === "function";
  const moves = !!slide && kind === "split" && animates;
  // Out of an anchor still changing size (`settles`, ms: a navbar folding its label for it), it waits,
  // hidden, for the anchor to settle, and comes out of its edge then: it came out at once, under the
  // anchor still long, and showed apart from it once the anchor had shrunk away
  let wait = kind === "split" && animates ? settles : 0;
  // Its way out against the host's slide (the phone turned: the host slides one way, its spot is the
  // other): following the host, then out to its spot, it went one way and back the other. It waits
  // for the host to get there, hidden, and comes out of its edge there
  if (moves && slide && Math.hypot(slide.x, slide.y) > AGAINST) {
    // Measured at its spot, as playOrbit does: the last motion (its way in) has it tucked in still
    for (const animation of element.getAnimations?.() ?? []) if (animation.id === SPLIT) animation.cancel();
    const out = from(element.getBoundingClientRect(), element);
    if (out.x * slide.x + out.y * slide.y < 0) wait = Math.max(wait, slide.duration);
  }
  if (wait > 0) {
    const stop = playOrbit(anchor, [{ element, delay: delay + wait, from, droplet: true }], "open", { duration });
    element.animate([{ opacity: 0 }, { opacity: 0 }], { id: SPLIT, duration: delay + wait });
    return stop;
  }
  const stop = playOrbit(anchor, [{ element, delay, from, droplet: true }], kind === "split" ? "open" : "close", { duration });
  if (moves && slide) {
    element.animate([{ translate: `${slide.x}px ${slide.y}px` }, { translate: "0px 0px" }], {
      id: SPLIT,
      duration: slide.duration,
      easing: "ease-in-out",
      composite: "add",
    });
  }
  return stop;
}

/** The page's actions folding away in the pill or opening in it (Actions.tsx) */
const INSIDE_ACTIONS = "mp-inside-actions";
/** Longer than this, an animation holds a size rather than moving to one (Actions.tsx holds for a minute) */
const HOLD = 10_000;

/** What changes a pill's size as it animates: its morph, its navbar's labels, its actions folding or opening. */
const SIZING = /^(grid-template-columns|width|height|inline-size|block-size|max-width|max-inline-size|padding|margin)/;

/**
 * How long (ms) until the host stops changing size: its morph, its labels folding or opening. What
 * comes out of it waits for that (the host settles first, then they come out of it).
 */
export function settlesIn(root: HTMLElement): number {
  let left = 0;
  for (const animation of root.getAnimations?.({ subtree: true }) ?? []) {
    const property = (animation as Animation & { transitionProperty?: string }).transitionProperty;
    if (animation.id !== MORPH && animation.id !== INSIDE_ACTIONS && !(property && SIZING.test(property))) continue;
    if (animation.playState !== "running") continue;
    const end = animation.effect?.getComputedTiming().endTime;
    if (typeof end === "number" && end > HOLD) continue;
    const now = Number(animation.currentTime ?? 0);
    if (typeof end === "number" && Number.isFinite(end)) left = Math.max(left, end - now);
  }
  return left;
}

/**
 * The host's height once its morph is over (a panel closing, ms after the satellites come out): they're
 * planned beside the host as it will be. From its height as drawn, the ones coming out above a closing
 * panel came out of its top edge, waited there, then went back in and out again at their spot once it
 * had shrunk (round 5, V6).
 */
export function settledHeight(root: HTMLElement): number {
  for (const animation of root.getAnimations?.() ?? []) {
    if (animation.id !== MORPH || animation.playState !== "running") continue;
    const frames = (animation.effect as KeyframeEffect | null)?.getKeyframes?.() ?? [];
    const last = frames[frames.length - 1];
    const height = Number.parseFloat(String(last?.height ?? ""));
    if (Number.isFinite(height) && height > 0) return height;
  }
  return root.offsetHeight;
}

/**
 * Places a satellite, fixed: beside a host at the bottom of the screen, held by its bottom edge as the
 * host is. Safari's toolbar moves the host as the page scrolls (or as a new page comes): they move
 * with it at once, with no pass. Held by their top, they stayed where they were, under the address
 * bar, until the next pass, then slid (or shrank to a circle) to catch up.
 */
function place(element: HTMLElement, left: number, top: number, height: number, byBottom: boolean) {
  element.style.left = `${left}px`;
  if (byBottom) {
    element.style.top = "auto";
    element.style.bottom = `${window.innerHeight - top - height}px`;
  } else {
    element.style.top = `${top}px`;
    element.style.removeProperty("bottom");
  }
}

/** Where a satellite was placed (its top on the screen now), whichever edge holds it. */
function placedTop(element: HTMLElement, height: number): number {
  if (element.style.top === "auto" && element.style.bottom) return window.innerHeight - Number.parseFloat(element.style.bottom) - height;
  return Number.parseFloat(element.style.top);
}

/** The screen's length along the host's edge, less its offsets. */
const mainRoom = (vertical: boolean, offset: number) =>
  (vertical ? window.innerHeight : document.documentElement.clientWidth || window.innerWidth) - offset * 2;

/**
 * The length of the page's actions inside the pill when they must be cut
 * short to leave it `room` (undefined: all of them fit). `length`: how long
 * the host is, its actions as they are now, with its navbar's current page's
 * label open when it folds by itself: the navbar keeps its room first, and
 * the actions show what fits, the rest in their wheel.
 */
function insideWheelLength(track: HTMLElement, root: HTMLElement, vertical: boolean, room: number, length?: number, folded?: number): number | undefined {
  const actions = [...track.children] as HTMLElement[];
  if (actions.length < 2) return undefined;
  const along = (element: HTMLElement) => (vertical ? element.offsetTop : element.offsetLeft);
  const action = vertical ? actions[0].offsetHeight : actions[0].offsetWidth;
  const step = Math.abs(along(actions[1]) - along(actions[0]));
  const all = action + (actions.length - 1) * step;
  // Their row's length, from its wheel (not from its layout: it may be opening or folding away)
  const now = track.hasAttribute("data-wheel") ? Number.parseFloat(track.style.getPropertyValue("--_mp-wheel-length")) || all : all;
  // What the pill holds besides them, and what that leaves them: not even one action beside the navbar
  // with its label open, it folds (`folded`: the host's length so)
  const leftWith = (host: number) => room - (host - now);
  const open = vertical ? root.offsetHeight : (length ?? root.offsetWidth);
  const left = !vertical && folded !== undefined && leftWith(open) < action ? leftWith(Math.min(open, folded)) : leftWith(open);
  if (left >= all - 0.5 || step <= 0) return undefined;
  const fit = Math.max(1, Math.min(actions.length, 1 + Math.floor((left - action) / step)));
  return action + (fit - 1) * step;
}

/** Two boxes side by side, a gap apart: the second can come out of the first. */
const nextTo = (a: Box, b: Box, gap: number) => {
  const sideBySide = Math.abs(a.top - b.top) < 2 && Math.abs(Math.abs(a.left - b.left) - (a.width + gap)) < 2;
  const stacked = Math.abs(a.left - b.left) < 2 && Math.abs(Math.abs(a.top - b.top) - (a.height + gap)) < 2;
  return sideBySide || stacked;
};

/** What an electron shows: the ring and its value or icon, the value alone, or the app's own. */
/**
 * The host's box at another size than it has now, from where it is by its placement's alignment
 * (centred, or kept at its start or its end; against its side of the screen across it).
 */
function alignedBox(root: HTMLElement, placement: PillPlacement, vertical: boolean, rtl: boolean, { width, height }: { width: number; height: number }): Box {
  const box = { left: root.offsetLeft, top: root.offsetTop, width: root.offsetWidth, height: root.offsetHeight };
  const along = (start: number, size: number, open: number, align: string) =>
    align === "start" ? start : align === "end" ? start + size - open : start + size / 2 - open / 2;
  if (vertical) {
    // Down the screen, centred; across, against its side of the screen
    const left = placement === "right" ? box.left + box.width - width : box.left;
    return { left, top: along(box.top, box.height, height, "centre"), width, height };
  }
  // A -start or -end placement keeps that edge (the right one for -start in a right-to-left page)
  const edge = placement.endsWith("-start") ? "start" : placement.endsWith("-end") ? "end" : "centre";
  const aligned = edge === "centre" ? edge : (edge === "end") !== rtl ? "end" : "start";
  const top = placement.startsWith("bottom") ? box.top + box.height - height : box.top;
  return { left: along(box.left, box.width, width, aligned), top, width, height };
}

/**
 * The host as it will be open, for the satellites' plan on its way to another placement: a circle
 * then, or growing again (72 px wide, everything would seem to fit beside it): its size open, on a
 * copy, where it opens.
 */
function openHost(root: HTMLElement, placement: PillPlacement, vertical: boolean, rtl: boolean, folded?: number): { host: Box; hostMin?: number } {
  const host = alignedBox(root, placement, vertical, rtl, openSize(root));
  // (`folded`: measured already in this pass)
  return vertical ? { host } : { host, hostMin: folded ?? foldedWidth(root) };
}

function ElectronContent({ electron }: { electron: Electron }): ReactNode {
  const { input } = electron;
  if (input.render) return input.render();
  const inner =
    input.value !== undefined ? (
      <span data-mp="electron-value">{input.value}</span>
    ) : input.icon !== undefined ? (
      <span data-mp="electron-icon" aria-hidden="true">
        {input.icon}
      </span>
    ) : null;
  return input.progress !== undefined ? <PillProgress value={input.progress}>{inner}</PillProgress> : inner;
}

/** All of the circle is a link back to where it came from, or a button for its `onClick`. */
function ElectronBody({ electron, host }: { electron: Electron; host: SatelliteHost }) {
  const { input, origin } = electron;
  const valueText = input.valueText ?? input.value;
  const name = valueText ? `${input.label}, ${valueText}` : input.label;
  const content = <ElectronContent electron={electron} />;
  if (input.onClick) {
    return (
      <button type="button" data-mp="electron" aria-label={name} onClick={(event) => input.onClick?.(event)}>
        {content}
      </button>
    );
  }
  if (origin !== undefined) {
    const Link = host.linkComponent ?? "a";
    return (
      <Link href={origin} data-mp="electron" aria-label={name} draggable={false}>
        {content}
      </Link>
    );
  }
  return (
    <span data-mp="electron" role="img" aria-label={name}>
      {content}
    </span>
  );
}

interface Shown {
  electron: Electron;
  /** It has ended: it stays on the page while it leaves */
  leaving?: boolean;
}

export function SatellitesLayer({ host }: { host: SatelliteHost }) {
  const electrons = useSyncExternalStore(host.store.subscribe, host.store.getElectrons, () => NO_ELECTRONS);
  const [, refresh] = useReducer((count: number) => count + 1, 0);

  // Every electron seen, in the order it was started; the ones that ended stay while they leave
  const shown = useRef(new Map<string, Shown>());
  for (const electron of electrons) shown.current.set(electron.id, { electron });
  for (const [id, entry] of shown.current) {
    if (!entry.leaving && !electrons.some((electron) => electron.id === id)) shown.current.set(id, { ...entry, leaving: true });
  }

  // The host travels to another placement (or turns) through the circle: the satellites tuck in
  // meanwhile, and come out at its new place once it's open again
  const [travelling, setTravelling] = useState(false);
  // From the trip's start until they're out again (they wait for the host to have grown back):
  // "ending" once they may come out, over once they have
  const afterTrip = useRef<false | "trip" | "ending">(false);
  const spot = `${host.placement} ${host.vertical}`;
  const lastSpot = useRef(spot);
  useIsomorphicLayoutEffect(() => {
    if (lastSpot.current === spot) return;
    lastSpot.current = spot;
    afterTrip.current = "trip";
    setTravelling(true);
  }, [spot]);
  useEffect(() => {
    const root = host.rootRef.current;
    if (!travelling || !root) return;
    let closed = false;
    const watch = new MutationObserver(() => {
      const presence = root.dataset.presence;
      if (presence === "rest" || presence === "hidden") closed = true;
      else if (closed) setTravelling(false);
    });
    watch.observe(root, { attributes: true, attributeFilter: ["data-presence"] });
    // A pill that travels without closing (reduced motion, moveThroughCircle={false})
    const fallback = setTimeout(() => setTravelling(false), 1500);
    return () => {
      watch.disconnect();
      clearTimeout(fallback);
    };
  }, [travelling, host.rootRef]);
  // Where the host is on the screen (read again whenever they're laid out). Through the circle, it
  // stays at its old placement while it closes: laid out for the new one meanwhile, the group's
  // shift (along the other edge, or to another end) moved it across the screen. Its new placement
  // counts once the circle sets off; watched to set the satellites up again there
  const shownPlacement = (root: HTMLElement): PillPlacement =>
    (root.dataset.placement as PillPlacement | undefined) ?? host.placement;
  const [placement, setPlacement] = useState(host.placement);
  useIsomorphicLayoutEffect(() => {
    const root = host.rootRef.current;
    if (!root) return;
    const read = () => setPlacement(shownPlacement(root));
    read();
    const watch = new MutationObserver(read);
    watch.observe(root, { attributes: true, attributeFilter: ["data-placement"] });
    return () => watch.disconnect();
  }, [host.rootRef, host.placement]);
  // Back from a notification (or a trip), the host grows to its base layer first: they come out
  // once it has. Held in from the render it ends on (a frame out would start a split and a join)
  const wanted = (host.notifying && !host.keepElectronsOut) || travelling;
  const wasTucked = useRef(wanted);
  const holding = useRef(false);
  if (wasTucked.current && !wanted) holding.current = true;
  wasTucked.current = wanted;
  useIsomorphicLayoutEffect(() => {
    const root = host.rootRef.current;
    if (wanted || !holding.current) return;
    const release = () => {
      holding.current = false;
      if (afterTrip.current) afterTrip.current = "ending";
      refresh();
    };
    const morphs = (root?.getAnimations?.() ?? []).filter((animation) => animation.id === MORPH);
    if (morphs.length === 0) return release();
    let cancelled = false;
    void Promise.allSettled(morphs.map((animation) => animation.finished)).then(() => {
      if (!cancelled) release();
    });
    return () => {
      cancelled = true;
    };
  }, [wanted]);
  const tucked = wanted || holding.current;

  // The page's actions, in a pill of their own: out while there are some, the last ones kept while they go back
  const actions = useHostActions(host);
  const lastActions = useRef<typeof actions>(null);
  if (actions) lastActions.current = actions;
  const detached = host.actionsStyle === "detached";
  // Turning across (or back), as the pill changes placement: closing to a circle where they are,
  // turned while a circle, sliding to their new spot, then opening there the other way
  const turnPhase = useRef<"closing" | "turned" | "sliding" | null>(null);
  // Where they were when they started closing to turn
  const turnFrom = useRef<Box | null>(null);
  // Each one's presence as it was last placed
  const presences = useRef(new Map<string, PillPresence>());
  // Out of the pill (actionsStyle "detached" now): their own pill waits for the ones in it to have
  // folded away (handoff.ts), and a frame first, to hear whether there are any
  const handoff = useHandoff(host.store);
  const [style, setStyle] = useState(host.actionsStyle);
  const [leavingPill, setLeavingPill] = useState(false);
  // (decided in this very pass too: it goes on with the state it had, before React runs it again)
  const waits = style !== host.actionsStyle ? detached && style === "inside" && !!actions : leavingPill;
  if (style !== host.actionsStyle) {
    setStyle(host.actionsStyle);
    setLeavingPill(waits);
  }
  useEffect(() => {
    if (leavingPill) setLeavingPill(false);
  }, [leavingPill]);
  // An open panel with no room for them beside it at its full width: they go into the pill (at its
  // edge, as on their own page), and the panel takes the room they free. Until it closes
  const [inPanel, setInPanel] = useState(false);
  if (inPanel && !host.panel) setInPanel(false);
  const panelTucked = inPanel && host.panel;
  // The panel, kept from opening while they go in (A36, round 4: host.holdPanel)
  const panelHeld = useRef(false);
  // Switched out of the pill, waiting for the ones in it to fold away
  const comingOut = detached && !!actions && !tucked && !panelTucked && (waits || handoff === "out");
  const actionsPresence: PillPresence =
    detached && actions && !tucked && !panelTucked && !waits && handoff !== "out" ? (turnPhase.current ? "rest" : "compact") : "hidden";
  // Going into the pill (actionsStyle "inside" now): their own pill, if it's out, stays until it's in
  const goingIn = useRef(false);
  const wasDetached = useRef(detached);
  if (wasDetached.current && !detached && actions) goingIn.current = presences.current.get(ACTIONS) === "compact";
  if (detached) goingIn.current = false;
  wasDetached.current = detached;
  // (not while the ones in the pill fold away: mounted as they come out, as when they're shown, they're
  // measured at their size; mounted hidden, they were placed as a circle first, then moved under their split)
  const shownActions = (detached && !waits && handoff !== "out") || goingIn.current ? (actions ?? lastActions.current) : null;
  const atom = useRef<HTMLElement | null>(null);
  const [actionsAcross, setActionsAcross] = useState(false);
  // With a wheel, short of room: how long their row of actions is, showing what fits
  const [wheelLength, setWheelLength] = useState<number | undefined>(undefined);
  // Measured after each render, on a copy: a turned pill whose size animates would mislead the layout
  const actionsBox = useRef<AlongBox | null>(null);
  const across = useRef(actionsAcross);
  across.current = actionsAcross;
  // `tuck`: whether they're tucked in (false: where they'd be once out again)
  const presenceOf = ({ electron, leaving }: Shown, tuck = tucked): PillPresence => {
    if (leaving || tuck) return "hidden";
    const onOrigin =
      electron.input.hideOnOrigin !== false &&
      electron.origin !== undefined &&
      findActiveIndex(host.pathname, [{ href: electron.origin }]) === 0;
    return onOrigin ? "hidden" : "compact";
  };
  const entries = [...shown.current.values()].map((entry) => ({ ...entry, presence: panelTucked ? ("hidden" as const) : presenceOf(entry) }));

  const elements = useRef(new Map<string, HTMLElement>());
  // What the host was given: its shift along its edge (down it, for a sidebar) and their room beside it
  const applied = useRef<{ shift: number; reserve: number; vertical: boolean; placement?: PillPlacement }>({ shift: 0, reserve: 0, vertical: false });
  // How short the host gets with its navbar's labels folded, measured after each render
  const hostMin = useRef<number | undefined>(undefined);
  // How long the host is with its current page's label open, if it folds by itself (labels "auto")
  const hostOpen = useRef<number | undefined>(undefined);
  // The row each electron was in: one that changes rows moves there, even while following the host
  const rows = useRef(new Map<string, string>());
  // Where each one was, next to the host (its side and row): one that changes goes back in and out again
  const spots = useRef(new Map<string, string>());
  const rejoining = useRef(new Set<string>());
  // Back in, to come out at their new spot on the next pass
  const splitNext = useRef(new Set<string>());
  // Where the page's actions were placed last, at which size: their edge facing the host, followed
  const atomPlaced = useRef<Box | null>(null);
  const lastStyle = useRef(host.actionsStyle);
  // Since when their room waits for the host's label to fold (undefined: it doesn't)
  const foldingSince = useRef<number | undefined>(undefined);
  // A navbar's label opened by the pointer or the keyboard (it grows the host): "open", or since when
  // it's closing
  const labelOpened = useRef<"open" | number | undefined>(undefined);
  // Until when (performance.now()) the host and the others wait for satellites going back into it
  const joinUntil = useRef(0);
  // Until when none changes side or row (the actions opening in the pill they went into)
  const spotsUntil = useRef(0);
  // The host as it will be open at its new placement, on a trip through the circle (openHost)
  const tripHost = useRef<{ inputs: string; value: ReturnType<typeof openHost> } | null>(null);

  // Measures, places, and moves: animated after a render, at once while the host resizes
  const arrange = useRef<(animate: boolean) => void>(() => {});
  arrange.current = (animate: boolean) => {
    const root = host.rootRef.current;
    if (!root) return;
    const placement = shownPlacement(root);
    const vertical = SIDE_PLACEMENTS.has(placement);
    const style = getComputedStyle(root);
    const gap = toPixels(style.getPropertyValue("--mp-electron-gap"), root, Number.parseFloat(style.columnGap) || 16);
    const offset = toPixels(style.getPropertyValue("--_mp-offset"), root, 24);
    const out = entries.filter((entry) => entry.presence !== "hidden" && elements.current.get(entry.electron.id));
    // Across a horizontal host, as it will be once its morph is over (a panel closing: settledHeight).
    // Its edge against the screen's doesn't move; the other one is where it's going
    const hostHeight = vertical ? root.offsetHeight : settledHeight(root);
    const hostTop = placement.startsWith("bottom") ? root.offsetTop + root.offsetHeight - hostHeight : root.offsetTop;
    if (animate && !vertical) {
      hostMin.current = foldedWidth(root);
      hostOpen.current = unfoldedWidth(root);
    }
    // The actions' box along the pill (turned back if they run across it now)
    const atomElement = atom.current;
    const atomOut = actionsPresence !== "hidden" && atomElement;
    if (atomOut && (animate || !actionsBox.current)) actionsBox.current = alongBox(atomElement, vertical);
    const turn =
      host.actionsOrientation === "auto"
        ? ("auto" as const)
        : (host.actionsOrientation === "vertical") === vertical
          ? ("along" as const)
          : ("across" as const);
    const sized = (list: typeof entries) =>
      list.map(({ electron }) => {
        const element = elements.current.get(electron.id)!;
        return { id: electron.id, width: element.offsetWidth || 72, height: element.offsetHeight || 72 };
      });
    // Along the pill as it is now: measured along a sidebar, a row along a bottom pill is the other way round
    const otherAxis = !!actionsBox.current && actionsBox.current.vertical !== vertical;
    const actionsInput = (shown: boolean) =>
      shown && actionsBox.current
        ? {
            width: otherAxis ? actionsBox.current.height : actionsBox.current.width,
            height: otherAxis ? actionsBox.current.width : actionsBox.current.height,
            side: host.actionsSide,
            turn,
            ...(host.actionsWheel ? { wheel: actionsBox.current.wheel } : {}),
          }
        : undefined;
    // Shorter than with its labels folded, the host is squeezed by the room they took the time before
    // (a phone turned back upright): planned at that length, or they'd seem to fit and keep squeezing it
    const squeezed = !vertical && hostMin.current !== undefined && root.offsetWidth < hostMin.current - 0.5;
    const input = {
      viewport: { width: document.documentElement.clientWidth || window.innerWidth, height: window.innerHeight },
      host: squeezed
        ? alignedBox(root, placement, vertical, style.direction === "rtl", { width: hostMin.current!, height: hostHeight })
        : { left: root.offsetLeft, top: hostTop, width: root.offsetWidth, height: hostHeight },
      hostMin: vertical ? undefined : hostMin.current,
      placement,
      vertical,
      rtl: style.direction === "rtl",
      electrons: sized(out),
      // (and while they wait to come out of the pill, folding away in it first: the group moves to where it
      // will be with them once, the electrons with it; it gathered without them, then spread again)
      actions: actionsInput(!!atomOut || comingOut),
      nearest: host.nearestToPill,
      side: host.electronSide,
      line: host.electronLine,
      arrange: host.arrange,
      gap,
      offset,
      obstacles: host.avoidPills ? otherPills(root) : undefined,
    };
    // A navbar whose label folds by itself (labels "auto"): planned from the host open, if they fit
    // beside it so, else from the host folded; never from the length it has now (the label folds for
    // the room they take, which depended on whether it had: back and forth every frame, a phone's
    // page crashing)
    const rtl = style.direction === "rtl";
    const open = hostOpen.current;
    const least = hostMin.current;
    const canFold = !vertical && open !== undefined && least !== undefined && least < open - 0.5;
    const openBox = canFold ? alignedBox(root, placement, vertical, rtl, { width: open, height: hostHeight }) : undefined;
    const foldedBox = canFold ? alignedBox(root, placement, vertical, rtl, { width: least!, height: hostHeight }) : undefined;
    const asOpen = canFold ? planSatellites({ ...input, host: openBox!, hostMin: undefined }) : undefined;
    const asFolded = canFold ? planSatellites({ ...input, host: foldedBox! }) : undefined;
    // Fitting open means giving up nothing the folded label would keep: an electron that goes above the
    // pill, actions turned across or cut shorter in their wheel. The label folds first (it used to stay
    // open and send the electron above whenever that fitted)
    const fitsOpen =
      !!asOpen &&
      open! + asOpen.reserve <= input.viewport.width - offset * 2 + 0.5 &&
      asOpen.movedBeside.length <= asFolded!.movedBeside.length &&
      (!asOpen.actionsAcross || asFolded!.actionsAcross) &&
      (asOpen.actionsShown ?? Infinity) >= (asFolded!.actionsShown ?? Infinity);
    const chosen = !canFold ? planSatellites(input) : fitsOpen ? asOpen! : asFolded!;
    // A label the pointer or the keyboard opens makes the host longer than it was planned from (and
    // it takes a moment to close again): they plan from its length as it is, so they make room as it
    // grows and come back as it shrinks, the group staying centred (it covered them). Only the plan
    // follows it: whether the navbar folds is still decided from the copies above, which such a label
    // doesn't change (the fold doesn't go back and forth)
    // (from the pass that sees it close: a pointer resting on it may leave long after the last pass)
    if (root.querySelector('[data-mp="navbar"] [data-mp="action"]:is(:hover, :focus-visible, [data-pointed])')) labelOpened.current = "open";
    else if (labelOpened.current === "open") labelOpened.current = performance.now();
    const closing = labelOpened.current;
    const pointing = closing === "open" || (closing !== undefined && performance.now() - closing < durations(root).change * 2);
    // An open panel: planned beside the panel at the length it opens to (it morphs there), not the
    // navbar under it (they were planned beside the navbar, and the panel covered them). When the room
    // they take would cut it short, they go into the pill instead (inPanel), and it takes that room
    let panelPlan: SatelliteLayout | undefined;
    let panelBox: Box | undefined;
    if (host.panel && !vertical && !panelTucked && (out.length > 0 || !!atomOut)) {
      // Its length without their room: the max size a panel opens to (styles.css, without the room),
      // read on a probe of that length inside it (its tokens). Not on the pill: it may not show
      // it as a panel yet in this pass, and its morph sets its max size meanwhile
      const probe = document.createElement("div");
      probe.style.cssText = `position:absolute;visibility:hidden;block-size:0;inline-size:${panelLength(offset)}`;
      root.append(probe);
      // (its computed length: an open panel hides the pill's other children)
      const whole = Number.parseFloat(getComputedStyle(probe).inlineSize) || 0;
      probe.remove();
      if (whole > 0) {
        panelBox = alignedBox(root, placement, vertical, rtl, { width: whole, height: hostHeight });
        panelPlan = planSatellites({ ...input, host: panelBox, hostMin: undefined });
        // Beside it in its row, their room fitting with it at that length: they stay out. Else (above
        // it, over it, or cutting it short) they go in
        const beside = panelPlan.reserve > 0 && panelPlan.movedBeside.length === 0;
        if (!beside || whole + panelPlan.reserve > input.viewport.width - offset * 2 + 0.5) {
          setInPanel(true);
          // The pill doesn't open its panel until they're in (below, as their room goes): it showed
          // the panel in the small pill while they went in, then opened. If no room is given back,
          // it opens once they've had the time to go in
          if (animate && !prefersReducedMotion() && host.holdPanel && !panelHeld.current) {
            panelHeld.current = true;
            host.holdPanel(true);
            // (at the latest: the page's actions close to a circle before they go in, circle.ts)
            const { fade, change, exit } = durations(root);
            const release = host.holdPanel;
            setTimeout(() => {
              if (!panelHeld.current) return;
              panelHeld.current = false;
              release(false);
            }, closingTime({ fade, change }) + exit + 200);
          }
          return;
        }
      }
    }
    const layout =
      panelPlan ??
      (canFold && pointing && !squeezed && root.offsetWidth > (fitsOpen ? open! : least!) + 0.5
        ? planSatellites(fitsOpen ? { ...input, hostMin: undefined } : input)
        : chosen);
    // The host as that plan has it: the length it's going to (its label folding or opening for them
    // takes a while), not the one it has now
    const plannedHost = layout === panelPlan ? panelBox! : layout === asOpen ? openBox! : layout === asFolded ? foldedBox! : input.host;
    // On a trip through the circle (tucked in meanwhile), the host keeps the room and the spot it will
    // have with its satellites out at its new placement: it opens there at its size, and they come out
    // with nothing else moving (it used to open wide, then shrink at once and slide as they came out)
    // Out again (not tucked in this render) after it: the trip is over
    if (!tucked && afterTrip.current === "ending") afterTrip.current = false;
    // (measured once per placement and screen size on the way, and after a render: two copies of the
    // host laid out at every frame as it morphed made the motion stutter on a phone)
    const tripInputs = `${placement} ${input.viewport.width}x${input.viewport.height}`;
    if (afterTrip.current && (animate || tripHost.current?.inputs !== tripInputs)) {
      tripHost.current = { inputs: tripInputs, value: openHost(root, placement, vertical, style.direction === "rtl", animate ? hostMin.current : undefined) };
    }
    const trip = afterTrip.current
      ? planSatellites({
          ...input,
          ...tripHost.current!.value,
          electrons: sized(entries.filter((entry) => presenceOf(entry, false) !== "hidden" && elements.current.get(entry.electron.id))),
          actions: actionsInput(detached && !!actions && !!atomElement),
        })
      : layout;
    // In the pill itself, with a wheel: cut short to the room the pill has, at the divider
    if (animate && host.actionsStyle === "inside") {
      // (the one opening: not one folding away from the pill's other place, round 5, V4)
      const track = root.querySelector<HTMLElement>('[data-mp="actions"][data-inside]:not([data-leaving])');
      if (track) {
        // (the navbar first: the host with its label open, if it folds by itself; else as short as it gets)
        const hostLength = hostOpen.current ?? (hostMin.current !== undefined ? Math.min(root.offsetWidth, hostMin.current) : undefined);
        const length = host.actionsWheel
          ? insideWheelLength(track, root, vertical, mainRoom(vertical, offset) - layout.reserve, hostLength, vertical ? undefined : foldedWidth(root, { content: true }))
          : undefined;
        if (length === undefined) {
          track.removeAttribute("data-wheel");
          track.style.removeProperty("--_mp-wheel-length");
        } else {
          track.setAttribute("data-wheel", "");
          track.style.setProperty("--_mp-wheel-length", `${length}px`);
        }
      }
    }
    const reduced = prefersReducedMotion();
    const moving = animate && !reduced && typeof root.animate === "function";
    const timings = durations(out[0] ? elements.current.get(out[0].electron.id)! : root);
    // How long a satellite slides along its side: the change's time, or until the host has settled
    // if it's still resizing (a panel opening: they move with it, not ahead of it)
    const glide = moving ? Math.max(timings.change, settlesIn(root)) : timings.change;

    const boxes = layout.boxes;
    // Held by their bottom edge beside a host at the bottom of the screen (see place)
    const byBottom = !vertical && placement.startsWith("bottom");
    // Along the host's edge: where its centre will be, and which side of it a box is on, in which row
    const hostAlong = (vertical ? root.offsetTop : root.offsetLeft) + layout.shift + (vertical ? root.offsetHeight : root.offsetWidth) / 2;
    const alongOf = (box: Box) => (vertical ? box.top + box.height / 2 : box.left + box.width / 2);
    // Its row: how far in from the host's outer edge (the one against the screen's edge), not where it is on
    // the screen: Safari's toolbar shrinking (or a phone turned) moves the host and every row with it, and
    // that isn't a new spot (they used to go back into the host and out again as the page scrolled)
    const outer = placement.startsWith("bottom") || placement === "right";
    const hostCross = vertical ? root.offsetLeft : root.offsetTop;
    const hostThick = vertical ? root.offsetWidth : root.offsetHeight;
    const rowOf = (box: Box) => {
      const start = vertical ? box.left : box.top;
      const thick = vertical ? box.width : box.height;
      return Math.round(outer ? hostCross + hostThick - (start + thick) : start - hostCross);
    };
    const spotOf = (box: Box) => `${alongOf(box) < hostAlong ? "before" : "after"} ${rowOf(box)}`;
    // Where the host is going (its spot and the shift it has now, not where an animation has it).
    // One going back into it heads for it as it's drawn: it waits for them where it is (joinUntil), and
    // its layout may already hold what it's about to show (the actions switched into it)
    const hostAt = (): Box => ({
      left: root.offsetLeft + (vertical ? 0 : applied.current.shift),
      top: hostTop + (vertical ? applied.current.shift : 0),
      width: root.offsetWidth,
      height: hostHeight,
    });
    // What one coming out of it comes out of: the same, at the length the plan has (a label folding
    // for them takes a while). Not for one going in: the host it heads for lays out without it
    const along = !vertical && trip === layout ? plannedHost : undefined;
    const splitAt = (): Box => (along ? { ...hostAt(), left: along.left + applied.current.shift, width: along.width } : hostAt());
    // The screen's edge the host is against: the page's actions close to a circle at its level (circle.ts)
    const level: Level = vertical ? (placement === "right" ? "right" : "left") : placement.startsWith("bottom") ? "bottom" : "top";
    // The host's centre at its spot: where it closes to a circle
    const hostCentre = () =>
      vertical
        ? atPoint(root.offsetLeft + root.offsetWidth / 2, hostAlong)
        : atPoint(hostAlong, root.offsetTop + root.offsetHeight / 2);
    // Going back into the host (tucked in on their page, ended, the actions hidden): the host and the
    // others wait where they are until they're in, and move then. The mirror of coming out (the host
    // settles first, then they come out): the host used to open its label and slide at once, over
    // them, and they shrank behind it. The others don't start changing side or row meanwhile: they'd do it
    // twice (once for the host as it is, once for it with them in)
    if (animate && !reduced && !tucked && rejoining.current.size === 0) {
      const joining = entries
        .filter(
          (entry) =>
            entry.presence === "hidden" &&
            presences.current.get(entry.electron.id) === "compact" &&
            (entry.leaving ? (entry.electron.input.ending ?? host.electronEnding) : "join") !== "pop",
        )
        .map((entry) => elements.current.get(entry.electron.id));
      const actionsWere = presences.current.get(ACTIONS);
      if (!atomOut && (actionsWere === "compact" || actionsWere === "rest")) joining.push(atomElement ?? undefined);
      const going = joining.filter((element): element is HTMLElement => !!element);
      const lasts = going.map((element) => {
        const { fade, change, exit } = durations(element);
        // (the page's actions close to a circle first, circle.ts: switched into the pill, leaving the page,
        // or going in for a panel)
        const closesFirst = element === atomElement;
        return closesFirst ? closingTime({ fade, change }) + exit : fade + exit;
      });
      const now = performance.now();
      const until = now + Math.max(0, ...lasts);
      if (lasts.length && until > joinUntil.current) {
        joinUntil.current = until;
        setTimeout(() => arrange.current(true), until - now + 20);
      }
      // Switched into the pill: none changes side or row until they've opened in it too (Actions.tsx,
      // a frame later). Planned from the pill without them, an electron went to a new spot, then back
      // as the pill grew. The pill and the others still move with it meanwhile
      if (atomElement && going.includes(atomElement) && host.actionsStyle === "inside" && goingIn.current) {
        const inPill = durations(root);
        const settled = until + inPill.fade + inPill.change + 50;
        if (settled > spotsUntil.current) {
          spotsUntil.current = settled;
          setTimeout(() => arrange.current(true), settled - now + 20);
        }
      }
    }
    const joinHold = performance.now() < joinUntil.current;
    const spotHold = joinHold || performance.now() < spotsUntil.current;
    // One that changes side or row (or actions that turn) goes back into the host first: meanwhile,
    // the host and the others stay where they are; then the host moves as it comes out at its new spot
    const changing = (id: string, box: Box | undefined) =>
      !!box && presences.current.get(id) === "compact" && spots.current.has(id) && spots.current.get(id) !== spotOf(box);
    const turning = !!atomElement && !!atomOut && layout.actionsAcross !== across.current && presences.current.get(ACTIONS) === "compact";
    const startsRejoin =
      animate &&
      !reduced &&
      !spotHold &&
      (out.some(({ electron }) => !rejoining.current.has(electron.id) && changing(electron.id, boxes[electron.id])) ||
        (!!atomOut && !rejoining.current.has(ACTIONS) && (turning || changing(ACTIONS, boxes.actions))));
    const holding = startsRejoin || rejoining.current.size > 0;

    // The host moves to keep the group where its placement says, and leaves the satellites their room
    // From the shift it had to the new one, even onto the other axis (a sidebar now): a placement's
    // move through the circle was measured with the old one still there, so it goes on from it
    const previous = applied.current;
    // At a new placement, the first pass that moves it is one that animates (a pass following a
    // resize, at once, may come first: the host would jump there)
    const settling = holding || joinHold || (!animate && previous.placement !== undefined && previous.placement !== placement);
    const vector = (shift: number, onSide: boolean) => (onSide ? { x: 0, y: shift } : { x: shift, y: 0 });
    const was = vector(previous.shift, previous.vertical);
    const now = vector(trip.shift, vertical);
    // How far the host slides along its edge in this pass
    const hostSlide = vertical ? now.y - was.y : now.x - was.x;
    // The host's slide in this pass, if any: a droplet coming out of it follows it while it's attached
    let slide: Slide | undefined;
    if (!settling && (Math.abs(was.x - now.x) > 0.5 || Math.abs(was.y - now.y) > 0.5)) {
      if (trip.shift) root.style.setProperty("translate", `${now.x}px ${now.y}px`);
      else root.style.removeProperty("translate");
      if (moving && comingOut) {
        // Its actions folding away in it as they come out of it (Actions.tsx): it slides in step with
        // that fold (still while their content fades, then as they shrink, one curve), so its far edge
        // stays where it is. Sliding at once while still long, it ran over an electron beside it
        const { fade, change } = durations(root);
        const from = `${was.x - now.x}px ${was.y - now.y}px`;
        slide = { x: was.x - now.x, y: was.y - now.y, duration: fade + change };
        root.animate([{ translate: from }, { translate: from, offset: fade / (fade + change || 1) }, { translate: "0px 0px" }], {
          id: SHIFT,
          duration: fade + change,
          easing: "ease-in-out",
          composite: "add",
        });
      } else if (moving) {
        // Over the time it resizes, if it's resizing (a panel opening)
        slide = { x: was.x - now.x, y: was.y - now.y, duration: glide };
        root.animate([{ translate: `${was.x - now.x}px ${was.y - now.y}px` }, { translate: "0px 0px" }], {
          id: SHIFT,
          duration: glide,
          easing: "ease-in-out",
          composite: "add",
        });
      }
    }
    // Their room only beside a horizontal host; on a side, the property is the zone's ladder's (Pill/zone.ts)
    // (set again if it went: the zone clears it as the host changes placement)
    const reserve = vertical ? 0 : trip.reserve;
    const room = root.style.getPropertyValue("--_mp-shift-x");
    if (!settling) {
      // The room they'll take, at once: the navbar folds its label for it (PillNavbar/room.ts measures with it)
      if (reserve) root.style.setProperty(PLANNED_ROOM, `${reserve}px`);
      else root.style.removeProperty(PLANNED_ROOM);
      // The room itself caps the host's length: while its label folds for it, the host is still longer,
      // and the cap would cut it short at once (a jump, the electron still a droplet). It waits until
      // the host is short enough, or the fold's time (a centred host: elsewhere it also moves the host)
      const folding =
        reserve > (Number.parseFloat(room) || 0) &&
        layout === asFolded &&
        (placement === "top" || placement === "bottom") &&
        root.offsetWidth > input.viewport.width - offset * 2 - reserve + 0.5;
      if (!folding) foldingSince.current = undefined;
      else if (foldingSince.current === undefined) {
        foldingSince.current = performance.now();
        const wait = timings.change * 2;
        setTimeout(() => arrange.current(false), wait + 20);
      }
      const waits = folding && performance.now() - foldingSince.current! < timings.change * 2;
      if (reserve && !waits && room !== `${reserve}px`) root.style.setProperty("--_mp-shift-x", `${reserve}px`);
      else if (!reserve && previous.reserve && room === `${previous.reserve}px`) {
        const before = root.offsetWidth;
        root.style.removeProperty("--_mp-shift-x");
        // An open panel takes the room they free at once (its max size): it grows into it as the group
        // re-centres (it jumped wider, half off the screen, then slid back)
        const after = root.offsetWidth;
        if (panelHeld.current) {
          // In: the panel opens now, as it always does, into the room they freed
          panelHeld.current = false;
          host.holdPanel?.(false);
        } else if (moving && host.panel && Math.abs(after - before) > 0.5) {
          root.animate([{ inlineSize: `${before}px` }, { inlineSize: `${after}px` }], { id: SHIFT, duration: timings.change, easing: "ease-in-out" });
        }
      }
      applied.current = { shift: trip.shift, reserve, vertical, placement };
    }

    // Back into the host now, out again at its new spot once it's in
    const rejoin = (id: string, element: HTMLElement, then: () => void) => {
      rejoining.current.add(id);
      const { exit } = durations(element);
      drop(root, element, "join", 0, exit);
      setTimeout(() => {
        rejoining.current.delete(id);
        then();
      }, exit + 20);
    };

    // The page's actions switched into the pill or out of it (actionsStyle)
    const styleChanged = lastStyle.current !== host.actionsStyle;
    if (animate) lastStyle.current = host.actionsStyle;
    // While the satellites slide: each one's start and end along the edge, for the ones that pass each other
    const slides: { element: HTMLElement; from: number; to: number }[] = [];

    // The actions: into their spot, out of the host as they come, back into it as they go
    if (atomElement) {
      const was = presences.current.get(ACTIONS);
      const box = boxes.actions;
      // Turning across: placed (and coming out) on the next pass, once it has turned
      const settled = layout.actionsAcross === across.current;
      const moved = !!box && spots.current.has(ACTIONS) && spots.current.get(ACTIONS) !== spotOf(box);
      // Before or after the host (a spot is its side, then its row)
      const sideChanged = moved && spots.current.get(ACTIONS)!.split(" ")[0] !== spotOf(box!).split(" ")[0];
      if (animate && atomOut && was === "compact" && !settled && !sideChanged && !reduced && !rejoining.current.has(ACTIONS) && !spotHold) {
        // Turning on the same side: to a circle at the pill's level, the host and the others holding
        // meanwhile; turned once it's a circle, then placed (it slides there) and opened, below
        const turnTo = layout.actionsAcross;
        const { fade, change } = durations(atomElement);
        // Where they were, at the size they had: another list of actions that makes them turn is laid
        // out already (they used to close to a circle off their spot, over the host)
        turnFrom.current = atomPlaced.current ?? {
          left: Number.parseFloat(atomElement.style.left),
          top: placedTop(atomElement, atomElement.offsetHeight),
          width: atomElement.offsetWidth,
          height: atomElement.offsetHeight,
        };
        turnPhase.current = "closing";
        rejoining.current.add(ACTIONS);
        refresh();
        setTimeout(() => {
          rejoining.current.delete(ACTIONS);
          // Their spot is the turned one now: nothing to go back into the host for
          spots.current.delete(ACTIONS);
          turnFrom.current = null;
          turnPhase.current = "turned";
          setActionsAcross(turnTo);
          refresh();
        }, fade + change + 20);
      } else if (animate && atomOut && was === "compact" && (!settled || moved) && !reduced && !rejoining.current.has(ACTIONS) && !spotHold) {
        // Changing sides: back into the host, then out again on its new side (turned if they turn too)
        const turnTo = layout.actionsAcross;
        // In at the size they had: another list that sends them to the other side is laid out already.
        // They took its size at once, where they were (over the host, at 700 px), then went in (B14)
        const old = atomPlaced.current;
        const hold =
          old && typeof atomElement.animate === "function"
            ? atomElement.animate(
                [0, 1].map(() => ({ width: `${old.width}px`, height: `${old.height}px`, minWidth: "0px", maxWidth: "none", minHeight: "0px", maxHeight: "none" })),
                { id: HOLD_SIZE, duration: 60_000, fill: "forwards" },
              )
            : undefined;
        // As a circle, as everywhere else (circle.ts): their content fades, they close to a circle at
        // the host's level, then it goes in. They went in as a pill shrinking at its own proportions
        // (round 5, V4)
        const timings = durations(atomElement);
        const closing = closingTime(timings);
        rejoining.current.add(ACTIONS);
        drop(root, atomElement, "join", closing, timings.exit, undefined, undefined, 0, circleSpot(level));
        closeToCircle(atomElement, old?.width ?? atomElement.offsetWidth, old?.height ?? atomElement.offsetHeight, timings.exit, level, timings);
        setTimeout(() => {
          rejoining.current.delete(ACTIONS);
          hold?.cancel();
          presences.current.set(ACTIONS, "hidden");
          spots.current.delete(ACTIONS);
          setActionsAcross(turnTo);
          refresh();
        }, closing + timings.exit + 20);
      } else if (animate && atomOut && !settled && !rejoining.current.has(ACTIONS) && !spotHold) {
        // They turn after a render only, never while following the host as it resizes (no back and forth)
        setActionsAcross(layout.actionsAcross);
      }
      // Closing to turn, as their size animates: towards their middle along the pill, and across it
      // against the screen's edge, where the pill is (a column next to a bottom pill closes down to its
      // level, instead of floating above it as a circle)
      const from = turnFrom.current;
      if (turnPhase.current === "closing" && from) {
        const width = atomElement.offsetWidth;
        const height = atomElement.offsetHeight;
        const left = vertical
          ? placement === "right" ? from.left + from.width - width : from.left
          : from.left + from.width / 2 - width / 2;
        const top = vertical
          ? from.top + from.height / 2 - height / 2
          : placement.startsWith("bottom") ? from.top + from.height - height : from.top;
        place(atomElement, left, top, height, byBottom);
        // Where they are as they close: turned, they slide to their spot from there. From the column's
        // height, they went back up to its top once a circle, and slid down again (A39)
        atomPlaced.current = { left, top, width, height };
      }
      // With a wheel, short of room: their row cut short to what shows (set after a render only, like turning)
      if (animate && atomOut && actionsBox.current) {
        const { wheel } = actionsBox.current;
        const length = layout.actionsShown !== undefined ? wheel.action + (layout.actionsShown - 1) * wheel.step : undefined;
        if (length !== wheelLength) setWheelLength(length);
      }
      // (not to a new spot in a pass following a resize: through the host, once it has settled)
      if (box && atomOut && settled && !rejoining.current.has(ACTIONS) && !holding && !joinHold && (animate || !moved) && turnPhase.current !== "closing") {
        // By the edge that faces the host: an action's label opening on hover grows away from it. In a
        // row of their own above or below it (actionsSide="beside"), by the end lined up with it: by
        // the far one, they grew from the end that moves, and another list's size jumped (round 4)
        const hostLength = vertical ? root.offsetHeight : root.offsetWidth;
        const hostStart = hostAlong - hostLength / 2;
        const boxStart = vertical ? box.top : box.left;
        const boxEnd = boxStart + (vertical ? box.height : box.width);
        const acrossHost = boxEnd > hostStart + 0.5 && boxStart < hostStart + hostLength - 0.5;
        const before = acrossHost
          ? Math.abs(boxEnd - (hostStart + hostLength)) < Math.abs(boxStart - hostStart)
          : alongOf(box) < hostAlong;
        // (coming out as a circle, they're drawn at its size: their size is the plan's then. Read as
        // they're drawn, they had shrunk from their size to the circle's, and a slide to that played
        // over the circle: a squashed pill came out, after a panel (round 4, C1))
        const asCircle = drawnAsCircle(atomElement);
        const width = (!asCircle && atomElement.offsetWidth) || box.width;
        const height = (!asCircle && atomElement.offsetHeight) || box.height;
        // From where it was placed, not where an animation has it now
        const from = { left: Number.parseFloat(atomElement.style.left), top: placedTop(atomElement, atomPlaced.current?.height ?? height) };
        // And across it by the screen's edge, where the pill is: a column next to a bottom pill grows up
        // from its level as actions come, instead of jumping up and growing down
        const placedAt = (width: number, height: number) => ({
          left: vertical ? (placement === "right" ? box.left + box.width - width : box.left) : before ? box.left + box.width - width : box.left,
          top: vertical ? (before ? box.top + box.height - height : box.top) : placement.startsWith("bottom") ? box.top + box.height - height : box.top,
        });
        const { left, top } = placedAt(width, height);
        place(atomElement, left, top, height, byBottom);
        spots.current.set(ACTIONS, spotOf(box));
        // Another list of actions, same spot: their own size changed, and their edge facing the host moved
        // only as the host did (sliding to keep the group centred, or not at all). They go with it,
        // resizing as they slide, with no circle (another satellite coming or going still moves them
        // through a circle, below)
        const placedLast = atomPlaced.current;
        const facing = (at: Box) => (vertical ? (before ? at.top + at.height : at.top) : before ? at.left + at.width : at.left);
        const resized = !!placedLast && (Math.abs(placedLast.width - width) > 0.5 || Math.abs(placedLast.height - height) > 0.5);
        const withHost = resized && Math.abs(facing({ left, top, width, height }) - facing(placedLast!) - hostSlide) <= 1;
        atomPlaced.current = { left, top, width, height };
        if (turnPhase.current === "sliding") {
          // On its way to its spot: it opens once there
        } else if (animate && turnPhase.current === "turned") {
          // Turned, a circle: it slides to its spot (by the edge that faces the host), then opens there
          turnPhase.current = null;
          if (moving && Number.isFinite(from.left) && Number.isFinite(from.top) && (Math.abs(from.left - left) > 0.5 || Math.abs(from.top - top) > 0.5)) {
            atomElement.animate([{ translate: `${from.left - left}px ${from.top - top}px` }, { translate: "0px 0px" }], {
              id: SHIFT,
              duration: timings.change,
              easing: "ease-in-out",
              composite: "add",
            });
            turnPhase.current = "sliding";
            setTimeout(() => {
              turnPhase.current = null;
              refresh();
            }, timings.change);
          } else {
            refresh();
          }
        } else if (animate && (was === undefined || was === "hidden")) {
          // Out of the host (switched out of the pill too, once the ones in it have folded away: handoff.ts)
          // At their size as they are now: turned while they were in, they don't grow from their old shape
          cancel(atomElement, MORPH, true);
          cancel(atomElement, MOVE);
          drop(root, atomElement, "split", 0, durations(atomElement).enter, splitAt, slide, settlesIn(root), circleSpot(level));
          // As a circle, then opening to their pill, then their content showing (circle.ts)
          openFromCircle(atomElement, durations(atomElement), durations(atomElement).enter, level);
        } else if (moving && (was === "compact" || was === "rest") && Number.isFinite(from.left) && Number.isFinite(from.top)) {
          // Further along their side (the host resizing, the group gathering or spreading), or resized where
          // they are: they slide there, at their old size growing (or shrinking) to the new one on the way,
          // so both their edges move together. Never through a circle on their side and row: a few pixels
          // (Safari's toolbar) cost a shrink and a grow, and the circle looked like they were leaving
          if (withHost && placedLast) {
            atomElement.animate(
              [
                { width: `${placedLast.width}px`, height: `${placedLast.height}px` },
                { width: `${width}px`, height: `${height}px` },
              ],
              { id: SHIFT, duration: glide, easing: "ease-in-out" },
            );
            // From the first frame at the size they start from, by that edge: placed at their new size,
            // they sat by the other edge for a frame, until the next pass (a flicker, A24)
            const start = placedAt(placedLast.width, placedLast.height);
            place(atomElement, start.left, start.top, placedLast.height, byBottom);
          }
          // Resized, their edge facing the host is what travels (with the host): as their size animates,
          // each pass places them by that edge, at the size they have then
          const along = withHost ? facing(placedLast!) - facing({ left, top, width, height }) : 0;
          const shift = withHost ? (vertical ? { x: 0, y: along } : { x: along, y: 0 }) : { x: from.left - left, y: from.top - top };
          if (Math.abs(shift.x) > 0.5 || Math.abs(shift.y) > 0.5) {
            slides.push({ element: atomElement, from: vertical ? top + shift.y : left + shift.x, to: vertical ? top : left });
            atomElement.animate([{ translate: `${shift.x}px ${shift.y}px` }, { translate: "0px 0px" }], {
              id: SHIFT,
              duration: glide,
              easing: "ease-in-out",
              composite: "add",
            });
          }
        }
      } else if (animate && !atomOut && (was === "compact" || was === "rest")) {
        const timings = durations(atomElement);
        const { fade, exit } = timings;
        // Back into the host as a circle (circle.ts): they went in as a small pill, at their own
        // proportions (round 4, C1). Their size morph to a circle, running with the droplet from their
        // start edge, took their centre away from the host: closed around it by circle.ts. From their
        // size as laid out: still coming out, they're drawn small, and held at that they went in as a
        // dot off to the side of the host (A33)
        const heldWidth = atomElement.offsetWidth;
        const heldHeight = atomElement.offsetHeight;
        if (styleChanged && host.actionsStyle === "inside" && goingIn.current) {
          // Switched into the pill: back into it as when they hide, the pill showing them once they're in
          // (handoff.ts). They used to bud into their spot in the pill as it showed them already: twice,
          // and the pill jumped to its new length at once
          // Their content fades, they close to a circle where they stand, then the circle goes in
          setHandoff(host.store, "in");
          const closing = closingTime(timings);
          drop(root, atomElement, "join", closing, exit, undefined, undefined, 0, circleSpot(level));
          closeToCircle(atomElement, heldWidth, heldHeight, exit, level, timings);
          setTimeout(() => {
            goingIn.current = false;
            setHandoff(host.store, undefined);
            refresh();
          }, closing + exit + 20);
        } else if (tucked) {
          bud(root, atomElement, "join", 0, Math.max(exit, fade + durations(atomElement).change), hostCentre());
        } else {
          // Leaving the page (none left on it), or into the pill for a panel with no room for them beside
          // it: the same, closing to a circle where they stand first, the host and the others waiting for
          // them (joinUntil), and the panel too (host.holdPanel). They went in at once, with the electrons,
          // rounding into a circle on the way: the user prefers the full C there too (after round 4)
          drop(root, atomElement, "join", closingTime(timings), exit, undefined, undefined, 0, circleSpot(level));
          closeToCircle(atomElement, heldWidth, heldHeight, exit, level, timings);
          // Going in from now on, even while the others hold their places (an electron changing rows):
          // seen as still out, each pass played the way in again, from the start (A38)
          presences.current.set(ACTIONS, "hidden");
        }
        spots.current.delete(ACTIONS);
      }
      if (animate && !rejoining.current.has(ACTIONS) && !holding && (settled || !atomOut)) presences.current.set(ACTIONS, actionsPresence);
    }
    const crossOf = rowOf;
    out.forEach(({ electron }, index) => {
      const element = elements.current.get(electron.id)!;
      const box = boxes[electron.id];
      const was = presences.current.get(electron.id);
      // On its way back in, to come out elsewhere: it stays where it was meanwhile
      if (rejoining.current.has(electron.id)) return;
      if (splitNext.current.delete(electron.id)) {
        // Back in: out at its new spot, as the host moves
        place(element, box.left, box.top, box.height, byBottom);
        rows.current.set(electron.id, String(crossOf(box)));
        drop(root, element, "split", 0, durations(element).enter, splitAt, slide, settlesIn(root));
        return;
      }
      const moved = was === "compact" && spots.current.has(electron.id) && spots.current.get(electron.id) !== spotOf(box);
      if (animate && moved && !reduced && !spotHold) {
        spots.current.set(electron.id, spotOf(box));
        rejoin(electron.id, element, () => {
          splitNext.current.add(electron.id);
          arrange.current(true);
        });
        return;
      }
      // Another one is going back in: this one waits with the host. And a pass following a resize
      // (a phone turned) leaves one with a new spot where it is: the next one, once it has settled,
      // takes it there through the host
      // (and while others go back into the host: it waits with it, and they move together once they're in)
      // (one whose spot changes meanwhile waits where it is too: spotHold)
      if (holding || joinHold || (moved && (!animate || spotHold))) return;
      spots.current.set(electron.id, spotOf(box));
      // From where it was placed, not where an animation (a split, a slide) has it now
      const from = { left: Number.parseFloat(element.style.left), top: placedTop(element, box.height) };
      place(element, box.left, box.top, box.height, byBottom);
      const row = String(crossOf(box));
      const changedRow = rows.current.has(electron.id) && rows.current.get(electron.id) !== row;
      rows.current.set(electron.id, row);
      const placed = Number.isFinite(from.left) && Number.isFinite(from.top);
      if (!animate) {
        if (changedRow && placed && !reduced && typeof element.animate === "function") {
          element.animate([{ translate: `${from.left - box.left}px ${from.top - box.top}px` }, { translate: "0px 0px" }], {
            id: SHIFT,
            duration: timings.change,
            easing: "ease-in-out",
            composite: "add",
          });
        }
        return;
      }
      if (was === undefined || was === "hidden") {
        // Out of the one next to it, or of the host
        const before = out[index - 1];
        const neighbour = before ? elements.current.get(before.electron.id) : undefined;
        const anchor = neighbour && before && nextTo(boxes[before.electron.id], box, gap) ? neighbour : root;
        if (anchor === root) drop(root, element, "split", 0, durations(element).enter, splitAt, slide, settlesIn(root));
        else drop(anchor, element, "split", 0, durations(element).enter);
      } else if (moving && placed && (Math.abs(from.left - box.left) > 0.5 || Math.abs(from.top - box.top) > 0.5)) {
        // Along its side, in its row (the host resizing, the group gathering or spreading): it slides
        // there, however far (it went down to a droplet and back past a few pixels: Safari's toolbar)
        slides.push({ element, from: vertical ? from.top : from.left, to: vertical ? box.top : box.left });
        element.animate([{ translate: `${from.left - box.left}px ${from.top - box.top}px` }, { translate: "0px 0px" }], {
          id: SHIFT,
          duration: glide,
          easing: "ease-in-out",
          composite: "add",
        });
      }
    });
    // Two that pass each other (the actions and an electron swapping places): they melt together as they meet
    const passing = new Set<HTMLElement>();
    slides.forEach((a, i) =>
      slides.slice(i + 1).forEach((b) => {
        if (Math.sign(a.from - b.from) !== Math.sign(a.to - b.to)) {
          passing.add(a.element);
          passing.add(b.element);
        }
      }),
    );
    if (passing.size > 1) playNecks([...passing], timings.change);

    if (!host.panel) panelHeld.current = false;
    // Holding: the next pass, once it's back in, takes the others' changes
    if (animate && !holding) {
      for (const entry of entries) {
        const element = elements.current.get(entry.electron.id);
        if (!element || entry.presence !== "hidden" || presences.current.get(entry.electron.id) !== "compact") continue;
        const ending = entry.leaving ? (entry.electron.input.ending ?? host.electronEnding) : "join";
        spots.current.delete(entry.electron.id);
        if (ending === "pop") continue; // the stylesheet scales it out
        const { fade, change, exit } = durations(element);
        if (tucked) {
          // For a notification (or a trip): with the host as it closes, into its centre, where it ends as a circle.
          // One that ends then too (an upload that ends with a notification): its edge is gone by the time it
          // gets there, so it shrank on its own, away from the circle, as if it popped
          bud(root, element, "join", 0, Math.max(exit, fade + change), hostCentre());
        } else {
          drop(root, element, "join", fade, exit);
        }
      }
      for (const entry of entries) presences.current.set(entry.electron.id, entry.presence);
    }
  };

  useIsomorphicLayoutEffect(() => arrange.current(true));

  // The electrons follow the host's edge at every frame as it resizes, and the screen's
  useEffect(() => {
    const root = host.rootRef.current;
    if (!root) return;
    // Once it has settled, everything is decided again (turning, a row, a wheel), as after a render
    let settle: ReturnType<typeof setTimeout> | undefined;
    const follow = () => {
      arrange.current(false);
      clearTimeout(settle);
      settle = setTimeout(() => arrange.current(true), SETTLED);
    };
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(follow);
    observer?.observe(root);
    // The actions' pill too: it resizes as the page's actions change
    if (atom.current) observer?.observe(atom.current);
    window.addEventListener("resize", follow);
    return () => {
      clearTimeout(settle);
      observer?.disconnect();
      window.removeEventListener("resize", follow);
    };
  }, [host.rootRef, placement, !!shownActions]);

  // The satellites gone: the host gets its own spot back, and their room (if it's still theirs: on a
  // side, the zone's ladder sets the same property)
  useEffect(() => {
    const root = host.rootRef.current;
    return () => {
      if (!root) return;
      root.style.removeProperty("translate");
      const { reserve } = applied.current;
      if (reserve && root.style.getPropertyValue("--_mp-shift-x") === `${reserve}px`) root.style.removeProperty("--_mp-shift-x");
      root.style.removeProperty(PLANNED_ROOM);
      setHandoff(host.store, undefined);
      applied.current = { shift: 0, reserve: 0, vertical: false };
    };
  }, [host.rootRef]);

  // The ones that ended leave the page once they've gone
  const leavingIds = entries.filter((entry) => entry.leaving).map((entry) => entry.electron.id);
  useEffect(() => {
    if (leavingIds.length === 0) return;
    const timers = leavingIds.map((id) => {
      const element = elements.current.get(id);
      const { fade, change, exit } = element ? durations(element) : { fade: 150, change: 250, exit: 300 };
      return setTimeout(() => {
        shown.current.delete(id);
        presences.current.delete(id);
        rows.current.delete(id);
        spots.current.delete(id);
        refresh();
      }, fade + change + exit + 100);
    });
    return () => timers.forEach(clearTimeout);
  }, [leavingIds.join(" ")]);

  // Milestones, said once
  const [announcement, setAnnouncement] = useState("");
  const announced = useRef(new Map<string, string | undefined>());
  useEffect(() => {
    for (const electron of electrons) {
      const text = electron.input.announce;
      if (text && announced.current.get(electron.id) !== text) setAnnouncement(text);
      announced.current.set(electron.id, text);
    }
  }, [electrons]);

  return (
    <>
      {entries.map(({ electron, presence, leaving }) => {
        const ending = electron.input.ending ?? host.electronEnding;
        return (
          <Pill
            key={electron.id}
            ref={(element: HTMLElement | null) => {
              if (element) elements.current.set(electron.id, element);
              else elements.current.delete(electron.id);
            }}
            placement="inline"
            ladder={false}
            moveThroughCircle={false}
            theme={host.theme}
            variant={electron.input.variant ?? host.variant}
            presence={presence}
            data-satellite="electron"
            data-ending={leaving && ending === "pop" ? "pop" : undefined}
            style={host.tokens ? { ...host.tokens, ...ELECTRON_STYLE } : ELECTRON_STYLE}
          >
            <ElectronBody electron={electron} host={host} />
          </Pill>
        );
      })}
      {shownActions && (
        <Pill
          ref={atom}
          placement="inline"
          ladder={false}
          moveThroughCircle={false}
          theme={host.theme}
          variant={host.variant}
          orientation={(host.vertical !== actionsAcross) ? "vertical" : "horizontal"}
          // No scene: another list of actions resizes their pill where it is (it went through a circle,
          // then often through another one to follow the host)
          presence={actionsPresence}
          role="group"
          aria-label={host.actionsLabel}
          data-satellite="actions"
          style={host.tokens ? { ...host.tokens, ...ELECTRON_STYLE } : ELECTRON_STYLE}
        >
          <ActionList items={shownActions} host={host} wheel={wheelLength} />
        </Pill>
      )}
      {entries.map(({ electron, presence }) =>
        electron.input.orbitals?.length ? (
          <Orbitals
            key={`orbitals ${electron.id}`}
            electron={electron}
            getElement={() => elements.current.get(electron.id)}
            host={host}
            out={presence !== "hidden"}
          />
        ) : null,
      )}
      <div role="status" aria-live="polite" aria-atomic="true" data-mp="announcer" style={VISUALLY_HIDDEN}>
        {announcement}
      </div>
    </>
  );
}
