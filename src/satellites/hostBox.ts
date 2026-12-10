// Where the host and its satellites are on the screen, and placing a
// satellite there.
import type { Box } from "../Pill/droplet";
import type { PillPlacement } from "../Pill/types";
import { openSize } from "../PillNavbar/room";
import { readViewport } from "../utils/page";

/** The host's placement, as its satellites need it. */
export interface HostSpot {
  placement: PillPlacement;
  /** A sidebar: its edge runs down the screen */
  vertical: boolean;
  rtl: boolean;
}

export const isSide = (placement: PillPlacement) => placement === "left" || placement === "right";
export const isBottom = (placement: PillPlacement) => placement.startsWith("bottom");
/** Against the screen's far edge: what's beside the host goes back towards its start */
export const isFarEdge = (placement: PillPlacement) => isBottom(placement) || placement === "right";

/**
 * The host's box at another size than it has now, from where it is by its placement's alignment
 * (centred, or kept at its start or its end; against its side of the screen across it).
 */
export function alignedBox(root: HTMLElement, { placement, vertical, rtl }: HostSpot, { width, height }: { width: number; height: number }): Box {
  const right = root.offsetLeft + root.offsetWidth - width;
  if (vertical) {
    return { left: placement === "right" ? right : root.offsetLeft, top: root.offsetTop + root.offsetHeight / 2 - height / 2, width, height };
  }
  const top = isBottom(placement) ? root.offsetTop + root.offsetHeight - height : root.offsetTop;
  const start = placement.endsWith("-start");
  // A -start or -end placement keeps that edge (the right one for -start in a right-to-left page)
  if (!start && !placement.endsWith("-end")) return { left: root.offsetLeft + root.offsetWidth / 2 - width / 2, top, width, height };
  return { left: start === rtl ? right : root.offsetLeft, top, width, height };
}

/**
 * The host as it will be open, on its way to another placement: a circle then, or growing again
 * (72 px wide, everything would seem to fit beside it). Its size open, on a copy, where it opens.
 */
export const openBox = (root: HTMLElement, spot: HostSpot): Box => alignedBox(root, spot, openSize(root));

/** The screen's length along the host's edge, less its offsets. */
export const mainRoom = (vertical: boolean, offset: number) =>
  readViewport()[vertical ? "height" : "width"] - offset * 2;

/**
 * Places a satellite, fixed: beside a host at the bottom of the screen (`byBottom`), held by its bottom
 * edge as the host is. Safari's toolbar moves the host as the page scrolls: they move with it at once,
 * with no pass.
 */
export function place(element: HTMLElement, { left, top, height }: Omit<Box, "width">, byBottom: boolean) {
  element.style.left = `${left}px`;
  if (byBottom) {
    element.style.top = "auto";
    element.style.bottom = `${window.innerHeight - top - height}px`;
  } else {
    element.style.top = `${top}px`;
    element.style.removeProperty("bottom");
  }
}

/** Where a satellite was placed (not where an animation has it now), whichever edge holds it; undefined before it was. */
export function placedAt(element: HTMLElement, height: number): { left: number; top: number } | undefined {
  const { left, top, bottom } = element.style;
  const spot = {
    left: Number.parseFloat(left),
    top: top === "auto" && bottom ? window.innerHeight - Number.parseFloat(bottom) - height : Number.parseFloat(top),
  };
  return Number.isFinite(spot.left) && Number.isFinite(spot.top) ? spot : undefined;
}
