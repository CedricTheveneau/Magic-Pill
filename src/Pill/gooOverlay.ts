// What draws the goo: an element under the pills, with a shape for each of
// them and an SVG filter that melts the shapes together (a blur, then an
// alpha threshold). The filter cuts the inside of the pills that draw
// themselves out of it, so only the necks show.
import type { Box } from "./droplet";

const SVG = "http://www.w3.org/2000/svg";

/**
 * The area the filter works on: its layer, a little past it. The layer leaves room for the blur and the
 * shadow already, and a filter costs by the pixel at every frame (in WebKit most of all).
 */
const FILTER_REGION = { x: "-10%", y: "-10%", width: "120%", height: "120%", "color-interpolation-filters": "sRGB" };

const MELT = `
    <feGaussianBlur in="SourceAlpha" stdDeviation="0" result="blur"/>
    <feComponentTransfer in="blur" result="goo"><feFuncA type="linear" slope="24" intercept="-12"/></feComponentTransfer>`;

let overlays = 0;

export interface Overlay {
  /** Around the pills, plus `margin` for the blur and the shadow */
  frame: (left: number, top: number, right: number, bottom: number) => void;
  /** A shape in this colour. Its box is on the screen, its corners in px */
  shape: (color: string) => { element: HTMLElement; put: (box: Box, radius: number) => void };
  /** The blur, in px: how much the shapes melt together */
  blur: (amount: number) => void;
  /** Drawn or not: with nothing to melt together, the filter needn't run */
  show: (on: boolean) => void;
  remove: () => void;
}

/** `filter`: what's drawn of the melted shapes (`goo`), its `feFlood`s in `colors`, in order. */
export function createOverlay(zIndex: number, filter: string, colors: string[], clipped = false): Overlay {
  const id = `mp-goo-${++overlays}`;
  const root = document.createElement("div");
  root.setAttribute("data-mp", "goo");
  root.setAttribute("aria-hidden", "true");
  root.style.cssText = `position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:${zIndex};${clipped ? "overflow:hidden;" : ""}`;
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.style.position = "absolute";
  const element = document.createElementNS(SVG, "filter");
  element.id = id;
  for (const [name, value] of Object.entries(FILTER_REGION)) element.setAttribute(name, value);
  element.innerHTML = MELT + filter;
  // As CSS properties, so that any colour the stylesheet computes works (color(), oklch())
  element.querySelectorAll<SVGElement>("feFlood").forEach((flood, index) => flood.style.setProperty("flood-color", colors[index]));
  svg.append(element);
  const layer = document.createElement("div");
  layer.style.cssText = `position:absolute;inset:0;filter:url(#${id});`;
  root.append(svg, layer);
  document.body.append(root);

  const blur = element.querySelector("feGaussianBlur")!;
  const origin = { left: 0, top: 0 };
  let deviation = "0";
  let shown = true;
  return {
    frame: (left, top, right, bottom) => {
      Object.assign(origin, { left, top });
      root.style.transform = `translate(${left}px, ${top}px)`;
      root.style.width = `${right - left}px`;
      root.style.height = `${bottom - top}px`;
    },
    shape: (color) => {
      const shape = document.createElement("div");
      shape.style.cssText = `position:absolute;left:0;top:0;background:${color};`;
      layer.append(shape);
      const put = ({ left, top, width, height }: Box, radius: number) => {
        shape.style.width = `${width}px`;
        shape.style.height = `${height}px`;
        shape.style.transform = `translate(${left - origin.left}px, ${top - origin.top}px)`;
        shape.style.borderRadius = `${radius}px`;
      };
      return { element: shape, put };
    },
    blur: (amount) => {
      // Set only when it changes (the goo holds still most of the way): each change redraws the whole filter
      const next = amount.toFixed(2);
      if (next === deviation) return;
      deviation = next;
      blur.setAttribute("stdDeviation", next);
    },
    show: (on) => {
      if (on === shown) return;
      shown = on;
      root.style.display = on ? "" : "none";
    },
    remove: () => root.remove(),
  };
}

/** A pill's corners, read once at its full size: its radius as drawn in `rect`, at its current scale. */
export function cornerOf(pill: HTMLElement): (rect: DOMRect) => number {
  const radius = Number.parseFloat(getComputedStyle(pill).borderTopLeftRadius) || 0;
  return (rect) => {
    const scale = pill.offsetWidth > 0 ? rect.width / pill.offsetWidth : 1;
    return Math.min(radius * scale, rect.width / 2, rect.height / 2);
  };
}

/**
 * The z-index a pill is drawn at: its own, or the one of the nearest element around it that has one
 * (an orbital's menu). 50 (the library's default) when none says.
 */
export function stackLevel(element: HTMLElement): number {
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    const level = Number.parseInt(getComputedStyle(node).zIndex, 10);
    if (Number.isFinite(level)) return level;
  }
  return 50;
}

export interface Shadow {
  color: string;
  x: number;
  y: number;
  blur: number;
}

/** The first outer shadow of a computed `box-shadow` (a theme's rim is inset, and skipped). */
export function dropShadow(boxShadow: string): Shadow | null {
  if (!boxShadow || boxShadow === "none") return null;
  // The commas between shadows, not the ones in a colour
  for (const part of boxShadow.split(/,(?![^(]*\))/)) {
    if (/\binset\b/.test(part)) continue;
    const color = /[a-z-]+\([^)]*\)|#[0-9a-f]{3,8}\b/i.exec(part)?.[0] ?? "rgb(0 0 0 / 0.3)";
    const lengths = part.replace(color, "").match(/-?[\d.]+px/g)?.map((length) => Number.parseFloat(length)) ?? [];
    if (lengths.length < 2) continue;
    return { color, x: lengths[0], y: lengths[1], blur: lengths[2] ?? 0 };
  }
  return null;
}
