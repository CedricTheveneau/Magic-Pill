// What's read of the page in several places: the screen, the pill around an
// element, which way its text runs, and its size as it changes.

/** The screen, without its scroll bar. */
export const readViewport = () => ({ width: document.documentElement.clientWidth || window.innerWidth, height: window.innerHeight });

export const pillOf = (element: Element | null | undefined): HTMLElement | null => element?.closest<HTMLElement>('[data-mp="pill"]') ?? null;

export const isRtl = (element: Element): boolean => getComputedStyle(element).direction === "rtl";

/** Calls back as the elements' size changes. Returns a function that stops it. */
export function onResize(elements: (Element | null | undefined)[], callback: ResizeObserverCallback): () => void {
  if (typeof ResizeObserver === "undefined") return () => {};
  const observer = new ResizeObserver(callback);
  for (const element of elements) if (element) observer.observe(element);
  return () => observer.disconnect();
}

/** Listeners added one by one with `on`, and all dropped at once with `stop`. */
export function createListeners() {
  const controller = new AbortController();
  return {
    on: <E extends Event>(target: EventTarget, type: string, listener: (event: E) => void, options?: AddEventListenerOptions) =>
      target.addEventListener(type, listener as EventListener, { ...options, signal: controller.signal }),
    stop: () => controller.abort(),
  };
}
