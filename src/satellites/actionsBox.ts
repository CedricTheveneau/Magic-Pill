// The page's actions' size, whatever their pill does meanwhile, and how many
// of them the host has room for when they're in it.

/** The page's actions' box along the pill, with all of them, and what a wheel needs to cut it short. */
export interface AlongBox {
  width: number;
  height: number;
  /** Measured along a sidebar (a column) or along a top or bottom pill (a row) */
  vertical: boolean;
  /** How many there are, the pill's length with one, what each next one adds, and one action's length */
  wheel: { count: number; first: number; step: number; action: number };
}

/** One action's length in a row (or a column), and what each next one adds. */
function stepOf(actions: HTMLElement[], vertical: boolean) {
  const along = (element: HTMLElement) => (vertical ? element.offsetTop : element.offsetLeft);
  const [first, second] = actions;
  const action = first ? (vertical ? first.offsetHeight : first.offsetWidth) : 0;
  return { action, step: second ? Math.abs(along(second) - along(first)) : action };
}

/**
 * The page's actions' box along the pill, whichever way their pill runs now
 * and even while its size animates: laid out on a hidden copy, turned along,
 * open, with all of them (not cut short by a wheel).
 */
export function alongBox(atom: HTMLElement, vertical: boolean): AlongBox {
  const copy = atom.cloneNode(true) as HTMLElement;
  copy.setAttribute("data-orientation", vertical ? "vertical" : "horizontal");
  // Open: a circle for a moment (turning, or moving with the group), they'd seem to take no room
  if (copy.dataset.presence === "rest") copy.dataset.presence = "compact";
  copy.removeAttribute("id");
  copy.inert = true;
  Object.assign(copy.style, { visibility: "hidden", pointerEvents: "none", translate: "none", scale: "none" });
  copy.querySelector('[data-mp="actions"]')?.removeAttribute("data-wheel");
  atom.after(copy);
  const { offsetWidth: width, offsetHeight: height } = copy;
  // (not the ones leaving, drawn out of the row while the pill shrinks over them: ActionList)
  const actions = [...copy.querySelectorAll<HTMLElement>('[data-mp="actions"] > :not([data-action-leaving])')];
  const { action, step } = stepOf(actions, vertical);
  copy.remove();
  const count = actions.length;
  return { width, height, vertical, wheel: { count, first: (vertical ? height : width) - Math.max(0, count - 1) * step, step, action } };
}

/**
 * The length of the page's actions inside the pill when they must be cut
 * short to leave it `room` (undefined: all of them fit). `open`: how long the
 * host is with its navbar's current page's label open, its actions as they are
 * now; `folded`: with that label folded, if it folds. The navbar keeps its
 * room first, and the actions show what fits, the rest in their wheel.
 */
export function insideWheelLength(track: HTMLElement, vertical: boolean, room: number, open: number, folded?: number): number | undefined {
  const actions = [...track.children] as HTMLElement[];
  if (actions.length < 2) return undefined;
  const { action, step } = stepOf(actions, vertical);
  const all = action + (actions.length - 1) * step;
  // Their row's length, from its wheel (not from its layout: it may be opening or folding away)
  const now = track.hasAttribute("data-wheel") ? Number.parseFloat(track.style.getPropertyValue("--_mp-wheel-length")) || all : all;
  // What the pill holds besides them, and what that leaves them: not even one action beside the navbar
  // with its label open, it folds
  const leftWith = (host: number) => room - (host - now);
  const left = folded !== undefined && leftWith(open) < action ? leftWith(Math.min(open, folded)) : leftWith(open);
  if (left >= all - 0.5 || step <= 0) return undefined;
  const fit = Math.max(1, Math.min(actions.length, 1 + Math.floor((left - action) / step)));
  return action + (fit - 1) * step;
}
