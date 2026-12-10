"use client"
// On a narrow screen, the pill may have no room for two labels: the current
// page's and the one of the item you point at. The pill would clip the last
// items, so the labels that were open fold while the other one is.
//
// Its `labels` say what shows at rest: the current page's label ("current"),
// none ("closed"), or the current one while it fits ("auto": it folds when
// the pill has no room for it, e.g. next to an electron).
import { useEffect, type RefObject } from "react";

import { isClosed } from "../Pill/presence";
import { measureCopy } from "../utils/copy";
import { onResize, pillOf } from "../utils/page";
import { useIsomorphicLayoutEffect } from "../utils/react";

const ACTION = '[data-mp="action"]';

/** Which labels a navbar shows at rest. */
export type NavLabels = "current" | "closed" | "auto";

const navbarOf = (pill: HTMLElement) => pill.querySelector<HTMLElement>('[data-mp="navbar"]');

interface CopyOptions {
  /** Its navbar's labels folded, or the current page's open; left out: as they are */
  folded?: boolean;
  /** The item (its index) whose label is open too */
  open?: number;
  /**
   * Without the room its satellites take beside it: what they plan with. Measured within it, the pill
   * would only seem to fit what they left it the time before
   */
  free?: boolean;
  /** The presence it's going to (it may still show the last one's) */
  presence?: string;
}

/** Measures the pill on a copy, at its full length: on screen, a label with no room is cut short. */
function measurePill<T>(pill: HTMLElement, { folded, open, free, presence }: CopyOptions, read: (copy: HTMLElement) => T): T {
  const copy = pill.cloneNode(false) as HTMLElement;
  // The room its satellites take, or are about to (satellites/hostMoves.ts). On a side, the property is
  // the ladder's (Pill/zone.ts)
  if (!["left", "right"].includes(copy.dataset.placement ?? "")) {
    const planned = copy.style.getPropertyValue("--_mp-room-x");
    if (free) copy.style.removeProperty("--_mp-shift-x");
    else if (planned) copy.style.setProperty("--_mp-shift-x", planned);
  }
  // Open: closed to a circle (on its way to another placement), the pill has no room, and a label
  // folded then would unfold once it's open again
  if (isClosed(copy.dataset.presence)) copy.dataset.presence = "compact";
  if (presence !== undefined && !isClosed(presence)) copy.dataset.presence = presence;
  // (not the page's actions folding away out of it: the navbar takes their room as they go)
  for (const child of pill.children) {
    if (child.getAttribute("data-mp") !== "panel" && !child.hasAttribute("data-leaving")) copy.append(child.cloneNode(true));
  }
  const navbar = navbarOf(copy);
  if (navbar) {
    navbar.removeAttribute("data-tight");
    if (folded !== undefined) navbar.toggleAttribute("data-folded", folded);
    if (open !== undefined) navbar.querySelectorAll(ACTION)[open]?.setAttribute("data-expanded", "");
  }
  for (const node of copy.querySelectorAll<HTMLElement>(`[data-mp="navbar"], [data-mp="actions"], ${ACTION}`)) node.style.flexShrink = "0";
  return measureCopy(pill, copy, read);
}

/**
 * Whether the navbar still fits its pill with this item's label open (or as
 * it is at rest, with no item; `unfold`: with the current page's label open
 * even if it's folded). On a copy: the labels on screen may be moving, and the
 * app's own styles count.
 */
export function fitsWith(navbar: HTMLElement, item: Element | null, { unfold = false, presence }: { unfold?: boolean; presence?: string } = {}): boolean {
  const pill = pillOf(navbar);
  if (!pill) return true;
  const open = item ? [...navbar.querySelectorAll(ACTION)].indexOf(item) : undefined;
  return measurePill(pill, { open, presence, folded: unfold ? false : undefined }, (copy) => {
    const copied = navbarOf(copy);
    return !copied || isInside(copied, copy);
  });
}

/** Its content's length, past the pill's largest size if it goes past it: the scroll width, and its end padding. */
const contentWidth = (copy: HTMLElement) => copy.scrollWidth + (Number.parseFloat(getComputedStyle(copy).paddingRight) || 0);

/**
 * How wide the pill is with all its navbar's labels folded, or its own width
 * if it has no navbar that can fold them (`labels="current"`). The
 * satellites ask, to know whether an electron fits next to it. `content`: its
 * content's width, if that's longer.
 */
export function foldedWidth(pill: HTMLElement, { content = false } = {}): number {
  const navbar = navbarOf(pill);
  if (!navbar || navbar.dataset.labels === "current") return pill.offsetWidth;
  return measurePill(pill, { folded: true, free: true }, (copy) => (content ? Math.max(copy.offsetWidth, contentWidth(copy)) : copy.offsetWidth));
}

/**
 * How wide the pill is with its navbar's current page's label open, when that label folds by itself
 * (`labels="auto"`); undefined otherwise. The satellites plan from it and from `foldedWidth`, never
 * from the width the pill has at the moment: the label folds because of the room they take.
 */
export function unfoldedWidth(pill: HTMLElement): number | undefined {
  if (navbarOf(pill)?.dataset.labels !== "auto") return undefined;
  return measurePill(pill, { folded: false, free: true }, (copy) => {
    // (within the pill, the scroll width has its end padding already)
    const overflows = copy.scrollWidth > copy.clientWidth + 0.5;
    return overflows ? Math.max(copy.offsetWidth, contentWidth(copy)) : copy.offsetWidth;
  });
}

/**
 * How big the pill is open: what a pill closed to a circle (on its way to
 * another placement) opens to. The satellites ask, to give it its room and
 * its spot before it opens.
 */
export const openSize = (pill: HTMLElement): { width: number; height: number } =>
  measurePill(pill, { free: true }, ({ offsetWidth: width, offsetHeight: height }) => ({ width, height }));

/**
 * Whether the navbar ends before the pill's padding does, with what's beside it in the pill too (the
 * page's actions after a divider): nothing of the pill's content runs past it. The navbar alone used
 * to be measured against the whole pill, and squeezed by the actions next to it
 */
function isInside(navbar: HTMLElement, pill: HTMLElement): boolean {
  const style = getComputedStyle(pill);
  const room = pill.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
  const beside = [...pill.children].filter((child) => child !== navbar && !child.contains(navbar) && child.getAttribute("data-mp") !== "panel");
  const others = beside.reduce((sum, child) => sum + (child as HTMLElement).offsetWidth, 0);
  const gaps = beside.length * (parseFloat(style.columnGap) || 0);
  return navbar.scrollWidth + others + gaps <= room + 1;
}

/**
 * What a measurement on a copy of the pill depends on: the screen's size, the page's root (a theme, a
 * font size set there) and the pill's markup, which the copy is made from. Not its animations: a
 * copy has none, so a pill morphing or travelling gets the same answer at every frame
 */
const inputsOf = (pill: HTMLElement) =>
  `${window.innerWidth}x${window.innerHeight} ${document.documentElement.className} ${document.documentElement.getAttribute("style") ?? ""} ${pill.outerHTML}`;

const isHorizontal = (navbar: HTMLElement) => {
  const pill = pillOf(navbar);
  return pill?.dataset.orientation === "horizontal" && pill.dataset.unstyled === undefined;
};

const fold = (navbar: HTMLElement, folded: boolean) => navbar.toggleAttribute("data-folded", folded);
/** Whether the current page's label has no room at rest. */
const mustFold = (navbar: HTMLElement, presence?: string) => isHorizontal(navbar) && !fitsWith(navbar, null, { unfold: true, presence });

/**
 * Writes `data-tight` on the navbar while the item pointed at (or focused with
 * the keyboard) has no room for its label next to the open ones, and
 * `data-folded` while the current page's label folds at rest (`labels`).
 */
export function useRoom(ref: RefObject<HTMLElement | null>, labels: NavLabels = "auto", presence?: string) {
  // As the pill's presence changes (a panel closing): folded or not at once, in the same commit,
  // before the pill (a parent: its layout effects come after) measures the size it's going to
  useIsomorphicLayoutEffect(() => {
    const navbar = ref.current;
    if (navbar && labels === "auto" && presence !== undefined) fold(navbar, mustFold(navbar, presence));
  }, [presence]);

  useEffect(() => {
    const navbar = ref.current;
    if (!navbar) return;
    if (labels !== "auto") {
      fold(navbar, labels === "closed");
      return () => fold(navbar, false);
    }
    // Automatic: folded while the current page's label has no room, checked
    // again whenever the room may change (once per frame at most), and only if
    // something it depends on has: the pill resizes at every frame as it morphs
    const pill = pillOf(navbar);
    let frame = 0;
    let decided = "";
    const check = () => {
      if (pill && inputsOf(pill) === decided) return;
      fold(navbar, mustFold(navbar));
      // (as it is now: folding changed its markup)
      decided = pill ? inputsOf(pill) : "";
    };
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(check);
    };
    // Fonts that load change the labels' widths, and nothing else it reads
    const fontsLoaded = () => {
      decided = "";
      update();
    };
    check();
    const mutations = new MutationObserver(update);
    mutations.observe(navbar, { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
    if (pill) mutations.observe(pill, { attributes: true, attributeFilter: ["style", "data-orientation", "data-presence"] });
    const stopFollowing = onResize([pill], update);
    window.addEventListener("resize", update);
    document.fonts?.addEventListener?.("loadingdone", fontsLoaded);
    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
      stopFollowing();
      window.removeEventListener("resize", update);
      document.fonts?.removeEventListener?.("loadingdone", fontsLoaded);
      fold(navbar, false);
    };
  }, [ref, labels]);

  useEffect(() => {
    const navbar = ref.current;
    if (!navbar) return;
    const release = () => navbar.removeAttribute("data-tight");
    const open = (target: EventTarget | null) => {
      const item = target instanceof Element ? target.closest(ACTION) : null;
      if (!item) return;
      const isAlreadyOpen = item.matches('[aria-current="page"], [aria-current="true"], [data-expanded]');
      navbar.toggleAttribute("data-tight", !isAlreadyOpen && isHorizontal(navbar) && !fitsWith(navbar, item));
    };
    const listening = new AbortController();
    const { signal } = listening;
    // A tap doesn't hover: it doesn't open the label either (L20)
    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType !== "touch") open(event.target);
    };
    const onFocusIn = (event: FocusEvent) => {
      if (event.target instanceof Element && event.target.matches(":focus-visible")) open(event.target);
    };
    const onFocusOut = (event: FocusEvent) => {
      if (!navbar.contains(event.relatedTarget as Node | null)) release();
    };
    navbar.addEventListener("pointerover", onPointerOver, { signal });
    navbar.addEventListener("pointerleave", release, { signal });
    navbar.addEventListener("focusin", onFocusIn, { signal });
    navbar.addEventListener("focusout", onFocusOut, { signal });
    return () => listening.abort();
  }, [ref]);
}
