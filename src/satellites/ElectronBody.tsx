// What an electron shows: the ring and its value or icon, or the app's own.
import type { ReactNode } from "react";

import { PillProgress } from "../Pill/PillProgress";
import type { Electron } from "../store/store";
import type { SatelliteHost } from "./types";

function ElectronContent({ electron: { input } }: { electron: Electron }): ReactNode {
  if (input.render) return input.render();
  const inner =
    input.value !== undefined ? (
      <span data-mp="electron-value">{input.value}</span>
    ) : input.icon !== undefined ? (
      <span data-mp="electron-icon" aria-hidden="true">
        {input.icon}
      </span>
    ) : null;
  return input.progress !== undefined ? <PillProgress value={input.progress}>{inner}</PillProgress> : inner;
}

/** All of the circle is a link back to where it came from, or a button for its `onClick`. */
export function ElectronBody({ electron, host }: { electron: Electron; host: SatelliteHost }) {
  const { input, origin } = electron;
  const valueText = input.valueText ?? input.value;
  const common = { "data-mp": "electron", "aria-label": valueText ? `${input.label}, ${valueText}` : input.label };
  const content = <ElectronContent electron={electron} />;
  if (input.onClick) {
    return (
      <button type="button" {...common} onClick={(event) => input.onClick?.(event)}>
        {content}
      </button>
    );
  }
  if (origin !== undefined) {
    const Link = host.linkComponent ?? "a";
    return (
      <Link href={origin} {...common} draggable={false}>
        {content}
      </Link>
    );
  }
  return (
    <span role="img" {...common}>
      {content}
    </span>
  );
}
