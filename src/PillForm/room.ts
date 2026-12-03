"use client"
// A form in the pill itself is a row: its field, then its submit button. On a
// phone, the button's label took the room and the field was squeezed to
// nothing (an e-mail subscription). Short of room, the button folds its label
// (still its name, read out), as a navbar does: `data-tight` on the form.
import { useEffect, type RefObject } from "react";

/** A field narrower than this has no room to type in, in rem */
const LEAST = 9;

export function useFormRoom(formRef: RefObject<HTMLFormElement | null>) {
  useEffect(() => {
    const form = formRef.current;
    // Only in the pill itself (in a panel, the fields are stacked)
    if (!form || form.parentElement?.getAttribute("data-mp") !== "pill") return;
    // The button's length with its label, as it folded: what the field gives back when it unfolds
    let open = 0;
    const update = () => {
      const pill = form.parentElement!;
      const field = form.querySelector<HTMLElement>('[data-mp="field"]');
      const submit = form.querySelector<HTMLElement>('[data-mp="action"][type="submit"][data-expanded]');
      if (!field || !submit) return form.removeAttribute("data-tight");
      // Being sent, the button's live label takes the room the field gives (forms.css): decided again
      // once it's done or refused, as the field takes its room back (B16)
      if (form.getAttribute("aria-busy") === "true") return;
      const least = LEAST * (Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);
      // How much longer the pill can get: up to its largest size, or its container's width for one in
      // the page (a pill growing out of a circle isn't short of room)
      const max = Number.parseFloat(getComputedStyle(pill).maxInlineSize);
      let room = Number.isFinite(max) ? max - pill.offsetWidth : Number.POSITIVE_INFINITY;
      const container = pill.parentElement;
      if (pill.dataset.placement === "inline" && container) {
        const style = getComputedStyle(container);
        const inside = container.clientWidth - (Number.parseFloat(style.paddingLeft) || 0) - (Number.parseFloat(style.paddingRight) || 0);
        room = Math.min(room, inside - pill.offsetWidth);
      }
      // What the field could have, the pill grown as far as it can
      const could = field.offsetWidth + Math.max(0, room);
      if (!form.hasAttribute("data-tight")) {
        if (could >= least) return;
        open = submit.offsetWidth;
        form.setAttribute("data-tight", "");
      } else if (could - Math.max(0, open - submit.offsetWidth) >= least + 1) {
        // Back to its label, the field would still have its room
        form.removeAttribute("data-tight");
      }
    };
    update();
    const sizes = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(update);
    sizes?.observe(form);
    window.addEventListener("resize", update);
    return () => {
      sizes?.disconnect();
      window.removeEventListener("resize", update);
      form.removeAttribute("data-tight");
    };
  }, [formRef]);
}
