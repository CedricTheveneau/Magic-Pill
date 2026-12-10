"use client"
// An electron's orbitals (beta): its quick actions, small round pills that
// bulge out of it with the goo, on an arc away from the screen's edge.
//
// A long press opens them (hovering with a mouse too, by default; or a tap,
// with a first orbital going back). Keep pressing, slide to one and release
// to run it: it's picked by its angle from the electron's centre. Released on
// none, they stay open until a tap away. The keyboard opens them with the
// arrow pointing away from the edge (or Shift+F10, or the context-menu key),
// and moves around them with the arrows: an ARIA menu.
//
// When they don't all fit clear of everything, they're a wheel: the arc shows
// what fits, the next one peeking out at each end, and turns with the mouse
// wheel, a drag along it, or the arrow keys. A wheel stays open until a tap
// away or Escape.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";

import { playOrbit, SPLIT } from "../Pill/goo";
import Pill from "../Pill/Pill";
import type { Electron, Orbital } from "../store/store";
import { everyFrame, taggedAnimations } from "../utils/motion";
import { useIsomorphicLayoutEffect } from "../utils/react";
import { readTimings } from "../utils/timing";
import { announceOpening, useOpening, useTurning, type How, type RingActions } from "./orbitalGestures";
import { createRing, ENDS, type Past } from "./ring";
import { satellitePill } from "./satellitePill";
import type { SatelliteHost } from "./types";

// Under their electron (itself under the host): they come out from behind it and go back in behind it
const MENU_STYLE = { position: "fixed", inset: 0, pointerEvents: "none", zIndex: "calc(var(--mp-z-index, 50) - 2)" } as CSSProperties;
// Moved to their spot by script (ring.ts)
const SPOT_STYLE = { position: "fixed", left: 0, top: 0 } as CSSProperties;
const ORBITAL_STYLE = { ...SPOT_STYLE, margin: 0, pointerEvents: "auto" } as CSSProperties;
const TRACK_STYLE = { ...SPOT_STYLE, borderRadius: "50%" } as CSSProperties;
// A wheel's "more" past each end (orbitalsMore): faded in once the orbitals are out
const MARK_STYLE = { ...SPOT_STYLE, margin: 0, opacity: 0, pointerEvents: "none" } as CSSProperties;
const DOTS_STYLE = { ...MARK_STYLE, display: "flex", gap: 4, transition: "opacity 150ms ease-out" } as CSSProperties;
const DOT_STYLE = { display: "block", inlineSize: 6, blockSize: 6, borderRadius: "50%", background: "currentColor" } as CSSProperties;
const MOST_DOTS = 3;

const BACK_ICON = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M10 6.5 4.5 12l5.5 5.5M5 12h14.5" />
  </svg>
);

/** Its orbitals, after one that goes back if a tap opens them (the tap doesn't go back then). */
function orbitalsOf({ input, origin }: Electron, opensOnTap: boolean): readonly Orbital[] {
  const { orbitals = [], backLabel = "Back", onClick } = input;
  if (!opensOnTap || orbitals.length === 0) return orbitals;
  return [{ id: "back", icon: BACK_ICON, label: backLabel, href: onClick ? undefined : origin, onClick }, ...orbitals];
}

interface OrbitalsProps {
  electron: Electron;
  /** The electron's pill */
  getElement: () => HTMLElement | undefined;
  host: SatelliteHost;
  /** The electron is out (not tucked in, not leaving) */
  out: boolean;
}

export function Orbitals({ electron, getElement, host, out }: OrbitalsProps) {
  const { orbitalsMore } = host;
  const items = orbitalsOf(electron, host.orbitalsOpenOn === "tap");
  const count = items.length;
  /** What opened them, and how many there were then: one added since shows the next time */
  const [opened, setOpened] = useState<{ how: How; count: number } | null>(null);
  const [hot, setHot] = useState(-1);
  const [past, setPast] = useState<Past>({ low: 0, high: 0 });
  const [ring] = useState(() => createRing(setPast));
  ring.draw({ host, electron: getElement, count, hot });

  const getLink = () => getElement()?.querySelector<HTMLElement>('[data-mp="electron"]');
  const focusOn = (index: number) => ring.pills.get(index)?.querySelector<HTMLElement>('[data-mp="orbital"]')?.focus();
  /** The motion of the moment, so that the next one stops it first */
  const stopMotion = useRef(() => {});
  const closingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Just opened: the next render plays their way out of the electron, and gives the keyboard the first one */
  const comingOut = useRef<How | null>(null);

  const open = (how: How) => {
    if (count === 0 || !out) return;
    announceOpening(electron.id);
    clearTimeout(closingTimer.current);
    stopMotion.current();
    if (!ring.plan()) return;
    ring.closing = false;
    comingOut.current = how;
    setHot(-1);
    setOpened({ how, count });
  };

  const close = (quick = false) => {
    // Once: closing again (the pointer moving away, a tap away, their electron going) would start
    // them over from their spots each time
    if (!opened || ring.closing) return;
    clearTimeout(closingTimer.current);
    setHot(-1);
    ring.closing = true;
    for (const pill of ring.pills.values()) pill.style.pointerEvents = "none";
    const element = getElement();
    const { fade, exit } = readTimings(ring.pills.get(0) ?? null);
    // Snappier than they came out; at once when their electron goes (the stop of a timer)
    const duration = quick ? fade + 100 : exit * 0.8;
    const steps = ring.sequence(quick ? 0 : ring.settings().stagger * 0.6, true);
    stopMotion.current();
    if (element) stopMotion.current = playOrbit(element, steps, "close", { duration });
    closingTimer.current = setTimeout(
      () => {
        setOpened(null);
        ring.closing = false;
      },
      Math.max(0, ...steps.map(({ delay }) => delay)) + duration + 30,
    );
  };

  const api = useRef<RingActions>(null!);
  api.current = { isOpen: !!opened, hot, setHot, open, close };
  useOpening({ ring, api, getLink }, host, count > 0, electron.id);
  useTurning({ ring, api, getLink }, opened, electron.id);

  // Tucked in, leaving, or the person went to another page: they close
  useEffect(() => {
    if (!out) api.current.close(true);
  }, [out]);
  useEffect(() => api.current.close(true), [host.pathname]);
  useEffect(
    () => () => {
      clearTimeout(closingTimer.current);
      ring.stop();
    },
    [],
  );

  // Into their spots; just opened, out of the electron's centre, one after the other
  useIsomorphicLayoutEffect(() => {
    const element = getElement();
    if (!opened || !element) return;
    ring.place();
    const how = comingOut.current;
    if (!how || ring.pills.size < count) return;
    comingOut.current = null;
    const duration = readTimings(ring.pills.get(0) ?? null).enter * 0.8;
    stopMotion.current = playOrbit(element, ring.sequence(ring.settings().stagger), "open", { duration });
    if (how === "key") focusOn(0);
  });
  // While they're out, they follow their electron
  useEffect(() => {
    if (!opened) return ring.reset();
    return everyFrame(() => {
      ring.follow();
      return true;
    });
  }, [opened]);

  if (!opened || count === 0) return null;

  const run = (item: Orbital) => (event: { preventDefault(): void }) => {
    item.onClick?.(event);
    if (!host.orbitalsStayOpen) close();
  };
  const onKeyDown = (index: number) => (event: KeyboardEvent) => {
    const { key } = event;
    if (key === "Tab") return close();
    if (key === "Escape") {
      event.preventDefault();
      close();
      getLink()?.focus();
      return;
    }
    const next = {
      ArrowRight: (index + 1) % count,
      ArrowDown: (index + 1) % count,
      ArrowLeft: (index - 1 + count) % count,
      ArrowUp: (index - 1 + count) % count,
      Home: 0,
      End: count - 1,
    }[key];
    if (next === undefined) return;
    event.preventDefault();
    ring.bringIntoView(next);
    setHot(next);
    focusOn(next);
  };
  const Link = host.linkComponent ?? "a";
  const variant = electron.input.variant ?? host.variant;
  const isWheel = ring.isWheel();

  return (
    <div role="menu" aria-label={electron.input.label} data-mp="orbitals" data-orbitals={electron.id} data-wheel={isWheel ? "" : undefined} style={MENU_STYLE}>
      {isWheel && (
        // A disc around the electron, under the orbitals, where a finger turns the wheel
        <div
          ref={(element) => {
            ring.track = element;
          }}
          data-mp="orbital-track"
          aria-hidden="true"
          style={TRACK_STYLE}
        />
      )}
      {items.map((item, index) => {
        const common = {
          role: "menuitem",
          tabIndex: -1,
          "data-mp": "orbital",
          "aria-label": item.label,
          onClick: run(item),
          onKeyDown: onKeyDown(index),
          onFocus: () => setHot(index),
        };
        return (
          <Pill
            {...satellitePill(host, ORBITAL_STYLE)}
            key={item.id ?? index}
            ref={(element: HTMLElement | null) => {
              if (element) ring.pills.set(index, element);
              else ring.pills.delete(index);
            }}
            variant={variant}
            presence={index < opened.count ? "compact" : "hidden"}
            data-satellite="orbital"
            data-index={index}
            data-hot={hot === index ? "" : undefined}
            onPointerEnter={(event) => {
              // Still on its way out of the electron (it starts under the pointer): not yet
              const moving = taggedAnimations(event.currentTarget, SPLIT).some((animation) => animation.playState === "running");
              if (!ring.closing && !moving) setHot(index);
            }}
            onPointerLeave={() => setHot(-1)}
          >
            {item.href !== undefined ? (
              <Link href={item.href} {...common}>
                {item.icon}
              </Link>
            ) : (
              <button type="button" {...common}>
                {item.icon}
              </button>
            )}
          </Pill>
        );
      })}
      {orbitalsMore !== "peek" &&
        ENDS.map((end) => {
          const ref = (element: HTMLElement | null) => {
            ring.marks[end] = element;
          };
          return orbitalsMore === "dots" ? (
            <span key={end} ref={ref} aria-hidden="true" data-mp="orbital-dots" data-end={end} style={DOTS_STYLE}>
              {Array.from({ length: Math.min(MOST_DOTS, past[end]) }, (_, index) => (
                <i key={index} style={DOT_STYLE} />
              ))}
            </span>
          ) : (
            <Pill {...satellitePill(host, MARK_STYLE)} key={end} ref={ref} variant={variant} presence="compact" data-satellite="orbital-more" data-end={end}>
              {/* The arrow keys turn the wheel for the keyboard: a pointer's shortcut */}
              <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => ring.turnPage(end)}>
                +{past[end]}
              </button>
            </Pill>
          );
        })}
      {host.orbitalLabels && items[hot] && (
        <Pill
          {...satellitePill(host, SPOT_STYLE)}
          ref={(element: HTMLElement | null) => {
            ring.label = element;
          }}
          variant={variant}
          presence="compact"
          aria-hidden="true"
          data-satellite="orbital-label"
        >
          {items[hot].label}
        </Pill>
      )}
    </div>
  );
}
