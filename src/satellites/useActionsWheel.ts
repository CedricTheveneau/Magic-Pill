import { useEffect } from "react";

/** A drag shorter than this (px) is a tap */
const TAP = 6;

/**
 * A row of actions cut short (`data-wheel`) turns like a wheel: a mouse
 * wheel, a drag, a swipe or the arrow keys bring the others in, each one
 * snapping into place, and the ends that hide some fade out.
 */
export function useActionsWheel(track: { current: HTMLElement | null }): void {
  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const vertical = () => getComputedStyle(element).flexDirection.startsWith("column");
    const cut = () => element.hasAttribute("data-wheel");
    const position = () => (vertical() ? element.scrollTop : element.scrollLeft);
    // Which ends hide some: they fade there
    const ends = () => {
      const turned = Math.abs(position());
      const room = vertical() ? element.scrollHeight - element.clientHeight : element.scrollWidth - element.clientWidth;
      element.toggleAttribute("data-more-start", cut() && turned > 1);
      element.toggleAttribute("data-more-end", cut() && turned < room - 1);
    };
    // A vertical mouse wheel turns a row too
    const onWheel = (event: WheelEvent) => {
      if (!cut() || vertical() || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      element.scrollBy({ left: event.deltaY });
    };
    // A mouse drag turns it; a click doesn't follow a drag
    const pointer = (event: PointerEvent) => (vertical() ? event.clientY : event.clientX);
    let drag: { from: number; start: number; moved: boolean } | null = null;
    let swallowClick = false;
    const onPointerDown = (event: PointerEvent) => {
      if (cut() && event.pointerType === "mouse" && event.button === 0) drag = { from: pointer(event), start: position(), moved: false };
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!drag) return;
      const delta = pointer(event) - drag.from;
      if (!drag.moved && Math.abs(delta) < TAP) return;
      drag.moved = true;
      element.style.scrollSnapType = "none";
      element[vertical() ? "scrollTop" : "scrollLeft"] = drag.start - delta;
    };
    const onPointerUp = () => {
      if (drag?.moved) {
        swallowClick = true;
        element.style.removeProperty("scroll-snap-type");
        setTimeout(() => (swallowClick = false), 0);
      }
      drag = null;
    };
    const onClick = (event: MouseEvent) => {
      if (!swallowClick) return;
      event.preventDefault();
      event.stopPropagation();
      swallowClick = false;
    };
    // The arrows go from one action to the next, the wheel turning to show it
    const onKeyDown = (event: KeyboardEvent) => {
      if (!cut()) return;
      const rtl = getComputedStyle(element).direction === "rtl";
      const [previous, next] = vertical() ? ["ArrowUp", "ArrowDown"] : rtl ? ["ArrowRight", "ArrowLeft"] : ["ArrowLeft", "ArrowRight"];
      if (event.key !== next && event.key !== previous) return;
      const actions = [...element.children] as HTMLElement[];
      const index = actions.findIndex((action) => action.contains(document.activeElement));
      if (index < 0) return;
      const target = actions[index + (event.key === next ? 1 : -1)];
      const focusable = target?.matches("a, button") ? target : target?.querySelector<HTMLElement>("a, button");
      if (!focusable) return;
      event.preventDefault();
      focusable.focus({ preventScroll: true });
      target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    };
    const observer = typeof MutationObserver === "undefined" ? undefined : new MutationObserver(ends);
    observer?.observe(element, { attributes: true, attributeFilter: ["data-wheel", "style"] });
    const listening = new AbortController();
    const { signal } = listening;
    element.addEventListener("scroll", ends, { passive: true, signal });
    element.addEventListener("wheel", onWheel, { passive: false, signal });
    element.addEventListener("pointerdown", onPointerDown, { signal });
    window.addEventListener("pointermove", onPointerMove, { signal });
    window.addEventListener("pointerup", onPointerUp, { signal });
    element.addEventListener("click", onClick, { capture: true, signal });
    element.addEventListener("keydown", onKeyDown, { signal });
    ends();
    return () => {
      observer?.disconnect();
      listening.abort();
    };
  }, [track]);
}
