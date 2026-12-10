import type { CSSProperties } from "react";

import type { SatelliteHost } from "./types";

/**
 * What every satellite's <Pill> is given: placed by script, on no placement's ladder, with the host's
 * theme and its tokens (they're beside it, not in it: they don't inherit them).
 */
export const satellitePill = ({ theme, tokens }: SatelliteHost, style: CSSProperties) =>
  ({ placement: "inline", ladder: false, moveThroughCircle: false, theme, style: { ...tokens, ...style } }) as const;
