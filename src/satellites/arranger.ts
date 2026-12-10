// Where the satellites are, and how they get from one place to the next. Each
// pass (after a render, and at every frame the host resizes) reads the page,
// plans the group (layout.ts, hostPlan.ts), then moves the host, the page's
// actions and the electrons.
//
// The rule of every change: the pill settles first, then its satellites come
// out of it; going in, the pill and the others wait for them. One that changes
// side or row goes through the pill: in, then out at its new spot.
import type { Box } from "../Pill/droplet";
import { playNecks } from "../Pill/goo";
import { foldedWidth, unfoldedWidth } from "../PillNavbar/room";
import { canAnimate } from "../utils/motion";
import { readViewport } from "../utils/page";
import { prefersReducedMotion, readTimings } from "../utils/timing";
import { alongBox, insideWheelLength, type AlongBox } from "./actionsBox";
import { createActionsMoves, type ActionsTrack } from "./actionsMoves";
import { closingTime } from "./circle";
import { arrangeElectron, goesIn, takeElectronIn, type ElectronTrack } from "./electronMoves";
import { alignedBox, isBottom, isSide, mainRoom, openBox } from "./hostBox";
import { createHostMoves } from "./hostMoves";
import { planAs, planHost, planPanel, type HostPlan } from "./hostPlan";
import type { SatelliteLayoutInput } from "./layout";
import { otherPills, settledHeight, settlesIn, toPixels } from "./measure";
import { MARGIN, changesSpot, elementOf, endingOf, isOut, shownPlacement, spotsFor, type Controls, type Entry, type Pass, type Shown, type Step } from "./pass";

/** A navbar's label opened by the pointer or the keyboard */
const POINTED_LABEL = '[data-mp="navbar"] [data-mp="action"]:is(:hover, :focus-visible, [data-pointed])';
/** The page's actions in the pill (the ones opening, not the ones folding away from its other place) */
const INSIDE_TRACK = '[data-mp="actions"][data-inside]:not([data-leaving])';

const sized = (shown: Shown, entries: readonly Entry[]) =>
  entries.map((entry) => {
    const element = elementOf(shown, entry)!;
    return { id: entry.electron.id, width: element.offsetWidth || 72, height: element.offsetHeight || 72 };
  });

/**
 * How long a panel opens, without the satellites' room (styles.css, its max size), read on a probe
 * inside the host, for its tokens. Not on the host: it may not show its panel yet in this pass, and
 * its morph sets its max size meanwhile.
 */
function panelLength(root: HTMLElement, offset: number): number {
  const probe = document.createElement("div");
  probe.style.cssText = `position:absolute;visibility:hidden;block-size:0;inline-size:min(var(--mp-panel-width, 32rem), 100vw - ${offset * 2}px)`;
  root.append(probe);
  // (its computed length: an open panel hides the pill's other children)
  const length = Number.parseFloat(getComputedStyle(probe).inlineSize) || 0;
  probe.remove();
  return length;
}

/** Two that pass each other (the actions and an electron swapping places) melt together as they meet. */
function meltPassing({ slides, timings }: Step) {
  const passing = slides.filter((a) => slides.some((b) => Math.sign(a.from - b.from) !== Math.sign(a.to - b.to)));
  if (passing.length > 1) playNecks(passing.map(({ element }) => element), timings.change);
}

export function createArranger(controls: Controls) {
  let shown: Shown;
  const actions: ActionsTrack = {};
  const electrons = new Map<string, ElectronTrack>();
  const host = createHostMoves(() => arrange(false));
  const arrangeActions = createActionsMoves(actions, controls);
  /** How long the host is with its labels folded, and with the current one open if it folds by itself */
  let folded: number | undefined;
  let unfolded: number | undefined;
  let actionsBox: AlongBox | undefined;
  /** A label the pointer opened: "open", or since when it's closing */
  let label: "open" | number | undefined;
  /** Until when the host and the others wait for satellites going back into it, and none changes side or row */
  let joinUntil = 0;
  let spotsUntil = 0;
  /** From a trip's start until they're out again: "ending" once they may come out */
  let trip: "away" | "ending" | undefined;
  /** The host open at its new placement, on a trip: measured once per placement and screen size */
  let tripHost: { inputs: string; host: Box; hostMin?: number } | undefined;

  const trackOf = ({ electron: { id } }: Entry): ElectronTrack => {
    const track = electrons.get(id) ?? {};
    electrons.set(id, track);
    return track;
  };
  const isRejoining = () => actions.rejoining || [...electrons.values()].some((track) => track.rejoining);

  function read(root: HTMLElement, animate: boolean): Pass {
    const placement = shownPlacement(root, shown.host);
    const vertical = isSide(placement);
    const style = getComputedStyle(root);
    const rtl = style.direction === "rtl";
    const height = vertical ? root.offsetHeight : settledHeight(root);
    const top = isBottom(placement) ? root.offsetTop + root.offsetHeight - height : root.offsetTop;
    if (animate && !vertical) {
      folded = foldedWidth(root);
      unfolded = unfoldedWidth(root);
    }
    const atomOut = shown.actionsPresence !== "hidden" ? shown.atom.current : null;
    if (atomOut && (animate || !actionsBox)) actionsBox = alongBox(atomOut, vertical);
    const out = shown.entries.filter((entry) => entry.presence !== "hidden" && elementOf(shown, entry));
    // Shorter than with its labels folded, the host is squeezed by the room they took the time before
    // (a phone turned back upright): planned at that length, or they'd seem to fit and keep squeezing it
    const squeezed = !vertical && folded !== undefined && root.offsetWidth < folded - 0.5;
    const { avoidPills, nearestToPill, electronSide, electronLine, arrange } = shown.host;
    const input: SatelliteLayoutInput = {
      viewport: readViewport(),
      host: squeezed
        ? alignedBox(root, { placement, vertical, rtl }, { width: folded!, height })
        : { left: root.offsetLeft, top, width: root.offsetWidth, height },
      hostMin: vertical ? undefined : folded,
      placement,
      vertical,
      rtl,
      electrons: sized(shown, out),
      // (and while they wait to come out of the pill: the group moves once to where it will be with them)
      actions: actionsInput(vertical, !!atomOut || shown.comingOut),
      nearest: nearestToPill,
      side: electronSide,
      line: electronLine,
      arrange,
      gap: toPixels(style.getPropertyValue("--mp-electron-gap"), root, Number.parseFloat(style.columnGap) || 16),
      offset: toPixels(style.getPropertyValue("--_mp-offset"), root, 24),
      obstacles: avoidPills ? otherPills(root) : undefined,
    };
    return { shown, root, animate, reduced: prefersReducedMotion(), placement, vertical, rtl, top, height, out, atomOut, squeezed, input };
  }

  function actionsInput(vertical: boolean, out: boolean): SatelliteLayoutInput["actions"] {
    if (!out || !actionsBox) return undefined;
    const { width, height, wheel } = actionsBox;
    const { actionsOrientation, actionsSide, actionsWheel } = shown.host;
    return {
      // Measured along a sidebar, a row along a bottom pill is the other way round
      ...(actionsBox.vertical === vertical ? { width, height } : { width: height, height: width }),
      side: actionsSide,
      turn: actionsOrientation === "auto" ? "auto" : (actionsOrientation === "vertical") === vertical ? "along" : "across",
      ...(actionsWheel ? { wheel } : {}),
    };
  }

  /** Undefined: no room for them beside the panel that opens. */
  function plan(pass: Pass): HostPlan | undefined {
    const { root, vertical, height, input, out, atomOut, squeezed } = pass;
    const pointed = isLabelPointed(root);
    const hostOf = (width: number) => alignedBox(root, pass, { width, height });
    if (shown.host.panel && !vertical && (out.length > 0 || atomOut)) {
      const length = panelLength(root, input.offset);
      if (length > 0) return planPanel(input, hostOf(length));
    }
    if (vertical || unfolded === undefined || folded === undefined || folded >= unfolded - 0.5) return planHost(input);
    return planHost(input, { open: hostOf(unfolded), folded: hostOf(folded), pointed: pointed && !squeezed });
  }

  /** Whether a label the pointer or the keyboard opened makes the host longer, or still does as it closes. */
  function isLabelPointed(root: HTMLElement): boolean {
    if (root.querySelector(POINTED_LABEL)) label = "open";
    // (from the pass that sees it close: a pointer resting on it may leave long after the last pass)
    else if (label === "open") label = performance.now();
    return label === "open" || (label !== undefined && performance.now() - label < readTimings(root).change * 2);
  }

  /**
   * On a trip through the circle (tucked in meanwhile), the host keeps the room and the spot it will
   * have with its satellites out at its new placement: it opens there at its size, and they come out
   * with nothing else moving.
   */
  function planTrip(pass: Pass, planned: HostPlan): HostPlan {
    const { root, animate, vertical, input } = pass;
    if (!shown.tucked && trip === "ending") trip = undefined;
    if (!trip) return planned;
    const inputs = `${pass.placement} ${input.viewport.width}x${input.viewport.height}`;
    if (animate || tripHost?.inputs !== inputs) {
      const hostMin = vertical ? undefined : ((animate ? folded : undefined) ?? foldedWidth(root));
      tripHost = { inputs, host: openBox(root, pass), hostMin };
    }
    return planAs({
      ...input,
      host: tripHost.host,
      hostMin: tripHost.hostMin,
      electrons: sized(shown, shown.entries.filter((entry) => entry.presenceOut !== "hidden" && elementOf(shown, entry))),
      actions: actionsInput(vertical, shown.hasActions && !!shown.atom.current),
    });
  }

  /** In the pill itself, with a wheel: cut short to the room the pill has, at the divider. */
  function cutInsideActions({ root, vertical, input }: Pass, { layout }: HostPlan) {
    const track = root.querySelector<HTMLElement>(INSIDE_TRACK);
    if (!track) return;
    // The navbar first: the host with its label open, if it folds by itself; else as short as it gets
    const length = vertical ? root.offsetHeight : (unfolded ?? Math.min(root.offsetWidth, folded ?? Infinity));
    const cut = shown.host.actionsWheel
      ? insideWheelLength(track, vertical, mainRoom(vertical, input.offset) - layout.reserve, length, vertical ? undefined : foldedWidth(root, { content: true }))
      : undefined;
    // (set again even if it's the same: the wheel reads its ends again then, useActionsWheel)
    if (cut === undefined) {
      track.removeAttribute("data-wheel");
      track.style.removeProperty("--_mp-wheel-length");
    } else {
      track.setAttribute("data-wheel", "");
      track.style.setProperty("--_mp-wheel-length", `${cut}px`);
    }
  }

  const arrangeIn = (ms: number) => setTimeout(() => arrange(true), ms + MARGIN);

  /**
   * Satellites going back into the host in this pass (tucked in on their page, ended, the actions
   * hidden): the host and the others stay where they are until they're in, and move then.
   */
  function waitForJoining({ root, atomOut }: Pass) {
    const lasts: number[] = [];
    for (const entry of shown.entries) {
      const element = elementOf(shown, entry);
      if (!element || !goesIn(entry, trackOf(entry)) || endingOf(entry, shown.host) === "pop") continue;
      const { fade, exit } = readTimings(element);
      lasts.push(fade + exit);
    }
    const atom = !atomOut && isOut(actions) ? shown.atom.current : null;
    if (atom) {
      const timings = readTimings(atom);
      lasts.push(closingTime(timings) + timings.exit);
    }
    if (lasts.length === 0) return;
    const now = performance.now();
    const until = now + Math.max(...lasts);
    if (until > joinUntil) {
      joinUntil = until;
      arrangeIn(until - now);
    }
    // Switched into the pill: none changes side or row until they've opened in it too (InsideActions, a
    // frame later). Planned from the pill without them, an electron would go to a new spot, then back
    if (!atom || shown.host.actionsStyle !== "inside" || !actions.goingIn) return;
    const { fade, change } = readTimings(root);
    const settled = until + fade + change + 50;
    if (settled > spotsUntil) {
      spotsUntil = settled;
      arrangeIn(settled - now);
    }
  }

  /** What this pass may move, and what waits. */
  function prepare(pass: Pass, planned: HostPlan, planOnTrip: HostPlan): Step {
    const { root, animate, reduced, vertical, out, atomOut } = pass;
    const { layout } = planned;
    const timings = readTimings(out[0] ? elementOf(shown, out[0])! : root);
    const moving = animate && canAnimate(root);
    const glide = moving ? Math.max(timings.change, settlesIn(root)) : timings.change;
    const spots = spotsFor(pass, layout.shift);
    if (animate && !reduced && !shown.tucked && !isRejoining()) waitForJoining(pass);
    const now = performance.now();
    const joining = now < joinUntil;
    const spotsHeld = joining || now < spotsUntil;
    const leavesSpot = (track: ElectronTrack | ActionsTrack, id: string, turns = false) =>
      !track.rejoining && track.presence === "compact" && (turns || changesSpot(track, spots, layout.boxes[id]));
    const startsRejoin =
      animate &&
      !reduced &&
      !spotsHeld &&
      (out.some((entry) => leavesSpot(trackOf(entry), entry.electron.id)) || (!!atomOut && leavesSpot(actions, "actions", layout.actionsAcross !== shown.across)));
    return {
      ...pass,
      plan: planned,
      trip: planOnTrip,
      spots,
      moving,
      timings,
      glide,
      joining,
      spotsHeld,
      holding: startsRejoin || !!isRejoining(),
      shift: 0,
      hostMoves: host.toMove(planOnTrip.layout.shift, vertical),
      slides: [],
    };
  }

  /** Measures, places, and moves: animated after a render, at once while the host resizes. */
  function arrange(animate: boolean) {
    const root = shown.host.rootRef.current;
    if (!root) return;
    const pass = read(root, animate);
    const planned = plan(pass);
    if (!planned) {
      controls.setInPanel(true);
      return host.holdPanel(pass);
    }
    const planOnTrip = planTrip(pass, planned);
    if (animate && shown.host.actionsStyle === "inside") cutInsideActions(pass, planned);

    const step = prepare(pass, planned, planOnTrip);
    host.move(step);
    arrangeActions(step, actionsBox?.wheel);
    pass.out.forEach((entry, index) => arrangeElectron(step, entry, trackOf(entry), pass.out[index - 1], () => arrange(true)));
    meltPassing(step);
    if (!shown.host.panel) host.panelClosed();
    // Holding: the next pass, once it's back in, takes the others' changes
    if (!animate || step.holding) return;
    for (const entry of shown.entries) {
      const track = trackOf(entry);
      takeElectronIn(step, entry, track);
      track.presence = entry.presence;
    }
  }

  return {
    /** The page's actions, as the last pass left them */
    actions,
    arrange,
    /** What the layer renders now: the next passes arrange that */
    show: (next: Shown) => {
      shown = next;
    },
    /** The host sets off for another placement through the circle */
    startTrip: () => {
      trip = "away";
    },
    /** It's open again: they may come out */
    endTrip: () => {
      if (trip) trip = "ending";
    },
    /** An electron that ended has left the page */
    forget: (id: string) => {
      electrons.delete(id);
    },
    clear: (root: HTMLElement) => host.clear(root, shown.host),
  };
}

export type Arranger = ReturnType<typeof createArranger>;
