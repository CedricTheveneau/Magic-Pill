"use client"
// The satellites' layer (beta): the host's electrons, each a small round pill
// that splits out of the host with the goo, tucks back in on its own page and
// while a notification has the pill, and goes back (or pops away) when its
// activity ends, and the page's actions in a pill of their own. Who is out is
// decided here; where they go and how they get there, in arranger.ts.
import { useEffect, useReducer, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";

import { MORPH } from "../Pill/morph";
import Pill from "../Pill/Pill";
import type { PillPresence } from "../Pill/types";
import { findActiveIndex } from "../PillNavbar/matchPath";
import { NO_ELECTRONS, type Electron } from "../store/store";
import { taggedAnimations } from "../utils/motion";
import { useIsomorphicLayoutEffect } from "../utils/react";
import { readTimings } from "../utils/timing";
import { VISUALLY_HIDDEN } from "../utils/visuallyHidden";
import { ActionList } from "./ActionList";
import { createArranger, type Arranger } from "./arranger";
import { ElectronBody } from "./ElectronBody";
import { useFrameAfter, useHandoff } from "./handoff";
import { Orbitals } from "./Orbitals";
import { useHostActions } from "./pageActions";
import { shownPlacement, type Entry } from "./pass";
import type { SatelliteHost } from "./types";

// Fixed on the screen, placed by script; the stylesheet's inline placement gives it no z-index.
// One level under the host: an electron (or the page's actions) comes out from behind it and goes
// back in behind it, its face never drawn over the pill (their orbitals are one level lower still)
const SATELLITE_STYLE = { position: "fixed", zIndex: "calc(var(--mp-z-index, 50) - 1)", margin: 0 } as CSSProperties;

/**
 * How long the screen (or the host) stays the same size before the satellites decide again: a drag
 * of the window's edge sends one event per frame
 */
const SETTLED = 120;
/** A trip that never closes the pill (reduced motion, moveThroughCircle={false}) is over after this */
const LONGEST_TRIP = 1500;

/** Every electron seen, in the order it was started; the ones that ended stay while they leave. */
function useElectrons({ store }: SatelliteHost) {
  const electrons = useSyncExternalStore(store.subscribe, store.getElectrons, () => NO_ELECTRONS);
  const seen = useRef(new Map<string, { electron: Electron; leaving?: boolean }>());
  for (const electron of electrons) seen.current.set(electron.id, { electron });
  for (const [id, entry] of seen.current) {
    if (!entry.leaving && !electrons.some((electron) => electron.id === id)) seen.current.set(id, { ...entry, leaving: true });
  }
  return { electrons, seen: seen.current };
}

/** Whether the host travels to another placement (or turns) through the circle: its satellites are in meanwhile. */
function useTrip(host: SatelliteHost, arranger: Arranger): boolean {
  const [travelling, setTravelling] = useState(false);
  const spot = `${host.placement} ${host.vertical}`;
  const lastSpot = useRef(spot);
  useIsomorphicLayoutEffect(() => {
    if (lastSpot.current === spot) return;
    lastSpot.current = spot;
    arranger.startTrip();
    setTravelling(true);
  }, [spot]);
  useEffect(() => {
    const root = host.rootRef.current;
    if (!travelling || !root) return;
    let closed = false;
    const watch = new MutationObserver(() => {
      const { presence } = root.dataset;
      if (presence === "rest" || presence === "hidden") closed = true;
      else if (closed) setTravelling(false);
    });
    watch.observe(root, { attributes: true, attributeFilter: ["data-presence"] });
    const fallback = setTimeout(() => setTravelling(false), LONGEST_TRIP);
    return () => {
      watch.disconnect();
      clearTimeout(fallback);
    };
  }, [travelling, host.rootRef]);
  return travelling;
}

/** Where the host is on the screen: its new placement counts once the circle has set off. */
function useShownPlacement(host: SatelliteHost) {
  const [placement, setPlacement] = useState(host.placement);
  useIsomorphicLayoutEffect(() => {
    const root = host.rootRef.current;
    if (!root) return;
    const read = () => setPlacement(shownPlacement(root, host));
    read();
    const watch = new MutationObserver(read);
    watch.observe(root, { attributes: true, attributeFilter: ["data-placement"] });
    return () => watch.disconnect();
  }, [host.rootRef, host.placement]);
  return placement;
}

/**
 * Whether they're kept in: while `wanted`, then until the host has grown back to its base layer. Held
 * in from the very render it ends on (a frame out would start a split and a join).
 */
function useTucked(host: SatelliteHost, wanted: boolean, onRelease: () => void): boolean {
  const was = useRef(wanted);
  const holding = useRef(false);
  if (was.current && !wanted) holding.current = true;
  was.current = wanted;
  useIsomorphicLayoutEffect(() => {
    const root = host.rootRef.current;
    if (wanted || !holding.current) return;
    const release = () => {
      holding.current = false;
      onRelease();
    };
    const morphs = root ? taggedAnimations(root, MORPH) : [];
    if (morphs.length === 0) return release();
    let cancelled = false;
    void Promise.allSettled(morphs.map((animation) => animation.finished)).then(() => {
      if (!cancelled) release();
    });
    return () => {
      cancelled = true;
    };
  }, [wanted]);
  return wanted || holding.current;
}

/** Milestones, said once. */
function useAnnouncement(electrons: readonly Electron[]): string {
  const [announcement, setAnnouncement] = useState("");
  const announced = useRef(new Map<string, string | undefined>());
  useEffect(() => {
    for (const { id, input } of electrons) {
      if (input.announce && announced.current.get(id) !== input.announce) setAnnouncement(input.announce);
      announced.current.set(id, input.announce);
    }
  }, [electrons]);
  return announcement;
}

export function SatellitesLayer({ host }: { host: SatelliteHost }) {
  const [, refresh] = useReducer((count: number) => count + 1, 0);
  // An open panel with no room for them beside it at its full width: they go into the pill (at its
  // edge, as on their own page), and the panel takes the room they free. Until it closes
  const [inPanel, setInPanel] = useState(false);
  if (inPanel && !host.panel) setInPanel(false);
  const panelTucked = inPanel && !!host.panel;
  const [across, setAcross] = useState(false);
  // With a wheel, short of room: how long the actions' row is, showing what fits
  const [wheelLength, setWheelLength] = useState<number | undefined>(undefined);
  const [arranger] = useState(() => createArranger({ refresh, setInPanel, setAcross, setWheelLength }));

  const { electrons, seen } = useElectrons(host);
  const travelling = useTrip(host, arranger);
  const placement = useShownPlacement(host);
  const tucked = useTucked(host, (host.notifying && !host.keepElectronsOut) || travelling, () => {
    arranger.endTrip();
    refresh();
  });

  const presenceOf = ({ electron, leaving }: { electron: Electron; leaving?: boolean }): PillPresence => {
    const { origin, input } = electron;
    const onOrigin = input.hideOnOrigin !== false && origin !== undefined && findActiveIndex(host.pathname, [{ href: origin }]) === 0;
    return leaving || onOrigin ? "hidden" : "compact";
  };
  const entries = [...seen.values()].map((entry): Entry => {
    const presenceOut = presenceOf(entry);
    return { ...entry, presenceOut, presence: panelTucked || tucked ? "hidden" : presenceOut };
  });

  // The page's actions, in a pill of their own: out while there are some, the last ones kept while they go back
  const actions = useHostActions(host);
  const lastActions = useRef<typeof actions>(null);
  if (actions) lastActions.current = actions;
  const detached = host.actionsStyle === "detached";
  // Out of the pill (actionsStyle "detached" now): their own pill waits for the ones in it to have
  // folded away (handoff.ts), and a frame first, to hear whether there are any
  const handoff = useHandoff(host.store);
  const waits = useFrameAfter(host.actionsStyle, (before) => detached && before === "inside" && !!actions) || handoff === "out";
  const hasActions = detached && !!actions;
  const wanted = hasActions && !tucked && !panelTucked;
  const actionsPresence: PillPresence = wanted && !waits ? (arranger.actions.turn ? "rest" : "compact") : "hidden";
  // Going into the pill (actionsStyle "inside" now): their own pill, if it's out, stays until it's in
  const wasDetached = useRef(detached);
  if (wasDetached.current && !detached && actions) arranger.actions.goingIn = arranger.actions.presence === "compact";
  if (detached) arranger.actions.goingIn = false;
  wasDetached.current = detached;
  // (not while the ones in the pill fold away: mounted as they come out, they're measured at their size)
  const shownActions = (detached && !waits) || arranger.actions.goingIn ? (actions ?? lastActions.current) : null;

  const elements = useRef(new Map<string, HTMLElement>());
  const atom = useRef<HTMLElement | null>(null);
  arranger.show({
    host,
    entries,
    elements: elements.current,
    atom,
    tucked,
    hasActions,
    actionsPresence,
    comingOut: wanted && waits,
    across,
    wheelLength,
  });
  useIsomorphicLayoutEffect(() => arranger.arrange(true));

  // They follow the host's edge at every frame as it resizes, and the screen's
  useEffect(() => {
    const root = host.rootRef.current;
    if (!root) return;
    // Once it has settled, everything is decided again (turning, a row, a wheel), as after a render
    let settle: ReturnType<typeof setTimeout> | undefined;
    const follow = () => {
      arranger.arrange(false);
      clearTimeout(settle);
      settle = setTimeout(() => arranger.arrange(true), SETTLED);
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

  useEffect(() => {
    const root = host.rootRef.current;
    return () => {
      if (root) arranger.clear(root);
    };
  }, [host.rootRef]);

  // The ones that ended leave the page once they've gone
  const leavingIds = entries.filter((entry) => entry.leaving).map((entry) => entry.electron.id);
  useEffect(() => {
    const timers = leavingIds.map((id) => {
      const { fade, change, exit } = readTimings(elements.current.get(id) ?? null);
      return setTimeout(() => {
        seen.delete(id);
        arranger.forget(id);
        refresh();
      }, fade + change + exit + 100);
    });
    return () => timers.forEach(clearTimeout);
  }, [leavingIds.join(" ")]);

  const announcement = useAnnouncement(electrons);
  const pill = {
    placement: "inline",
    ladder: false,
    moveThroughCircle: false,
    theme: host.theme,
    style: { ...host.tokens, ...SATELLITE_STYLE },
  } as const;

  return (
    <>
      {entries.map(({ electron, presence, leaving }) => (
        <Pill
          {...pill}
          key={electron.id}
          ref={(element: HTMLElement | null) => {
            if (element) elements.current.set(electron.id, element);
            else elements.current.delete(electron.id);
          }}
          variant={electron.input.variant ?? host.variant}
          presence={presence}
          data-satellite="electron"
          data-ending={leaving && (electron.input.ending ?? host.electronEnding) === "pop" ? "pop" : undefined}
        >
          <ElectronBody electron={electron} host={host} />
        </Pill>
      ))}
      {shownActions && (
        // No scene: another list of actions resizes their pill where it is
        <Pill
          {...pill}
          ref={atom}
          variant={host.variant}
          orientation={host.vertical !== across ? "vertical" : "horizontal"}
          presence={actionsPresence}
          role="group"
          aria-label={host.actionsLabel}
          data-satellite="actions"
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
