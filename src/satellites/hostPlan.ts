// Which length of the host its satellites are planned from. Its navbar's label
// folds for the room they take, so never from the length it has at the moment:
// that went back and forth at every frame. No DOM here.
import type { Box } from "../Pill/droplet";
import { planSatellites, type SatelliteLayout, type SatelliteLayoutInput } from "./layout";

/** A layout, and the host as it has it: the length it's going to, not the one it has now. */
export interface HostPlan {
  layout: SatelliteLayout;
  host: Box;
  /** The navbar's label folds for it */
  folds?: boolean;
}

export const planAs = (input: SatelliteLayoutInput): HostPlan => ({ layout: planSatellites(input), host: input.host });

/**
 * The host with its label open and folded, when the label folds by itself:
 * planned open if they fit beside it so, folded otherwise. Fitting open means
 * giving up nothing the folded label would keep: an electron that goes above
 * the pill, actions turned across or cut shorter in their wheel.
 */
function planFolding(input: SatelliteLayoutInput, open: Box, folded: Box): HostPlan {
  const asOpen = planAs({ ...input, host: open, hostMin: undefined });
  const asFolded = { ...planAs({ ...input, host: folded }), folds: true };
  const kept = asOpen.layout;
  const least = asFolded.layout;
  const fitsOpen =
    open.width + kept.reserve <= input.viewport.width - input.offset * 2 + 0.5 &&
    kept.movedBeside.length <= least.movedBeside.length &&
    (!kept.actionsAcross || least.actionsAcross) &&
    (kept.actionsShown ?? Infinity) >= (least.actionsShown ?? Infinity);
  return fitsOpen ? asOpen : asFolded;
}

export interface FoldingHost {
  open: Box;
  folded: Box;
  /**
   * A label the pointer or the keyboard opened makes the host longer than it's planned from: they plan
   * from its length as it is, making room as it grows and coming back as it shrinks. Only the plan
   * follows it, not whether the navbar folds
   */
  pointed: boolean;
}

/** `input.host`: the host as it is now. `folding`: if its navbar's label folds by itself. */
export function planHost(input: SatelliteLayoutInput, folding?: FoldingHost): HostPlan {
  if (!folding) return planAs(input);
  const chosen = planFolding(input, folding.open, folding.folded);
  if (!folding.pointed || input.host.width <= chosen.host.width + 0.5) return chosen;
  return planAs(chosen.folds ? input : { ...input, hostMin: undefined });
}

/**
 * Beside an open panel, at the length it opens to. Undefined when their room would cut it short, or
 * when they'd go above it or over it: they go into the pill then, and the panel takes that room.
 */
export function planPanel(input: SatelliteLayoutInput, panel: Box): HostPlan | undefined {
  const plan = planAs({ ...input, host: panel, hostMin: undefined });
  const { reserve, movedBeside } = plan.layout;
  const beside = reserve > 0 && movedBeside.length === 0;
  return beside && panel.width + reserve <= input.viewport.width - input.offset * 2 + 0.5 ? plan : undefined;
}
