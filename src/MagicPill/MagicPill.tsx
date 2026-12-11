"use client"
import {
  Fragment,
  forwardRef,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type FocusEvent,
  type MouseEvent,
  type ReactNode,
  type SetStateAction,
} from "react";

import Pill from "../Pill/Pill";
import { PillIcon } from "../Pill/parts";
import type { LinkComponent, PillPresence, PillProps } from "../Pill/types";
import {
  NotificationContent,
  type NotificationLayout,
  type PillNotificationClassNames,
} from "../PillNotification/PillNotification";
import { getStore, type QueuedNotification } from "../store/store";
import { trackInputModality } from "../utils/inputModality";
import { usePillQueue } from "../store/usePillQueue";
import { devWarn, mergeRefs } from "../utils/react";
import { VISUALLY_HIDDEN } from "../utils/visuallyHidden";
import { BASE, IDLE, NONE, isOpen, type Displayed, type Scene, type SwapMode } from "./choreography";
import { useChoreography } from "./useChoreography";
import { useFlag } from "./useFlag";
import { usePanelGate } from "./usePanelGate";
import { useDocumentHidden, usePause } from "./usePause";
import { takeSatelliteOptions } from "../satellites/options";
import type { PillSatellites, SatelliteHost, SatelliteOptions } from "../satellites/types";

export interface MagicPillProps
  extends Omit<PillProps, "presence" | "defaultPresence" | "onPresenceChange" | "children" | "scene" | "sceneChange">,
    SatelliteOptions {
  /** Default "main". Two hosts with the same name warn in development. */
  name?: string;
  /**
   * The base layer (e.g. a <PillNavbar>), shown whenever no notification is.
   * Notifications take the pill over, then it returns to this content.
   */
  children?: ReactNode;
  /**
   * A name for what the base layer shows. When it changes, the pill goes from
   * the old content to the new one as it does to a notification (see `swap`),
   * instead of jumping.
   */
  scene?: string | number;
  /** Default display time for notifications, in ms. Default 5000. */
  duration?: number;
  /** With no base layer and nothing queued: hide (default) or rest as a circle. */
  idle?: "hidden" | "rest";
  /** The icon shown when `idle="rest"`. */
  idleIcon?: ReactNode;
  /**
   * Where new content slides into the open pill instead of closing it to a
   * circle and growing back: between queued notifications (default), also
   * between the base layer and notifications ("always"), or nowhere ("never").
   */
  swap?: SwapMode;
  /**
   * How notifications are laid out: in one row (default), with their actions
   * under the message when they need the room (`rows`), or, in a sidebar
   * (`left`/`right`), as a card in its column (`card`) or in a flag out of its
   * edge, while the sidebar stays (`flag`). Elsewhere, a card and a flag show
   * in one row. A notification's own `layout` wins.
   */
  notificationLayout?: NotificationLayout;
  /** Passed to notification actions that have an `href`, and to electrons going back. */
  linkComponent?: LinkComponent;
  classNames?: PillNotificationClassNames;
  /**
   * The current path, as for the navbar: an electron is tucked in while the
   * person is on its page (beta).
   */
  pathname?: string;
  /**
   * The electrons and the other satellites (beta): `satellites` from
   * `magic-pill/satellites`. Without it, `pill().electron()` does nothing.
   */
  satellites?: PillSatellites;
}

const DEFAULT_DURATION = 5000;

// What the pill says, leaving out the copy of the previous notification sliding out
const isCurrent = (element: Element) => !element.closest('[data-mp="outgoing"]');
function readMessage(root: HTMLElement | null): string {
  if (!root) return "";
  const message = [...root.querySelectorAll('[data-mp="message"]')].find(isCurrent);
  const parts = message ? [message] : [...root.children].filter(isCurrent);
  return parts.map((part) => part.textContent).join("").trim();
}

const hasContent = (node: ReactNode) => node !== undefined && node !== null && node !== false;

const notificationIn = ({ scene, presence }: Displayed): QueuedNotification | null =>
  scene.kind === "notification" && isOpen(presence) ? scene.item : null;

/**
 * The batteries-included pill: a <Pill> with a base layer, a queue of
 * notifications fed by pill(name), and a live region that announces them.
 */
const MagicPill = forwardRef<HTMLElement, MagicPillProps>(function MagicPill(
  {
    name = "main",
    children,
    scene,
    duration = DEFAULT_DURATION,
    idle = "hidden",
    idleIcon,
    swap = "queue",
    notificationLayout = "pill",
    linkComponent,
    classNames,
    pathname,
    satellites,
    placement = "bottom",
    orientation,
    moveThroughCircle,
    variant,
    onPointerEnter,
    onPointerLeave,
    onFocus,
    onBlur,
    ...others
  },
  forwardedRef,
) {
  const { options, rest } = takeSatelliteOptions(others);
  const store = getStore(name);
  const { current } = usePillQueue(name);
  const rootRef = useRef<HTMLElement | null>(null);
  const ref = useMemo(() => mergeRefs(rootRef, forwardedRef), [forwardedRef]);
  // A sidebar's flag: a notification in a pill of its own, beside it
  const flagRef = useRef<HTMLElement | null>(null);

  useEffect(() => store.registerHost(), [store]);
  useEffect(() => {
    if (satellites) return;
    const check = () => {
      if (store.getElectrons().length > 0) {
        devWarn(`pill("${name}").electron() needs the satellites: <MagicPill satellites={satellites}>, from "magic-pill/satellites".`);
        unsubscribe();
      }
    };
    const unsubscribe = store.subscribe(check);
    check();
    return unsubscribe;
  }, [store, satellites, name]);
  useEffect(trackInputModality, []);

  // What the pill should show now. Stable objects, so a re-render isn't a change.
  const hasBase = hasContent(children);
  // The base layer as last given: when the app removes it, the pill still
  // shows it while it closes, instead of collapsing around nothing
  const lastBase = useRef<ReactNode>(children);
  if (hasBase) lastBase.current = children;
  const base = useMemo<Scene>(() => (scene === undefined ? BASE : { kind: "base", key: scene }), [scene]);
  // Its scenes as last given: the one that leaves stays while the pill closes on it
  const lastScenes = useRef(new Map<string | number | undefined, { children: ReactNode; variant: PillProps["variant"] }>());
  lastScenes.current.set(scene, { children: lastBase.current, variant });
  // Someone filling in a form of the base layer: notifications wait until its
  // panel closes, rather than taking what was typed away
  const [isFillingIn, setIsFillingIn] = useState(false);
  const isWaiting = isFillingIn && hasBase;

  // A sidebar's notifications are pills like the others: it turns horizontal
  // for them, inside the circle, where nothing shows
  const onSide = placement === "left" || placement === "right";
  const isVertical = orientation === "vertical" || (orientation === undefined && onSide);
  // A notification's layout: its own, or the host's. A card is a sidebar's,
  // and a flag needs a sidebar on a side of the screen, with its base layer
  const layoutOf = (item: QueuedNotification): NotificationLayout => {
    const layout = item.input.layout ?? notificationLayout;
    if (layout === "card" && !isVertical) return "pill";
    if (layout === "flag" && !(isVertical && onSide && hasBase)) return "pill";
    return layout;
  };
  const sceneLayout = (shown: Scene) => (shown.kind === "notification" ? layoutOf(shown.item) : undefined);
  const isFlag = current !== null && current !== undefined && layoutOf(current) === "flag";

  const target = useMemo<Scene>(
    () =>
      current && !isWaiting && !isFlag
        ? { kind: "notification", item: current }
        : hasBase
          ? base
          : idle === "rest"
            ? IDLE
            : NONE,
    [current, isWaiting, isFlag, hasBase, base, idle],
  );
  // A flag's notification: the sidebar keeps its base layer meanwhile
  const flagTarget = useMemo<Scene>(
    () => (current && !isWaiting && isFlag ? { kind: "notification", item: current } : NONE),
    [current, isWaiting, isFlag],
  );

  // A sidebar turns horizontal for its notifications, but for a card, in its column
  const orientationOf = (shown: Scene) =>
    isVertical && shown.kind === "notification" && sceneLayout(shown) !== "card" ? "horizontal" : orientation;
  // The sidebar's width, which a card keeps (at least), measured as it leaves
  const sidebarWidth = useRef<number | undefined>(undefined);
  // The pill turns as the content slides: no trip through the circle then
  const [isSliding, setIsSliding] = useState(false);

  const { displayed, setDisplayed, displayedRef } = useChoreography(rootRef, target, {
    // A sidebar slides to and from a notification in rows or a card (the same
    // pill, laid out again), not to a plain one: that turns through the circle
    swapMode: (from, to): SwapMode => {
      if (!isVertical || swap !== "always") return swap;
      const layout = sceneLayout(to.kind === "notification" ? to : from);
      return layout === "rows" || layout === "card" ? "always" : "queue";
    },
    // A slide where the pill turns: the copy sliding out keeps its layout
    turns: (from, to) => (orientationOf(from) ?? "") !== (orientationOf(to) ?? ""),
    beforeApply: (from) => {
      if (from.scene.kind === "base" && isOpen(from.presence) && rootRef.current) {
        sidebarWidth.current = rootRef.current.getBoundingClientRect().width;
      }
    },
    onSlide: setIsSliding,
  });

  const flag = useFlag(rootRef, flagRef, flagTarget, swap);
  const { displayed: flagDisplayed } = flag;

  useEffect(() => {
    const hasForm = () => !!rootRef.current?.querySelector('[data-mp="panel"][data-open] form');
    setIsFillingIn(displayed.scene.kind === "base" && displayed.presence === "panel" && hasForm());
  }, [displayed]);

  // Pauses: pointer, keyboard focus, an open panel, a hidden tab
  const mainPause = usePause(rootRef, displayed.presence);
  const flagPause = usePause(flagRef, flagDisplayed.presence);
  const documentHidden = useDocumentHidden();
  const inFlag = notificationIn(flagDisplayed);
  const shown = notificationIn(displayed) ?? inFlag;
  const paused =
    documentHidden ||
    (shown !== null && shown === inFlag
      ? flagPause.active || flagDisplayed.presence === "panel"
      : mainPause.active || displayed.presence === "panel");

  // The countdown starts once the notification is fully shown, and again from
  // the full duration after each pause, or when its content is updated
  useEffect(() => {
    if (!shown || paused) return;
    const ms = shown.input.duration ?? duration;
    if (!Number.isFinite(ms)) return;
    const timer = setTimeout(() => store.dismiss(shown.id, "timeout"), ms);
    return () => clearTimeout(timer);
  }, [shown, paused, duration, store]);

  // Announcements go through a separate live region, so the pill itself can
  // leave the accessibility tree when hidden
  const [announcement, setAnnouncement] = useState<{ key: QueuedNotification; text: string } | null>(null);
  useEffect(() => {
    if (!shown) return;
    const { announce } = shown.input;
    if (announce === false) return;
    const text = typeof announce === "string" ? announce : readMessage(shown === inFlag ? flagRef.current : rootRef.current);
    if (text) setAnnouncement((previous) => (previous?.key === shown ? previous : { key: shown, text }));
  }, [shown, inFlag]);

  const presenceHandler =
    (stateRef: { current: Displayed }, setState: Dispatch<SetStateAction<Displayed>>) => (next: PillPresence) => {
      const { scene: shownScene, presence } = stateRef.current;
      if (next === "hidden") {
        // Escape on an overlay, for instance: that's a dismissal
        if (shownScene.kind === "notification") store.dismiss(shownScene.item.id, "dismissed");
        return;
      }
      if (isOpen(next) && isOpen(presence)) {
        setState({ scene: shownScene, presence: next });
      }
    };

  const { presence: pillPresence, holdPanel } = usePanelGate(displayed.presence, !!satellites);

  // What the satellites see of the host (magic-pill/satellites)
  // (its satellites take the tokens set in its style)
  const satelliteTokens = hostTokens(rest.style);
  const satelliteHost: SatelliteHost | undefined = satellites
    ? {
        name,
        store,
        rootRef,
        placement,
        vertical: isVertical,
        pathname,
        // A notification has the pill, or it's still closing on one or reopening:
        // the electrons come out again once it's open with its base layer
        notifying:
          target.kind === "notification" ||
          displayed.scene.kind === "notification" ||
          (hasBase && !isOpen(displayed.presence)),
        panel: displayed.presence === "panel",
        holdPanel,
        linkComponent,
        variant,
        theme: rest.theme,
        tokens: satelliteTokens,
        ...options,
      }
    : undefined;
  // Always there: in the pill (actionsStyle "inside"), or folding away from it as they switch out (satellites/InsideActions.tsx)
  // One in each of its places, before the content and after it: switching sides, the one there folds
  // away first and the other opens then.
  const inside = (side: "start" | "end") => (satellites && satelliteHost ? <satellites.Inside host={satelliteHost} side={side} /> : null);

  const renderScene = (shownScene: Scene): ReactNode => {
    switch (shownScene.kind) {
      case "base":
        // A scene of its own: its fields' state doesn't go over to the next one
        // The page's actions inside the pill: before its content or after it, past a divider
        return (
          <Fragment key={shownScene.key}>
            {inside("start")}
            {lastScenes.current.get(shownScene.key)?.children ?? lastBase.current}
            {inside("end")}
          </Fragment>
        );
      case "idle":
        return <PillIcon>{idleIcon}</PillIcon>;
      case "notification": {
        const { id, input } = shownScene.item;
        if (input.render) {
          return input.render({ id, dismiss: () => store.dismiss(id, "dismissed") });
        }
        return (
          <NotificationContent
            key={id}
            icon={input.icon}
            message={input.message}
            action={input.action}
            panel={input.panel}
            layout={layoutOf(shownScene.item)}
            linkComponent={linkComponent}
            classNames={classNames}
            onAction={(event: MouseEvent<HTMLElement>) => {
              if (!event.defaultPrevented) store.dismiss(id, "action");
            }}
          />
        );
      }
      default:
        return null;
    }
  };

  // Only the base layer's current scene, and the one still shown, are kept
  const displayedKey = displayed.scene.kind === "base" ? displayed.scene.key : scene;
  for (const key of lastScenes.current.keys()) {
    if (key !== scene && key !== displayedKey) lastScenes.current.delete(key);
  }
  const sceneVariant =
    displayed.scene.kind === "notification"
      ? (displayed.scene.item.input.variant ?? variant)
      : (lastScenes.current.get(displayedKey) ?? { variant }).variant;
  const mainLayout = sceneLayout(displayed.scene);

  return (
    <>
      <Pill
        {...rest}
        ref={ref}
        placement={placement}
        orientation={orientationOf(displayed.scene)}
        moveThroughCircle={moveThroughCircle !== false && !isSliding}
        data-layout={mainLayout}
        style={
          mainLayout === "card" && sidebarWidth.current
            ? ({ ...rest.style, "--_mp-sidebar-width": `${sidebarWidth.current}px` } as CSSProperties)
            : rest.style
        }
        variant={sceneVariant}
        presence={pillPresence}
        onPresenceChange={presenceHandler(displayedRef, setDisplayed)}
        onPointerEnter={(event) => {
          onPointerEnter?.(event);
          mainPause.handlers.onPointerEnter(event);
        }}
        onPointerLeave={(event) => {
          onPointerLeave?.(event);
          mainPause.handlers.onPointerLeave();
        }}
        onFocus={(event) => {
          onFocus?.(event);
          mainPause.handlers.onFocus();
        }}
        onBlur={(event: FocusEvent<HTMLDivElement>) => {
          onBlur?.(event);
          mainPause.handlers.onBlur(event);
        }}
      >
        {renderScene(displayed.scene)}
      </Pill>
      {/* Beside the pill, not in it: what comes out of it gets the tokens its class and style set on it
          (--mp-*), as its content does. No box of its own, so the rest of the class (its place, its
          size, its margins) has nothing to apply to; and one more inside, so that what the class says
          of the pill's children (.my-pill > *) has nothing to apply to either */}
      <div className={rest.className} style={{ ...satelliteTokens, display: "contents" }}>
        <div style={CONTENTS}>
          {/* On the page (hidden and inert) for as long as a flag can come out:
              like the host's own pill, it pops out of its closed state */}
          {((isVertical && onSide && hasBase) || flagDisplayed.presence !== "hidden") && (
            <Pill
              ref={flagRef}
              placement={placement}
              orientation="horizontal"
              ladder={false}
              moveThroughCircle={false}
              theme={rest.theme}
              variant={flagDisplayed.scene.kind === "notification" ? (flagDisplayed.scene.item.input.variant ?? variant) : variant}
              presence={flagDisplayed.presence}
              onPresenceChange={(next) => {
                // Where it is before it opens its panel (or closes it), to travel from there
                if (isOpen(next)) flag.leaveFromHere();
                presenceHandler(flag.displayedRef, flag.setDisplayed)(next);
              }}
              data-layout="flag"
              style={flag.style as CSSProperties}
              {...flagPause.handlers}
            >
              {renderScene(flagDisplayed.scene)}
            </Pill>
          )}
          {satellites && satelliteHost && <satellites.Layer host={satelliteHost} />}
        </div>
      </div>
      <div role="status" aria-live="polite" aria-atomic="true" data-mp="announcer" style={VISUALLY_HIDDEN}>
        {announcement && <span key={announcement.key.id + announcement.text}>{announcement.text}</span>}
      </div>
    </>
  );
});

const CONTENTS: CSSProperties = { display: "contents" };

/** The tokens (`--mp-*`) in a style, for the satellites: undefined when there are none. */
function hostTokens(style: CSSProperties | undefined): CSSProperties | undefined {
  if (!style) return undefined;
  const entries = Object.entries(style).filter(([name]) => name.startsWith("--mp-"));
  return entries.length > 0 ? (Object.fromEntries(entries) as CSSProperties) : undefined;
}

export default MagicPill;
