// What the host hands to its satellites (magic-pill/satellites): types only,
// so the host costs nothing more for apps that don't use them.
import type { ComponentType, RefObject, CSSProperties } from "react";

import type { LinkComponent, PillPlacement, PillTheme, PillVariant } from "../Pill/types";
import type { PillStore } from "../store/store";

/** Where electrons go: further along the edge, before the pill, or one row towards the page. */
export type ElectronSide = "after" | "before" | "beside";
/** Several electrons line up along the pill, or stack across it. */
export type ElectronLine = "along" | "across";
/** The satellites gathered around the pill, or spread to the screen's edges. */
export type SatelliteArrangement = "gather" | "spread";
export type ElectronEnding = "join" | "pop";
/** Where the page's actions go: on the pill's start side, its end side, or beside it. */
export type ActionsSide = "start" | "end" | "beside";
/** The page's actions: a pill of their own, or in the pill after a divider. */
export type ActionsStyle = "detached" | "inside";
/** The page's actions run like the pill (turning across when room runs out: "auto"), or horizontal, or vertical. */
export type ActionsOrientation = "auto" | "horizontal" | "vertical";

/** Which satellites are nearer the pill on a side they share: the electrons, or the page's actions. */
export type NearestToPill = "electrons" | "actions";

/** What opens an electron's orbitals: a long press or hovering it with a mouse, a long press only, or a tap. */
export type OrbitalsOpenOn = "press-hover" | "press" | "tap";

/**
 * How a wheel of orbitals says there are more past its ends: the next one
 * peeking out where there's room, small dots, or a count that turns the wheel.
 */
export type OrbitalsMore = "peek" | "dots" | "count";

/** What an app chooses about the satellites, as props of the host. */
export interface SatelliteOptions {
  /** Where electrons go: further along the edge (default), before the pill, or beside it, one row towards the page (beta). */
  electronSide?: ElectronSide;
  /** Several electrons line up along the pill (default) or stack across it (beta). */
  electronLine?: ElectronLine;
  /** Electrons stay out while a notification shows. Default false: they tuck in (beta). */
  keepElectronsOut?: boolean;
  /** How an electron leaves when it ends: back into the pill (default) or scaling out (beta). */
  electronEnding?: ElectronEnding;
  /** Satellites gathered around the pill (default) or spread to the screen's edges (beta). */
  arrange?: SatelliteArrangement;
  /**
   * What opens an electron's orbitals: a long press, or hovering it with a
   * mouse (default); a long press only; or a tap, which then adds a first
   * orbital going back (beta).
   */
  orbitalsOpenOn?: OrbitalsOpenOn;
  /** The label of the orbital under the finger, the pointer or the focus shows next to it. Default true (beta). */
  orbitalLabels?: boolean;
  /**
   * How a wheel of orbitals says there are more past its ends: the next one
   * peeking out faintly where there's room (`"peek"`, default), small dots by
   * the end orbital, one per orbital past it, up to three (`"dots"`), or a
   * count that turns the wheel a page when pressed (`"count"`) (beta).
   */
  orbitalsMore?: OrbitalsMore;
  /** Orbitals stay open after one of them runs. Default true (beta). */
  orbitalsStayOpen?: boolean;
  /**
   * The current page's actions (`usePillActions()`): a pill of their own
   * (default), or in the pill itself, after a divider (beta).
   */
  actionsStyle?: ActionsStyle;
  /** Where the page's actions go: the start side (default), the end side, or beside the pill (beta). */
  actionsSide?: ActionsSide;
  /** The page's actions run like the pill, turning across when room runs out (default), or horizontal, or vertical (beta). */
  actionsOrientation?: ActionsOrientation;
  /**
   * Short of room, the page's actions show what fits and turn the rest in a
   * wheel (a mouse wheel, a drag, the arrow keys), instead of turning across.
   * Default: true in the pill (`actionsStyle="inside"`: the navbar keeps its
   * room), false in a pill of their own (beta).
   */
  actionsWheel?: boolean;
  /** On a side they share, the page's actions are nearer the pill (default), or the electrons (beta). */
  nearestToPill?: NearestToPill;
  /**
   * The satellites keep clear of the other pills on the screen (a sidebar, a
   * help pill): over one, the page's actions go to the other side, then turn
   * across, then (with `actionsWheel`) show fewer. Default true (beta).
   */
  avoidPills?: boolean;
  /** The page's actions' accessible name. Default "Page actions" (beta). */
  actionsLabel?: string;
}

/** The host, as its satellites see it. */
export interface SatelliteHost extends Required<SatelliteOptions> {
  name: string;
  store: PillStore;
  rootRef: RefObject<HTMLElement | null>;
  placement: PillPlacement;
  vertical: boolean;
  pathname?: string;
  /** A notification has the pill, or it's on its way to or from one (the electrons tuck in, unless kept out) */
  notifying: boolean;
  /** Its panel is open (or opening): the satellites go beside the panel, or into the pill when they'd cut it short */
  panel?: boolean;
  /**
   * Going into the pill for its panel (`true`), the pill keeps what it shows until they're in
   * (`false`): then it opens its panel. Called in their layout pass, or the panel opens at once.
   */
  holdPanel?: (hold: boolean) => void;
  linkComponent?: LinkComponent;
  variant?: PillVariant;
  theme?: PillTheme;
  /**
   * The tokens (`--mp-*`) set in the host's own `style`: its satellites take them too (they're pills of
   * their own beside it, not inside it, so they don't inherit them). The adaptive glass, the light
   * following the pointer, the readability veil… applied to the main pill only
   */
  tokens?: CSSProperties;
}

/** `satellites` from `magic-pill/satellites`, passed to `<MagicPill satellites={satellites}>`. */
export interface PillSatellites {
  Layer: ComponentType<{ host: SatelliteHost }>;
  /** The page's actions in the pill itself, after a divider (`actionsStyle="inside"`) */
  /** `side`: which of its two places in the pill this one is (before the content, or after it) */
  Inside: ComponentType<{ host: SatelliteHost; side?: "start" | "end" }>;
}
