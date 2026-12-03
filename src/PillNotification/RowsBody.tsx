"use client"
// A notification's message and actions in rows (layout="rows"). A wrapped
// message's box stays as wide as it could be (its largest width), not as its
// longest line: the pill looked too wide for what it showed. Measured after
// each render and as the screen changes: the box fits its longest line, and
// the body says whether the actions went under the message (the stylesheet
// lines them up with the pill's edge then, under the icon).
import { useEffect, useRef, type ReactNode } from "react";

import { onCopy } from "../Pill/morph";
import { useIsomorphicLayoutEffect } from "../utils/react";

/** Measured on a copy of the pill, open and as it ends up: the pill itself may be on its way there (a
 * circle growing into the notification, its size animating), the message wrapping at no width */
function measure(body: HTMLElement): { message?: number; body?: number; under: boolean } {
  const pill = body.closest<HTMLElement>('[data-mp="pill"]');
  const index = pill ? [...pill.children].indexOf(body) : -1;
  if (!pill || index < 0 || typeof document.createRange !== "function") return { under: false };
  const open = (copy: HTMLElement) => {
    if (copy.dataset.presence === "rest" || copy.dataset.presence === "hidden") copy.dataset.presence = "compact";
  };
  return onCopy(
    pill,
    (copy) => {
      const copied = copy.children[index] as HTMLElement;
      const message = copied.querySelector<HTMLElement>(':scope > [data-mp="message"]');
      const result: { message?: number; body?: number; under: boolean } = { under: false };
      if (!message) return result;
      const range = document.createRange();
      range.selectNodeContents(message);
      const lines = [...(range.getClientRects?.() ?? [])].filter((line) => line.width > 0);
      if (new Set(lines.map((line) => Math.round(line.top))).size > 1) {
        const longest = Math.max(...lines.map((line) => line.right)) - Math.min(...lines.map((line) => line.left));
        const style = getComputedStyle(message);
        const padding = (Number.parseFloat(style.paddingInlineStart) || 0) + (Number.parseFloat(style.paddingInlineEnd) || 0);
        result.message = Math.ceil(longest + padding);
        message.style.inlineSize = `${result.message}px`;
      }
      const actions = copied.querySelector<HTMLElement>(':scope > [data-mp="actions"]');
      if (!actions || actions.offsetTop <= message.offsetTop + 1) return result;
      result.under = true;
      copied.setAttribute("data-under", "");
      // The body as wide as the message, or as the actions less the room they take under the icon (it
      // stayed as wide as the message and the actions side by side)
      const rtl = getComputedStyle(copied).direction === "rtl";
      const box = copied.getBoundingClientRect();
      const row = actions.getBoundingClientRect();
      const under = rtl ? row.right - box.right : box.left - row.left;
      const parts = [...actions.children].map((child) => child.getBoundingClientRect());
      if (parts.length > 0) {
        const content = Math.max(...parts.map((part) => part.right)) - Math.min(...parts.map((part) => part.left));
        // Its exact width, rounded up: offsetWidth is rounded to the pixel, a hair short of a message
        // on one line, which wrapped then, balanced into two short lines in the wide box (a sidebar's)
        result.body = Math.ceil(Math.max(message.getBoundingClientRect().width, content - under));
      }
      return result;
    },
    open,
  );
}

function fit(body: HTMLElement) {
  const message = body.querySelector<HTMLElement>(':scope > [data-mp="message"]');
  if (!message) return;
  message.style.removeProperty("inline-size");
  body.style.removeProperty("inline-size");
  body.removeAttribute("data-under");
  const fitted = measure(body);
  if (fitted.message !== undefined) message.style.inlineSize = `${fitted.message}px`;
  if (fitted.body !== undefined) body.style.inlineSize = `${fitted.body}px`;
  if (fitted.under) body.setAttribute("data-under", "");
}

export function RowsBody({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useIsomorphicLayoutEffect(() => {
    if (ref.current) fit(ref.current);
  });
  useEffect(() => {
    const refit = () => ref.current && fit(ref.current);
    window.addEventListener("resize", refit);
    return () => window.removeEventListener("resize", refit);
  }, []);
  return (
    <div ref={ref} data-mp="body">
      {children}
    </div>
  );
}
