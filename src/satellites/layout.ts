// Where the satellites go around the host, and how far the host moves to
// keep the group where its placement says. No DOM here: sizes in, boxes out.
//
// Along the host's edge (the main axis: across the screen for a top or
// bottom pill, down it for a sidebar), the electrons go after the pill,
// before it, or beside it, one row towards the page. The group is centred
// (or at the start or the end, for a placement's -start and -end), or the
// satellites are spread to the screen's edges. The page's actions (the wide
// atom) go on the start or the end side, or beside, along the pill or turned
// across it; the electrons or the actions closer to the pill. Short of room,
// they turn across first (or, with a wheel, show what fits), then the last
// ones move beside the pill, like the ladder. Beside it, they make a row of
// their own, clear of each other and of the screen's edges, turning across
// there too if they must, and wrapping into a further row as a last resort.
// Over another pill on the screen (obstacles), the actions go to the other
// side, then turn across, then show fewer in their wheel: the first layout
// clear of them, or the one that covers them least.
import type { Box } from "../Pill/droplet";
import type { PillPlacement } from "../Pill/types";
import type { ActionsSide, ElectronLine, ElectronSide, SatelliteArrangement } from "./types";

export interface Satellite {
  id: string;
  width: number;
  height: number;
}

export interface SatelliteLayoutInput {
  viewport: { width: number; height: number };
  /** Where the host is on its own, without the shift the satellites give it */
  host: Box;
  /**
   * How long the host can get along its main axis when it gives the
   * satellites room (a navbar folding its labels): what decides whether
   * they fit in its row. Default: its own length.
   */
  hostMin?: number;
  placement: PillPlacement;
  /** A sidebar: the main axis runs down the screen */
  vertical: boolean;
  rtl: boolean;
  /** The electrons that are out, in the order they were started */
  electrons: readonly Satellite[];
  /**
   * The page's actions, if they're out: their box along the pill (as wide
   * as their row in a horizontal pill), where they go, and whether they run
   * along the pill, across it, or along unless room runs out ("auto")
   */
  actions?: {
    width: number;
    height: number;
    side: ActionsSide;
    turn: "along" | "across" | "auto";
    /**
     * Short of room, show what fits and turn the rest in a wheel, instead of
     * turning across: how many there are, the pill's length with one, and
     * what each next one adds
     */
    wheel?: { count: number; first: number; step: number };
    /** With a wheel, show at most this many (to keep clear of another pill) */
    shown?: number;
  };
  /** Which are closer to the pill on a side they share. Default here: the electrons (the host's default is the actions) */
  nearest?: "electrons" | "actions";
  side: ElectronSide;
  line: ElectronLine;
  arrange: SatelliteArrangement;
  gap: number;
  /** The screen's offset, as the placements keep it */
  offset: number;
  /** The other pills on the screen, which the satellites keep clear of when they can */
  obstacles?: readonly Box[];
}

export interface SatelliteLayout {
  /** How far the host moves along its main axis (right or down for a positive value), in px */
  shift: number;
  /** The room the satellites take in the host's row, so that it can size itself in the rest */
  reserve: number;
  boxes: Record<string, Box>;
  /** The ones that went beside the pill for lack of room */
  movedBeside: string[];
  /** The actions run across the pill (a column under a horizontal pill, a row beside a sidebar) */
  actionsAcross: boolean;
  /** With a wheel, how many of the actions show, when not all of them fit */
  actionsShown?: number;
}

/** How much of the obstacles the satellites cover, in px² (0: clear of them all) */
export function coverage(boxes: Record<string, Box>, obstacles: readonly Box[]): number {
  let covered = 0;
  for (const box of Object.values(boxes)) {
    for (const obstacle of obstacles) {
      const width = Math.min(box.left + box.width, obstacle.left + obstacle.width) - Math.max(box.left, obstacle.left);
      const height = Math.min(box.top + box.height, obstacle.top + obstacle.height) - Math.max(box.top, obstacle.top);
      if (width > 0 && height > 0) covered += width * height;
    }
  }
  return covered;
}

export function planSatellites(input: SatelliteLayoutInput): SatelliteLayout {
  const first = plan(input);
  const { actions, obstacles } = input;
  if (!actions || !obstacles?.length) return first;
  let best = first;
  let least = coverage(first.boxes, obstacles);
  if (least === 0) return first;
  // The other side, turned across (on either side), then fewer in the wheel
  const otherSide = ({ start: "end", end: "start", beside: undefined } as const)[actions.side];
  const tries: SatelliteLayoutInput["actions"][] = [];
  if (otherSide) tries.push({ ...actions, side: otherSide });
  if (actions.turn === "auto") {
    tries.push({ ...actions, turn: "across" });
    if (otherSide) tries.push({ ...actions, side: otherSide, turn: "across" });
  }
  const { wheel } = actions;
  if (wheel) {
    for (let shown = wheel.count - 1; shown >= 1; shown--) {
      tries.push({ ...actions, shown });
      if (otherSide) tries.push({ ...actions, side: otherSide, shown });
    }
  }
  for (const tried of tries) {
    const layout = plan({ ...input, actions: tried });
    const covered = coverage(layout.boxes, obstacles);
    if (covered < least) {
      best = layout;
      least = covered;
      if (covered === 0) break;
    }
  }
  return best;
}

type Actions = NonNullable<SatelliteLayoutInput["actions"]>;
type Size = Pick<Box, "width" | "height">;
/** The page's actions' id among the satellites */
const ACTIONS = "actions";

const turned = ({ width, height }: Size): Size => ({ width: height, height: width });

/** The actions' size: along the pill, turned across it, or cut short to what a wheel shows. */
function sizeActions(actions: Actions, vertical: boolean) {
  const length = vertical ? "height" : "width";
  const turns = actions.turn === "across";
  const wheel = actions.wheel && actions.wheel.count > 1 && !turns ? actions.wheel : undefined;
  // At most this many of them, when asked (to keep clear of another pill)
  const cap = wheel && actions.shown !== undefined && actions.shown < wheel.count ? actions.shown : undefined;
  const state = { across: turns, shown: cap };
  return {
    state,
    size: (): Size => {
      const { width, height } = actions;
      if (state.across) return turned({ width, height });
      return wheel && state.shown !== undefined ? { width, height, [length]: wheel.first + (state.shown - 1) * wheel.step } : { width, height };
    },
    /** All of them again (or the most asked for), along the pill. */
    reset: () => Object.assign(state, { across: turns, shown: cap }),
    /** Short of room by `over` px: a wheel shows what fits (`least` of them at least), automatic ones turn across. */
    shorten(over: number, least: number) {
      if (!wheel) {
        if (actions.turn === "auto") state.across = true;
        return;
      }
      const room = actions[length] - over;
      const fit = room < wheel.first ? 0 : Math.min(wheel.count, 1 + Math.floor((room - wheel.first) / wheel.step));
      if (fit >= Math.min(least, wheel.count) && fit < wheel.count) state.shown = Math.min(fit, cap ?? fit);
    },
  };
}

/** A row across the edge: the host's, or one further in. */
interface Row {
  start: number;
  thickness: number;
}

/** Along the edge, everything is measured from its start (the right in a right-to-left page); across it, from the screen's. */
function plan(input: SatelliteLayoutInput): SatelliteLayout {
  const { viewport, host, placement, vertical, electrons, side, line, gap, offset, actions } = input;
  const rtl = input.rtl && !vertical;
  const edge = vertical ? viewport.height : viewport.width;
  const available = edge - offset * 2;
  const sizedActions = actions && sizeActions(actions, vertical);
  const sizeOf = (id: string): Size => (id === ACTIONS ? sizedActions!.size() : electrons.find((electron) => electron.id === id)!);
  const lengthOf = (id: string) => (vertical ? sizeOf(id).height : sizeOf(id).width);
  const thicknessOf = (id: string) => (vertical ? sizeOf(id).width : sizeOf(id).height);
  const hostLength = vertical ? host.height : host.width;
  /** With the gap each one keeps from the next */
  const roomOf = (ids: readonly string[]) => ids.reduce((sum, id) => sum + lengthOf(id) + gap, 0);
  const lengthOfRow = (ids: readonly string[]) => Math.max(0, roomOf(ids) - gap);

  // Which side each one takes; across, the ones after the first stack on it
  const sides: Record<ElectronSide, string[]> = { before: [], after: [], beside: [] };
  const ids = electrons.map((electron) => electron.id);
  const stacked = line === "across" ? ids.slice(1) : [];
  sides[side].push(...(line === "across" ? ids.slice(0, 1) : ids));
  const actionsSide = actions && ({ start: "before", end: "after", beside: "beside" } as const)[actions.side];
  const actionsNearer = input.nearest === "actions";
  if (actionsSide) {
    if (actionsNearer && actionsSide !== "beside") sides[actionsSide].unshift(ACTIONS);
    else sides[actionsSide].push(ACTIONS);
  }

  // Short of room, even with the host as short as it gets: the actions first (two in their wheel at
  // least), then the farthest ones go beside the pill, the last electrons first
  const missing = () => roomOf(sides.before) + Math.min(hostLength, input.hostMin ?? Infinity) + roomOf(sides.after) - available;
  if (sizedActions && actionsSide !== "beside" && missing() > 0) sizedActions.shorten(missing(), 2);
  const movedBeside: string[] = [];
  const nearest = [...ids.slice(0, 1), ...(actions ? [ACTIONS] : [])];
  for (const id of [...ids.slice(1).reverse(), ...(actionsNearer ? nearest : nearest.reverse())]) {
    if (missing() <= 0) break;
    const from = (["after", "before"] as const).find((side) => sides[side].includes(id));
    if (!from) continue;
    sides[from] = sides[from].filter((other) => other !== id);
    sides.beside.push(id);
    movedBeside.push(id);
  }

  // Beside the pill, a row of their own: the actions first, then the electrons (the first one nearest the end)
  const actionsBeside = sides.beside.includes(ACTIONS);
  const beside = [...(actionsBeside ? [ACTIONS] : []), ...sides.beside.filter((id) => id !== ACTIONS).reverse()];
  if (sizedActions && actionsBeside) {
    sizedActions.reset();
    const over = lengthOfRow(beside) - available;
    if (over > 0) sizedActions.shorten(over, 1);
  }

  // Where each one starts along the edge, one after the other from `start`
  const at: Record<string, number> = {};
  const lineUp = (row: readonly string[], start: number) =>
    row.reduce((cursor, id) => {
      at[id] = cursor;
      return cursor + lengthOf(id) + gap;
    }, start);
  const align = vertical ? undefined : /-(start|end)$/.exec(placement)?.[1];
  const aligned = (room: number, before = 0, after = 0) =>
    align === "start" ? offset + before : align === "end" ? edge - offset - after - room : edge / 2 - room / 2;
  const before = [...sides.before].reverse();
  // Spread: the pill where it is on its own, the satellites at the screen's edges, if they fit
  let hostStart = aligned(hostLength, roomOf(sides.before), roomOf(sides.after));
  const spreads = input.arrange === "spread" && hostStart - offset >= roomOf(sides.before) && edge - offset - hostStart - hostLength >= roomOf(sides.after);
  if (spreads) {
    lineUp(before, offset);
    lineUp(sides.after, edge - offset - lengthOfRow(sides.after));
  } else {
    // Gathered: before, the pill, after, in one row, centred or at an edge
    hostStart = lineUp(before, aligned(roomOf(sides.before) + hostLength + roomOf(sides.after)));
    lineUp(sides.after, hostStart + hostLength + gap);
  }

  // Beside the pill: rows as long as the screen allows, the next ones further in
  const rows: string[][] = [];
  for (const id of beside) {
    const row = rows[rows.length - 1];
    if (row && lengthOfRow([...row, id]) <= available) row.push(id);
    else rows.push([id]);
  }
  for (const row of rows) {
    const length = lengthOfRow(row);
    // Longer than the pill: from its start, kept on the screen
    if (length > hostLength) lineUp(row, Math.max(offset, Math.min(hostStart, edge - offset - length)));
    else {
      // Within its length: the actions at its start, the electrons up to its end
      const others = row.filter((id) => id !== ACTIONS);
      lineUp(others, hostStart + hostLength - lengthOfRow(others));
      if (others.length < row.length) at[ACTIONS] = hostStart;
    }
  }

  // Across the edge: on the host's edge line, beside ones a row in, stacked ones a row further
  const inwards = placement.startsWith("bottom") || placement === "right" ? -1 : 1;
  const boxes: Record<string, Box> = {};
  const put = (id: string, cross: number) => {
    const { width, height } = sizeOf(id);
    if (vertical) boxes[id] = { left: cross, top: at[id], width, height };
    else boxes[id] = { left: rtl ? edge - at[id] - width : at[id], top: cross, width, height };
  };
  /** A row in from `from` (its start and its thickness), against the side facing it */
  const rowIn = (id: string, from: Row) => (inwards < 0 ? from.start - gap - thicknessOf(id) : from.start + from.thickness + gap);
  const hostRow: Row = vertical ? { start: host.left, thickness: host.width } : { start: host.top, thickness: host.height };
  for (const id of [...before, ...sides.after]) put(id, inwards < 0 ? hostRow.start + hostRow.thickness - thicknessOf(id) : hostRow.start);
  rows.reduce((from, row) => {
    for (const id of row) put(id, rowIn(id, from));
    const thickness = Math.max(...row.map(thicknessOf));
    return { start: inwards < 0 ? from.start - gap - thickness : from.start + from.thickness + gap, thickness };
  }, hostRow);
  stacked.reduce((under, id) => {
    at[id] = at[under];
    put(id, rowIn(id, { start: vertical ? boxes[under].left : boxes[under].top, thickness: thicknessOf(under) }));
    return id;
  }, ids[0]);

  const shift = hostStart - (vertical ? host.top : rtl ? edge - host.left - host.width : host.left);
  const { across = false, shown } = sizedActions?.state ?? {};
  return {
    shift: rtl ? -shift : shift,
    reserve: vertical ? 0 : roomOf(sides.before) + roomOf(sides.after),
    boxes,
    movedBeside,
    actionsAcross: across,
    ...(shown !== undefined ? { actionsShown: shown } : {}),
  };
}
