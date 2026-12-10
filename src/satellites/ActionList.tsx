"use client"
// The page's actions themselves, as the pill's own: their label on hover and
// focus, a link or a button. Another list replaces them in place, the pill
// resizing over the ones that leave.
import { useEffect, useRef, useState, type CSSProperties } from "react";

import PillAction from "../Pill/PillAction";
import { PillActions } from "../Pill/parts";
import type { PillActionItem } from "../store/store";
import { EASING, UNBOUND, canAnimate, taggedAnimations } from "../utils/motion";
import { useIsomorphicLayoutEffect } from "../utils/react";
import { readTimings } from "../utils/timing";
import { INSIDE } from "./measure";
import type { SatelliteHost } from "./types";
import { useActionsWheel } from "./useActionsWheel";

type Items = readonly PillActionItem[];
type RowRef = { current: HTMLElement | null };

const keyOf = (item: PillActionItem) => item.id ?? item.label;
const pillOf = (row: HTMLElement) => row.closest<HTMLElement>('[data-mp="pill"]');

/** The row's length along the pill, as drawn. */
function readLength(row: HTMLElement) {
  const vertical = getComputedStyle(row).flexDirection.startsWith("column");
  return { vertical, length: vertical ? row.offsetHeight : row.offsetWidth };
}

/**
 * In the pill itself, another list (two actions, then four): their row resizes from one list's length
 * to the other, the pill following it at each frame (and the satellites the pill, over the same
 * time), and a shorter list shrinks over the ones leaving (useGoneActions). Not while they open or
 * fold away (InsideActions.tsx), nor cut short by a wheel (its row scrolls).
 */
function useInsideResize(items: Items, track: RowRef, resizes: boolean) {
  // Its length as drawn, whatever changed it: their wheel may have cut them short since the list changed
  const last = useRef<number | undefined>(undefined);
  useEffect(() => {
    const row = track.current;
    if (!row || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      last.current = readLength(row).length;
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, [track]);
  useIsomorphicLayoutEffect(() => {
    const row = track.current;
    if (!row) return;
    const { vertical, length } = readLength(row);
    const before = last.current;
    last.current = length;
    if (!resizes || before === undefined || Math.abs(before - length) < 0.5) return;
    const pill = pillOf(row);
    // (opening or folding away: their own motion has the row's length)
    if (!pill || !canAnimate(row) || taggedAnimations(row, INSIDE).length > 0) return;
    const { change } = readTimings(pill);
    if (change <= 0) return;
    const { minWidth, minHeight, maxWidth, maxHeight } = UNBOUND;
    const at = (size: number) => (vertical ? { minHeight, maxHeight, height: `${size}px` } : { minWidth, maxWidth, width: `${size}px` });
    row.style.overflow = "clip";
    const resize = row.animate([at(before), at(length)], { id: INSIDE, duration: change, easing: EASING });
    const done = () => row.style.removeProperty("overflow");
    resize.finished.then(done, done);
  }, [items]);
}

/** An action gone from the list, and where it's drawn (from the pill's padding edge, as an absolute box is placed) */
interface Gone {
  item: PillActionItem;
  left: number;
  top: number;
}

/**
 * The actions gone from the list, for a moment: the pill shrinks to the new list over them (it clips
 * them), then they go, fading as it ends. Not when cut short by a wheel (`keep`): its row scrolls.
 */
function useGoneActions(items: Items, track: RowRef, keep: boolean): Gone[] {
  const spots = useRef(new Map<string, Gone>());
  const [shown, setShown] = useState(items);
  const [gone, setGone] = useState<Gone[]>([]);
  if (items !== shown) {
    // (set while rendering: the ones leaving show in the same frame as the new list)
    setShown(items);
    const leaving = new Map(gone.map((one) => [keyOf(one.item), one]));
    for (const item of keep ? shown : []) {
      const spot = spots.current.get(keyOf(item));
      // (after the ones leaving already)
      leaving.delete(keyOf(item));
      if (spot) leaving.set(keyOf(item), { ...spot, item });
    }
    for (const item of items) leaving.delete(keyOf(item));
    if (leaving.size > 0 || gone.length > 0) setGone([...leaving.values()]);
  }

  // Where each one is, once laid out: where it stays as it leaves
  useIsomorphicLayoutEffect(() => {
    const drawn = [...(track.current?.children ?? [])].filter((child) => !child.hasAttribute("data-action-leaving")) as HTMLElement[];
    spots.current = new Map(drawn.slice(0, items.length).map(({ offsetLeft: left, offsetTop: top }, index) => [keyOf(items[index]), { item: items[index], left, top }]));
  });

  // Gone once the pill has shrunk over them: they fade as it ends
  const goneKeys = gone.map(({ item }) => keyOf(item)).join("\n");
  useEffect(() => {
    const row = track.current;
    if (!row || gone.length === 0) return;
    const { change } = readTimings(pillOf(row) ?? row);
    if (change <= 0 || !canAnimate(row)) {
      setGone([]);
      return;
    }
    const fades = [...row.querySelectorAll(":scope > [data-action-leaving]")].map((element) =>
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

interface ActionListProps {
  items: Items;
  host: SatelliteHost;
  /** Cut short to that length, in px, turning to show the others */
  wheel?: number;
  /** In the pill itself */
  inside?: boolean;
  /** In the pill, folding away: what measures the pill leaves them out (PillNavbar/room.ts) */
  leaving?: boolean;
}

export function ActionList({ items, host, wheel, inside, leaving }: ActionListProps) {
  const track = useRef<HTMLDivElement | null>(null);
  const whole = wheel === undefined;
  useActionsWheel(track);
  const gone = useGoneActions(items, track, whole);
  useInsideResize(items, track, !!inside && whole && !leaving);
  const draw = (item: PillActionItem, rest?: object) => {
    const { icon, label, expanded, onClick, href } = item;
    const props = { icon, label, expanded, onClick, ...rest };
    return href !== undefined ? (
      <PillAction key={keyOf(item)} {...props} href={href} linkComponent={host.linkComponent} />
    ) : (
      <PillAction key={keyOf(item)} {...props} />
    );
  };
  return (
    <PillActions
      ref={track}
      data-inside={inside ? "" : undefined}
      data-leaving={leaving ? "" : undefined}
      data-wheel={whole ? undefined : ""}
      style={
        {
          ...(whole ? {} : { "--_mp-wheel-length": `${wheel}px` }),
          // In the pill: the ones leaving are placed in the row, which clips them as it shrinks
          ...(inside ? { position: "relative" } : {}),
        } as CSSProperties
      }
    >
      {items.map((item) => draw(item))}
      {/* Gone from the list: where it was, out of the row (the pill's size is the new list's), out of reach */}
      {gone.map(({ item, left, top }) =>
        draw(item, {
          "data-action-leaving": "",
          "aria-hidden": true,
          tabIndex: -1,
          style: { position: "absolute", left, top, margin: 0, pointerEvents: "none" },
        }),
      )}
    </PillActions>
  );
}
