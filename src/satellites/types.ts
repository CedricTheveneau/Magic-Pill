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

/** The host, as its satellites see it. */
export interface SatelliteHost {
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
  electronSide: ElectronSide;
  electronLine: ElectronLine;
  keepElectronsOut: boolean;
  electronEnding: ElectronEnding;
  arrange: SatelliteArrangement;
  orbitalsOpenOn: OrbitalsOpenOn;
  orbitalLabels: boolean;
  orbitalsMore: OrbitalsMore;
  orbitalsStayOpen: boolean;
  actionsStyle: ActionsStyle;
  actionsSide: ActionsSide;
  actionsOrientation: ActionsOrientation;
  actionsWheel: boolean;
  nearestToPill: NearestToPill;
  /** Keep clear of the other pills on the screen */
  avoidPills: boolean;
  actionsLabel: string;
}

/** `satellites` from `magic-pill/satellites`, passed to `<MagicPill satellites={satellites}>`. */
export interface PillSatellites {
  Layer: ComponentType<{ host: SatelliteHost }>;
  /** The page's actions in the pill itself, after a divider (`actionsStyle="inside"`) */
  /** `side`: which of its two places in the pill this one is (before the content, or after it) */
  Inside: ComponentType<{ host: SatelliteHost; side?: "start" | "end" }>;
}
