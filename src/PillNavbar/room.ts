"use client"
// On a narrow screen, the pill may have no room for two labels: the current
// page's and the one of the item you point at. The pill would clip the last
// items, so the labels that were open fold while the other one is.
//
// Its `labels` say what shows at rest: the current page's label ("current"),
// none ("closed"), or the current one while it fits ("auto": it folds when
// the pill has no room for it, e.g. next to an electron).
import { useEffect, type RefObject } from "react";

import { useIsomorphicLayoutEffect } from "../utils/react";

const ACTION = '[data-mp="action"]';

/** Which labels a navbar shows at rest. */
export type NavLabels = "current" | "closed" | "auto";

/**
 * A copy of the pill (and its navbar, if it has one), laid out next to it, hidden, to measure.
 * Removed by the caller. `free`: without the room its satellites take beside it (what they plan
 * with: measured within it, the pill would only seem to fit what they left it the time before).
 */
function layOutCopy(
  pill: HTMLElement,
  prepare: (navbar: HTMLElement) => void = () => {},
  free = false,
  presence?: string,
): { copy: HTMLElement; navbar: HTMLElement | null } {
  const copy = pill.cloneNode(false) as HTMLElement;
  // On a side, the property is the ladder's (Pill/zone.ts), not the satellites'
  const side = copy.dataset.placement === "left" || copy.dataset.placement === "right";
  if (free && !side) copy.style.removeProperty("--_mp-shift-x");
  // With the room the satellites are about to take (Satellites.tsx: it caps the pill once its label
  // has folded for it, or the pill would jump short at once)
  const planned = copy.style.getPropertyValue("--_mp-room-x");
  if (!free && !side && planned) copy.style.setProperty("--_mp-shift-x", planned);
  // Measured open: closed to a circle (on its way to another placement), the pill has no room, and a
  // label folded then would still be folded when it opens again, unfolding once it has (a jump)
  if (copy.dataset.presence === "rest" || copy.dataset.presence === "hidden") copy.dataset.presence = "compact";
  // At the presence it's going to, if asked (it may still show the last one's)
  if (presence !== undefined && presence !== "rest" && presence !== "hidden") copy.dataset.presence = presence;
  // (not the page's actions folding away out of it: the navbar takes their room as they go)
  for (const child of pill.children) {
    if (child.getAttribute("data-mp") !== "panel" && !child.hasAttribute("data-leaving")) copy.append(child.cloneNode(true));
  }
  // No radio groups shared with the real content
  copy.querySelectorAll("[id], [name]").forEach((node) => {
    node.removeAttribute("id");
    node.removeAttribute("name");
  });
  const navbar = copy.querySelector<HTMLElement>('[data-mp="navbar"]');
  if (navbar) {
    navbar.removeAttribute("data-tight");
    prepare(navbar);
  }
  // At its full length: on screen, a label with no room is cut short
  copy.querySelectorAll<HTMLElement>('[data-mp="navbar"], [data-mp="actions"], [data-mp="action"]').forEach((node) => {
    node.style.flexShrink = "0";
  });
  copy.inert = true;
  copy.style.visibility = "hidden";
  pill.after(copy);
  return { copy, navbar };
}

/**
 * Whether the navbar still fits its pill with this item's label open (or as
 * it is at rest, with no item; `unfold`: with the current page's label open
 * even if it's folded). Laid out on a copy, removed before anything is
 * painted: the labels on screen may be moving, and the app's own styles count.
 */
export function fitsWith(navbar: HTMLElement, item: Element | null, { unfold = false, presence }: { unfold?: boolean; presence?: string } = {}): boolean {
  const pill = navbar.closest<HTMLElement>('[data-mp="pill"]');
  if (!pill) return true;
  const index = item ? [...navbar.querySelectorAll(ACTION)].indexOf(item) : -1;
  const { copy, navbar: copied } = layOutCopy(
    pill,
    (laidOut) => {
      if (unfold) laidOut.removeAttribute("data-folded");
      if (index >= 0) laidOut.querySelectorAll(ACTION)[index]?.setAttribute("data-expanded", "");
    },
    false,
    presence,
  );
  const fits = !copied || isInside(copied, copy);
  copy.remove();
  return fits;
}

/**
 * How wide the pill is with all its navbar's labels folded, or its own width
 * if it has no navbar that can fold them (`labels="current"`). The
 * satellites ask, to know whether an electron fits next to it.
 */
export function foldedWidth(pill: HTMLElement, { content = false } = {}): number {
  const navbar = pill.querySelector<HTMLElement>('[data-mp="navbar"]');
  if (!navbar || navbar.dataset.labels === "current") return pill.offsetWidth;
  const { copy } = layOutCopy(pill, (copied) => copied.setAttribute("data-folded", ""), true);
  // `content`: its content's length, past the pill's largest size if it goes past it
  const width = content ? Math.max(copy.offsetWidth, copy.scrollWidth + (Number.parseFloat(getComputedStyle(copy).paddingRight) || 0)) : copy.offsetWidth;
  copy.remove();
  return width;
}

/**
 * How wide the pill is with its navbar's current page's label open, when that label folds by itself
 * (`labels="auto"`); undefined otherwise. The satellites plan from it and from `foldedWidth`, never
 * from the width the pill has at the moment: the label folds because of the room they take, and the
 * room they take depended on whether it had folded (back and forth, every frame).
 */
export function unfoldedWidth(pill: HTMLElement): number | undefined {
  const navbar = pill.querySelector<HTMLElement>('[data-mp="navbar"]');
  if (!navbar || navbar.dataset.labels !== "auto") return undefined;
  const { copy } = layOutCopy(pill, (copied) => copied.removeAttribute("data-folded"), true);
  // Its content's length, past the pill's largest size if it goes past it (it would be cut short).
  // Only then its end padding on top: within it, the scroll width has it already (the pill measured
  // 14 px too long, and the satellites kept 7 px more than their gap on each side)
  const style = getComputedStyle(copy);
  const overflows = copy.scrollWidth > copy.clientWidth + 0.5;
  const width = Math.max(copy.offsetWidth, overflows ? copy.scrollWidth + (Number.parseFloat(style.paddingRight) || 0) : 0);
  copy.remove();
  return width;
}

/**
 * How big the pill is open, laid out on a copy: what a pill closed to a
 * circle (on its way to another placement) opens to. The satellites ask,
 * to give it its room and its spot before it opens.
 */
export function openSize(pill: HTMLElement): { width: number; height: number } {
  const { copy } = layOutCopy(pill, undefined, true);
  const size = { width: copy.offsetWidth, height: copy.offsetHeight };
  copy.remove();
  return size;
}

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
  const pill = navbar.closest<HTMLElement>('[data-mp="pill"]');
  return pill?.dataset.orientation === "horizontal" && pill.dataset.unstyled === undefined;
};

/**
 * Writes `data-tight` on the navbar while the item pointed at (or focused with
 * the keyboard) has no room for its label next to the open ones, and
 * `data-folded` while the current page's label folds at rest (`labels`).
 */
export function useRoom(ref: RefObject<HTMLElement | null>, labels: NavLabels = "auto", presence?: string) {
  // As the pill's presence changes (a panel closing): folded or not at once, in the same commit,
  // before the pill (a parent: its layout effects come after) measures the size it's going to.
  // Decided a frame later, the label folded once the pill had got there, which then jumped (or,
  // settling, took a second step)
  useIsomorphicLayoutEffect(() => {
    const navbar = ref.current;
    if (!navbar || labels !== "auto" || presence === undefined) return;
    if (isHorizontal(navbar) && !fitsWith(navbar, null, { unfold: true, presence })) navbar.setAttribute("data-folded", "");
    else navbar.removeAttribute("data-folded");
  }, [presence]);

  useEffect(() => {
    const navbar = ref.current;
    if (!navbar) return;
    const fold = (folded: boolean) => {
      if (folded) navbar.setAttribute("data-folded", "");
      else navbar.removeAttribute("data-folded");
    };
    if (labels !== "auto") {
      fold(labels === "closed");
      return () => fold(false);
    }
    // Automatic: folded while the current page's label has no room, checked
    // again whenever the room may change (once per frame at most), and only if
    // something it depends on has: the pill resizes at every frame as it morphs,
    // and a copy laid out at every frame made the motion stutter on a phone
    const pill = navbar.closest<HTMLElement>('[data-mp="pill"]');
    let frame = 0;
    let decided = "";
    const check = () => {
      if (pill && inputsOf(pill) === decided) return;
      fold(isHorizontal(navbar) && !fitsWith(navbar, null, { unfold: true }));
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
    const sizes = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(update);
    if (pill) sizes?.observe(pill);
    window.addEventListener("resize", update);
    document.fonts?.addEventListener?.("loadingdone", fontsLoaded);
    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
      sizes?.disconnect();
      window.removeEventListener("resize", update);
      document.fonts?.removeEventListener?.("loadingdone", fontsLoaded);
      fold(false);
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
      if (isAlreadyOpen || !isHorizontal(navbar) || fitsWith(navbar, item)) release();
      else navbar.setAttribute("data-tight", "");
    };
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
    navbar.addEventListener("pointerover", onPointerOver);
    navbar.addEventListener("pointerleave", release);
    navbar.addEventListener("focusin", onFocusIn);
    navbar.addEventListener("focusout", onFocusOut);
    return () => {
      navbar.removeEventListener("pointerover", onPointerOver);
      navbar.removeEventListener("pointerleave", release);
      navbar.removeEventListener("focusin", onFocusIn);
      navbar.removeEventListener("focusout", onFocusOut);
    };
  }, [ref]);
}
