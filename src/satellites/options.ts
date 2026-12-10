import type { SatelliteOptions } from "./types";

type Options = Required<SatelliteOptions>;

const DEFAULTS: Omit<Options, "actionsWheel"> & Pick<SatelliteOptions, "actionsWheel"> = {
  electronSide: "after",
  electronLine: "along",
  keepElectronsOut: false,
  electronEnding: "join",
  arrange: "gather",
  orbitalsOpenOn: "press-hover",
  orbitalLabels: true,
  orbitalsMore: "peek",
  orbitalsStayOpen: true,
  actionsStyle: "detached",
  actionsSide: "start",
  actionsOrientation: "auto",
  actionsWheel: undefined,
  nearestToPill: "actions",
  avoidPills: true,
  actionsLabel: "Page actions",
};

/** The satellites' options among the host's props, with their defaults, and the other props. */
export function takeSatelliteOptions<Props extends SatelliteOptions>(props: Props): { options: Options; rest: Omit<Props, keyof SatelliteOptions> } {
  const options = { ...DEFAULTS };
  const rest = { ...props };
  for (const name of Object.keys(DEFAULTS) as (keyof SatelliteOptions)[]) {
    if (props[name] !== undefined) Object.assign(options, { [name]: props[name] });
    delete rest[name];
  }
  // In the pill, a wheel unless the app says otherwise: the navbar keeps its room
  return { options: { ...options, actionsWheel: options.actionsWheel ?? options.actionsStyle === "inside" }, rest };
}
