// The electrons: out of the host as a droplet (or out of the one next to them),
// along its edge with the group, and back into it.
import type { Box } from "../Pill/droplet";
import { canAnimate, slideFrom } from "../utils/motion";
import { readTimings } from "../utils/timing";
import { dropIn, dropOut } from "./drop";
import { isBottom, place, placedAt } from "./hostBox";
import { SHIFT } from "./measure";
import { MARGIN, between, changesSpot, elementOf, endingOf, isOut, outOfHost, slideAlong, tuckIn, type Entry, type Step, type Track } from "./pass";

export interface ElectronTrack extends Track {
  row?: number;
  /** Back in: it comes out at its new spot on the next pass */
  comesOut?: boolean;
}

/** Two boxes side by side, a gap apart: the second can come out of the first. */
const nextTo = (a: Box, b: Box, gap: number) => {
  const sideBySide = Math.abs(a.top - b.top) < 2 && Math.abs(Math.abs(a.left - b.left) - (a.width + gap)) < 2;
  const stacked = Math.abs(a.left - b.left) < 2 && Math.abs(Math.abs(a.top - b.top) - (a.height + gap)) < 2;
  return sideBySide || stacked;
};

const comeOut = (step: Step, element: HTMLElement) => dropOut(step.root, element, { duration: readTimings(element).enter, ...outOfHost(step) });

/** Places one that's out. `before`: the one started before it. `again`: a pass, once it's back in. */
export function arrangeElectron(step: Step, entry: Entry, track: ElectronTrack, before: Entry | undefined, again: () => void) {
  const { root, shown, animate, reduced, placement, plan, spots, spotsHeld, input } = step;
  if (track.rejoining) return;
  const element = elementOf(shown, entry)!;
  const { boxes } = plan.layout;
  const box = boxes[entry.electron.id];
  const row = spots.row(box);
  const byBottom = isBottom(placement);
  if (track.comesOut) {
    track.comesOut = false;
    place(element, box, byBottom);
    track.row = row;
    return comeOut(step, element);
  }
  const moved = track.presence === "compact" && changesSpot(track, spots, box);
  if (animate && moved && !reduced && !spotsHeld) {
    // Back into the host now, out again at its new spot once it's in
    track.spot = spots.of(box);
    track.rejoining = true;
    const { exit } = readTimings(element);
    dropIn(root, element, { duration: exit });
    setTimeout(() => {
      track.rejoining = false;
      track.comesOut = true;
      again();
    }, exit + MARGIN);
    return;
  }
  // Another one is going back in: this one waits with the host. And a pass following a resize leaves
  // one with a new spot where it is: the next one, once it has settled, takes it there
  if (step.holding || step.joining || (moved && (!animate || spotsHeld))) return;
  track.spot = spots.of(box);
  const from = placedAt(element, box.height);
  place(element, box, byBottom);
  const changedRow = track.row !== undefined && track.row !== row;
  track.row = row;
  if (!animate) {
    if (changedRow && from && canAnimate(element)) slideFrom(element, between(from, box), { id: SHIFT, duration: step.timings.change });
  } else if (!isOut(track)) {
    // Out of the one next to it, or of the host
    if (before && nextTo(boxes[before.electron.id], box, input.gap)) dropOut(elementOf(shown, before)!, element, { duration: readTimings(element).enter });
    else comeOut(step, element);
  } else if (step.moving && from) {
    slideAlong(step, element, between(from, box), box);
  }
}

/** Whether it goes back into the host in this pass. */
export const goesIn = (entry: Entry, track: ElectronTrack) => entry.presence === "hidden" && track.presence === "compact";

export function takeElectronIn(step: Step, entry: Entry, track: ElectronTrack) {
  const { shown, root } = step;
  const element = elementOf(shown, entry);
  if (!element || !goesIn(entry, track)) return;
  track.spot = undefined;
  if (endingOf(entry, shown.host) === "pop") return; // the stylesheet scales it out
  if (shown.tucked) return tuckIn(step, element);
  const { fade, exit } = readTimings(element);
  dropIn(root, element, { delay: fade, duration: exit });
}
