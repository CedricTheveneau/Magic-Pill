// An electron's orbitals on the screen: each one on its spot of the arc
// (orbits.ts), the wheel turning when they don't all fit, its marks past each
// end, its track, and the label of the one under the finger.
import type { BudItem } from "../Pill/goo";
import { everyFrame } from "../utils/motion";
import { parseDuration } from "../utils/timing";
import { otherPills, toPixels } from "./measure";
import { hiddenPast, movedOrbit, orbitalAt, pastEnd, planOrbit, spotOn, wheelEnd, type Orbit } from "./orbits";
import type { SatelliteHost } from "./types";

export const ENDS = ["low", "high"] as const;
export type End = (typeof ENDS)[number];
/** How many orbitals are past each end of the wheel */
export type Past = Record<End, number>;

/** The direction away from the screen's edge, by the host's placement */
const AWAY: Record<string, number> = { bottom: -90, top: 90, left: 0, right: 180 };
/** The other satellites around, which the arc keeps clear of */
const NEIGHBOURS = '[data-mp="pill"]:is([data-satellite="electron"], [data-satellite="actions"])';
/** How far past its ends a drag pulls the wheel (in orbitals), and how long it takes to snap (ms) */
const PULL = 0.35;
const SNAP = 180;

const clamp = (value: number, least: number, most: number) => Math.min(Math.max(value, least), most);

/** The orbitals' tokens, read on the electron. */
export function readSettings(element: HTMLElement) {
  const style = getComputedStyle(element);
  const read = (name: string) => style.getPropertyValue(name);
  return {
    size: toPixels(read("--mp-orbital-size"), element, toPixels(read("--_mp-action-size"), element, 44)),
    distance: toPixels(read("--mp-orbital-distance"), element, 14),
    spread: Number.parseFloat(read("--mp-orbital-spread")) || 0,
    stagger: parseDuration(read("--mp-orbital-stagger"), 30),
    hoverDelay: parseDuration(read("--mp-hover-delay"), 300),
    longPress: parseDuration(read("--mp-long-press"), 450),
  };
}

/** What the ring draws, as of the last render. */
interface RingView {
  host: SatelliteHost;
  /** The electron's pill, once it's on the page */
  electron: () => HTMLElement | undefined;
  count: number;
  /** The one under the finger, the pointer or the focus (-1: none) */
  hot: number;
}

/** `onPast`: the marks past the wheel's ends have something else to say. */
export function createRing(onPast: (past: Past) => void) {
  let view: RingView;
  let orbit: Orbit | undefined;
  let settings: ReturnType<typeof readSettings> | undefined;
  /** How far the wheel has turned, in orbitals (0 when they all fit) */
  let turn = 0;
  let stopTurning = () => {};
  let past: Past = { low: 0, high: 0 };
  /** The electron's colour, for the dots */
  let surface = "";

  const ring = {
    pills: new Map<number, HTMLElement>(),
    marks: { low: null, high: null } as Record<End, HTMLElement | null>,
    track: null as HTMLElement | null,
    label: null as HTMLElement | null,
    /** On their way back in: out of reach, so that a pointer still over them can't hold them */
    closing: false,

    draw: (next: RingView) => {
      view = next;
    },
    isWheel: () => !!orbit?.wheel,
    isPlanned: () => !!orbit,
    settings: () => settings ?? readSettings(view.electron()!),

    /** Where they go, from the electron and what's around it: planned as they open. Whether it could be. */
    plan(): boolean {
      const { host, count } = view;
      const electron = view.electron();
      const root = host.rootRef.current;
      if (!electron || !root) return false;
      settings = readSettings(electron);
      // They go over none of the host, the other electrons and the page's actions, nor, with
      // avoidPills, the other pills on the screen (a sidebar, a help pill…)
      const around = [root, ...document.querySelectorAll<HTMLElement>(NEIGHBOURS)].filter((other) => other !== electron && other.dataset.presence !== "hidden");
      orbit = planOrbit({
        electron: electron.getBoundingClientRect(),
        count,
        size: settings.size,
        distance: settings.distance,
        spread: settings.spread,
        away: AWAY[host.placement.split("-")[0]] ?? -90,
        obstacles: [...around.map((other) => other.getBoundingClientRect()), ...(host.avoidPills ? otherPills(root) : [])],
        viewport: { width: document.documentElement.clientWidth || window.innerWidth, height: window.innerHeight },
        rtl: getComputedStyle(root).direction === "rtl",
      });
      // With dots or a count past the ends, the next ones don't peek out there too
      if (host.orbitalsMore !== "peek") orbit.peek = { low: false, high: false };
      surface = getComputedStyle(electron).backgroundColor;
      turn = 0;
      return true;
    },

    /** Every orbital where the wheel puts it: fading past its ends, out of reach once faint. */
    place() {
      if (!orbit) return;
      const { wheel, x, y, radius } = orbit;
      for (const [index, pill] of ring.pills) {
        const spot = spotOn(orbit, index, turn);
        pill.style.left = `${spot.x - pill.offsetWidth / 2}px`;
        pill.style.top = `${spot.y - pill.offsetHeight / 2}px`;
        pill.style.opacity = wheel ? String(spot.shown) : "";
        pill.style.scale = wheel ? String((0.6 + 0.4 * spot.shown) * (view.hot === index ? 1.12 : 1)) : "";
        pill.style.pointerEvents = ring.closing || (wheel && spot.shown < 0.5) ? "none" : "auto";
      }
      placeMarks(orbit);
      placeLabel(orbit);
      // The track: as far out as the orbitals' outer edges, and a little more
      if (ring.track && settings) {
        const reach = radius + settings.size * 0.8;
        ring.track.style.width = ring.track.style.height = `${reach * 2}px`;
        ring.track.style.translate = `${x - reach}px ${y - reach}px`;
      }
    },

    /** The wheel turns to `to` (a little past its ends while dragging), easing there for a snap. */
    turnTo(to: number, ease = false) {
      if (!orbit?.wheel) return;
      stopTurning();
      const pull = ease ? 0 : PULL;
      const target = clamp(to, -pull, wheelEnd(orbit) + pull);
      const from = turn;
      const set = (next: number) => {
        turn = next;
        ring.place();
      };
      if (!ease) return set(target);
      stopTurning = everyFrame((elapsed) => {
        const t = Math.min(1, elapsed / SNAP);
        set(from + (target - from) * (1 - (1 - t) ** 3));
        return t < 1;
      });
    },
    snap: () => ring.turnTo(Math.round(turn), true),
    stop: () => stopTurning(),
    turned: () => turn,
    reset: () => {
      turn = 0;
    },

    /** A page towards an end (the first slot's end: back, in reading order). */
    turnPage(end: End) {
      if (!orbit?.wheel) return;
      const towards = (end === "low" ? -1 : 1) * (orbit.rtl ? -1 : 1);
      ring.turnTo(Math.round(turn) + towards * Math.max(1, orbit.visible - 1), true);
    },

    /** Turned so that this one is between the arc's ends. */
    bringIntoView(index: number) {
      if (!orbit?.wheel) return;
      const wanted = clamp(turn, index - orbit.visible + 1, index);
      if (wanted !== turn) ring.turnTo(wanted, true);
    },

    /** The orbital at this point of the screen, picked by its angle from the electron's centre (-1: none). */
    at(x: number, y: number): number | undefined {
      const electron = view.electron();
      return orbit && settings && electron ? orbitalAt(orbit, settings.size, electron.offsetWidth / 2, x, y, turn) : undefined;
    },

    /** How far a point is past the orbitals' circle, in px (negative inside). */
    outside: (x: number, y: number) => (orbit ? Math.hypot(x - orbit.x, y - orbit.y) - orbit.radius : Infinity),

    /** The angle of a point around the electron, in degrees, and how far the wheel turns between two of them. */
    angleOf: (x: number, y: number) => (orbit ? (Math.atan2(y - orbit.y, x - orbit.x) * 180) / Math.PI : 0),
    turnBetween(from: number, to: number) {
      const turned = ((to - from + 540) % 360) - 180;
      return orbit ? (orbit.rtl ? turned : -turned) / orbit.step : 0;
    },

    /** The ones that show, each with its delay: one after the other along the arc (or the other way round). */
    sequence(stagger: number, reverse = false): BudItem[] {
      const shown = [...ring.pills]
        .sort(([a], [b]) => a - b)
        .map(([index, element]) => ({ element, shown: orbit ? spotOn(orbit, index, turn).shown : 1 }))
        .filter((item) => item.shown > 0);
      return shown.map((item, rank) => ({ ...item, delay: (reverse ? shown.length - 1 - rank : rank) * stagger }));
    },

    /**
     * Moved by as much as their electron has (it moves with the pill: Safari's toolbar folding, the
     * group re-centring): their motion, relative to their spot, goes on, and they keep their arc.
     */
    follow() {
      const electron = view.electron();
      if (!electron || !orbit) return;
      const { left, top, width, height } = electron.getBoundingClientRect();
      const dx = left + width / 2 - orbit.x;
      const dy = top + height / 2 - orbit.y;
      if (Math.abs(dx) <= 0.5 && Math.abs(dy) <= 0.5) return;
      orbit = movedOrbit(orbit, dx, dy);
      ring.place();
    },
  };

  /** Dots or a count by each end that has more; gone while they close. */
  function placeMarks(orbit: Orbit) {
    const { orbitalsMore } = view.host;
    if (orbitalsMore === "peek") return;
    const counts = hiddenPast(orbit, turn);
    if (counts.low !== past.low || counts.high !== past.high) onPast((past = counts));
    const size = settings?.size ?? 44;
    for (const end of ENDS) {
      const mark = ring.marks[end];
      if (!mark) continue;
      const isCount = orbitalsMore === "count";
      const { offsetWidth: width, offsetHeight: height } = mark;
      // On the end orbital's outer corner, on the side past it: away from the host, as the arc is
      // (a count as a badge on it, dots just clear of it)
      const spot = pastEnd(orbit, end, size * 0.45, size / 2 + (isCount ? Math.min(width, height) / 2 - 2 : 7));
      // Kept on the screen, as the label is (an arc may end by its edge)
      const reach = Math.max(width, height) / 2 + 6;
      const x = clamp(spot.x, reach, (document.documentElement.clientWidth || window.innerWidth) - reach);
      const y = clamp(spot.y, reach, window.innerHeight - reach);
      mark.style.translate = `${x - width / 2}px ${y - height / 2}px`;
      if (!isCount) {
        // Along the orbit, in the electron's colour
        mark.style.rotate = `${spot.angle + 90}deg`;
        mark.style.color = surface;
      }
      const on = orbit.wheel && counts[end] > 0 && !ring.closing;
      mark.style.opacity = on ? "1" : "0";
      mark.style.pointerEvents = on && isCount ? "auto" : "none";
    }
  }

  /** The label of the one under the finger: outwards from it, inside the screen. */
  function placeLabel(orbit: Orbit) {
    const { label } = ring;
    if (!label || view.hot < 0 || !settings) return;
    const spot = spotOn(orbit, view.hot, turn);
    const distance = settings.size / 2 + 22;
    const angle = (spot.angle * Math.PI) / 180;
    const { offsetWidth: width, offsetHeight: height } = label;
    const x = clamp(spot.x + Math.cos(angle) * distance, width / 2 + 6, window.innerWidth - width / 2 - 6);
    const y = clamp(spot.y + Math.sin(angle) * distance, height / 2 + 6, window.innerHeight - height / 2 - 6);
    label.style.translate = `${x - width / 2}px ${y - height / 2}px`;
  }

  return ring;
}

export type Ring = ReturnType<typeof createRing>;
