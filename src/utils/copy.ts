/**
 * Measures the element on a copy, laid out next to it: hidden, out of reach, its content sharing no id
 * or radio group with the element's. It's gone before anything is painted.
 */
export function measureCopy<T>(element: HTMLElement, copy: HTMLElement, read: (copy: HTMLElement) => T): T {
  for (const node of copy.querySelectorAll("[id], [name]")) {
    node.removeAttribute("id");
    node.removeAttribute("name");
  }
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
