/** A copy's content shares no id or radio group with the original's. */
export function stripNames(copy: HTMLElement) {
  for (const node of copy.querySelectorAll("[id], [name]")) {
    node.removeAttribute("id");
    node.removeAttribute("name");
  }
}

/**
 * Measures the element on a copy, laid out next to it: hidden and out of reach. It's gone before anything is painted.
 */
export function measureCopy<T>(element: HTMLElement, copy: HTMLElement, read: (copy: HTMLElement) => T): T {
  stripNames(copy);
  copy.inert = true;
  copy.style.visibility = "hidden";
  copy.style.pointerEvents = "none";
  element.after(copy);
  try {
    return read(copy);
  } finally {
    copy.remove();
  }
}
