// What the steps of a pass share (arranger.ts): what was read of the page, what
// was planned, and how one satellite moves next to the host.
import { atPoint, type Box, type Inside } from "../Pill/droplet";
import { playOrbit } from "../Pill/goo";
import type { PillPlacement, PillPresence } from "../Pill/types";
import type { Electron } from "../store/store";
import { slideFrom, type Offset } from "../utils/motion";
import { readTimings, type Timings } from "../utils/timing";
import type { DropOptions, Slide } from "./drop";
import { isFarEdge, type HostSpot } from "./hostBox";
import type { HostPlan } from "./hostPlan";
import type { SatelliteLayoutInput } from "./layout";
import { SHIFT, settlesIn } from "./measure";
import type { SatelliteHost } from "./types";

/** A timer set for the end of an animation fires once it's over */
export const MARGIN = 20;

/** An electron on the page, and whether it's out of the host. */
export interface Entry {
  electron: Electron;
  /** It has ended: it stays on the page while it leaves */
  leaving?: boolean;
  presence: PillPresence;
  /** Its presence once the host isn't keeping it in (a notification, a trip) */
  presenceOut: PillPresence;
}

/** What the layer shows, as of its last render. */
export interface Shown {
  host: SatelliteHost;
  entries: readonly Entry[];
  elements: ReadonlyMap<string, HTMLElement>;
  /** The page's actions' pill */
  atom: { current: HTMLElement | null };
  /** All in, for a notification or a trip */
  tucked: boolean;
  /** The page has actions, in a pill of their own */
  hasActions: boolean;
  actionsPresence: PillPresence;
  /** The actions fold away in the pill, to come out of it in their own */
  comingOut: boolean;
  /** The actions run across the pill */
  across: boolean;
  wheelLength: number | undefined;
}

/** What a pass asks the layer to render. */
export interface Controls {
  refresh: () => void;
  /** No room for them beside the open panel: into the pill */
  setInPanel: (inPanel: boolean) => void;
  setAcross: (across: boolean) => void;
  setWheelLength: (length: number | undefined) => void;
}

/** One satellite, as the last passes left it. */
export interface Track {
  presence?: PillPresence;
  /** Where it is next to the host: its side, then its row. One that changes goes through the host */
  spot?: string;
  /** On its way back into the host, to come out elsewhere */
  rejoining?: boolean;
}

/** What a pass reads before it moves anything. */
export interface Pass extends HostSpot {
  shown: Shown;
  root: HTMLElement;
  /** After a render: what moves is animated. Not while following the host as it resizes */
  animate: boolean;
  reduced: boolean;
  /** The host's box across its edge, once its morph is over */
  top: number;
  height: number;
  /** The electrons out of the host, and the page's actions' pill if it is */
  out: Entry[];
  atomOut: HTMLElement | null;
  input: SatelliteLayoutInput;
  /** The host is shorter than with its labels folded */
  squeezed: boolean;
}

/** Where things are along the host's edge and across it, for a planned shift of the host. */
export interface Spots {
  /** The host's centre along its edge, once shifted */
  centre: number;
  along: (box: Box) => number;
  row: (box: Box) => number;
  of: (box: Box) => string;
}

/** What a pass moves, and what waits. */
export interface Step extends Pass {
  plan: HostPlan;
  /** The host's own: on a trip, for its satellites out at its new placement */
  trip: HostPlan;
  spots: Spots;
  /** What moves is animated */
  moving: boolean;
  timings: Timings;
  /** How long a slide along the edge lasts: the change's time, or until the host has settled */
  glide: number;
  /** Satellites are going back into the host: it and the others wait where they are */
  joining: boolean;
  /** None changes side or row for now */
  spotsHeld: boolean;
  /** One goes through the host to its new spot: the host and the others wait */
  holding: boolean;
  /** The host's shift as it has it, and how far it moves along its edge to the planned one */
  shift: number;
  hostMoves: number;
  /** The host's slide along its edge in this pass, if it's animated */
  slide?: Slide;
  /** The satellites sliding in this pass: from where to where along the edge */
  slides: { element: HTMLElement; from: number; to: number }[];
}

export const elementOf = ({ elements }: Shown, { electron }: Entry) => elements.get(electron.id);
export const isOut = ({ presence }: Track) => presence === "compact" || presence === "rest";
export const endingOf = ({ leaving, electron }: Entry, host: SatelliteHost) => (leaving ? (electron.input.ending ?? host.electronEnding) : "join");

/** Where the host is on the screen: through the circle, at its old placement while it closes. */
export const shownPlacement = (root: HTMLElement, host: SatelliteHost) => (root.dataset.placement as PillPlacement | undefined) ?? host.placement;

export const isMove = ({ x, y }: Offset) => Math.abs(x) > 0.5 || Math.abs(y) > 0.5;
export const between = (from: { left: number; top: number }, to: { left: number; top: number }): Offset => ({ x: from.left - to.left, y: from.top - to.top });
export const alongEdge = (length: number, vertical: boolean): Offset => (vertical ? { x: 0, y: length } : { x: length, y: 0 });

export function spotsFor({ root, placement, vertical }: Pass, shift: number): Spots {
  const centre = (vertical ? root.offsetTop : root.offsetLeft) + shift + (vertical ? root.offsetHeight : root.offsetWidth) / 2;
  const cross = vertical ? root.offsetLeft : root.offsetTop;
  const thick = vertical ? root.offsetWidth : root.offsetHeight;
  const along = (box: Box) => (vertical ? box.top + box.height / 2 : box.left + box.width / 2);
  // How far in from the host's outer edge, not where it is on the screen: Safari's toolbar shrinking
  // (or a phone turned) moves the host and every row with it, and that isn't a new spot
  const row = (box: Box) => {
    const start = vertical ? box.left : box.top;
    return Math.round(isFarEdge(placement) ? cross + thick - (start + (vertical ? box.width : box.height)) : start - cross);
  };
  return { centre, along, row, of: (box) => `${along(box) < centre ? "before" : "after"} ${row(box)}` };
}

/** Whether its planned box is at another spot than the one it has, so that it goes there through the host. */
export const changesSpot = (track: Track, spots: Spots, box?: Box) => !!box && track.spot !== undefined && track.spot !== spots.of(box);

/**
 * How a satellite comes out of the host: out of its edge where it's going (its spot and its shift, not
 * where an animation has it), at the length the plan has, once it has settled.
 */
export function outOfHost({ root, vertical, top, height, plan, trip, shift, slide }: Step): Omit<DropOptions, "duration"> {
  const at = () => {
    const { left, width } = vertical || trip !== plan ? { left: root.offsetLeft, width: root.offsetWidth } : plan.host;
    return { left: left + (vertical ? 0 : shift), top: top + (vertical ? shift : 0), width, height };
  };
  return { at, slide, settles: settlesIn(root) };
}

/** Into the host's centre as it closes to a circle, for a notification or a trip: where it ends. */
export function tuckIn({ root, vertical, spots }: Step, element: HTMLElement) {
  const from: Inside = vertical
    ? atPoint(root.offsetLeft + root.offsetWidth / 2, spots.centre)
    : atPoint(spots.centre, root.offsetTop + root.offsetHeight / 2);
  const { fade, change, exit } = readTimings(element);
  playOrbit(root, [{ element, delay: 0, from }], "close", { duration: Math.max(exit, fade + change) });
}

/** Slides it to its place from an offset, at the pace of the group. */
export function slideAlong({ vertical, glide, slides }: Step, element: HTMLElement, from: Offset, to: { left: number; top: number }) {
  if (!isMove(from)) return;
  slides.push({ element, from: vertical ? to.top + from.y : to.left + from.x, to: vertical ? to.top : to.left });
  slideFrom(element, from, { id: SHIFT, duration: glide });
}
