import type { FormEvent } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PillForm, type PillFormProps } from "./PillForm";
import { PillInput } from "./PillInput";
import { PillSubmit, type PillSubmitProps } from "./PillSubmit";
import Pill from "../Pill/Pill";

const renderForm = (form: Partial<PillFormProps> = {}, action: Partial<PillSubmitProps> = {}) =>
  render(
    <Pill>
      <PillForm data-testid="form" {...form}>
        <PillInput label="Email" name="email" defaultValue="camille@example.com" />
        <PillSubmit label="Subscribe" {...action} />
      </PillForm>
    </Pill>,
  );
const button = () => screen.getByRole("button");
const label = () => button().textContent;
const submit = () => act(async () => void fireEvent.submit(screen.getByTestId("form")));
const advance = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

/** A promise to settle by hand. */
function deferred() {
  let resolve!: (value?: unknown) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.useFakeTimers();
});

describe("PillSubmit", () => {
  it("says so while its form is sending, and announces it", async () => {
    // Arrange
    const { promise, resolve } = deferred();
    renderForm({ onSend: () => promise });
    expect(label()).toBe("Subscribe");

    // Act
    await submit();

    // Assert
    expect(label()).toBe("Just a moment…");
    expect(button().getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByRole("status").textContent).toBe("Just a moment…");

    // Act
    await act(async () => resolve());

    // Assert
    expect(label()).toBe("Subscribe");
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("goes from one label to the next, stays on the last, and starts again the next time", async () => {
    // Arrange
    let sending = deferred();
    renderForm({ onSend: () => sending.promise }, { busyLabel: ["Sending…", "Still sending…", "Nearly there…"], busyInterval: 1000 });

    // Act + Assert
    await submit();
    expect(label()).toBe("Sending…");
    await advance(1000);
    expect(label()).toBe("Still sending…");
    await advance(1000);
    expect(label()).toBe("Nearly there…");
    await advance(5000);
    expect(label()).toBe("Nearly there…");
    await act(async () => sending.resolve());
    expect(label()).toBe("Subscribe");
    sending = deferred();
    await submit();
    expect(label()).toBe("Sending…");
  });

  it("follows its own `busy`, outside a form", () => {
    // Act
    render(<PillSubmit label="Save" busy busyLabel="Saving…" />);

    // Assert
    expect(label()).toBe("Saving…");
  });

  it("ignores clicks while it's busy", () => {
    // Arrange
    const onClick = vi.fn();
    render(<PillSubmit label="Save" busy onClick={onClick} />);

    // Act
    const notPrevented = fireEvent.click(button());

    // Assert
    expect(notPrevented).toBe(false);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("PillForm's onSend", () => {
  it("gets the data, once, without loading the page", async () => {
    // Arrange
    const { promise, resolve } = deferred();
    const onSend = vi.fn((_data: FormData) => promise);
    renderForm({ onSend });

    // Act
    await submit();
    await submit();

    // Assert
    expect(onSend).toHaveBeenCalledOnce();
    expect(Object.fromEntries(onSend.mock.calls[0][0])).toEqual({ email: "camille@example.com" });
    expect(screen.getByTestId("form").getAttribute("aria-busy")).toBe("true");
    await act(async () => resolve());
    expect(screen.getByTestId("form").hasAttribute("aria-busy")).toBe(false);
  });

  it("says what went wrong", async () => {
    // Arrange
    const { promise, reject } = deferred();
    renderForm({ onSend: () => promise });
    await submit();

    // Act
    await act(async () => reject(new Error("You're already in.")));

    // Assert
    expect(screen.getByRole("alert").textContent).toBe("You're already in.");
    expect(screen.getByTestId("form").hasAttribute("data-failed")).toBe(true);
  });

  it("leaves it alone when onSubmit prevented it", async () => {
    // Arrange
    const onSend = vi.fn();
    renderForm({ onSend, onSubmit: (event: FormEvent) => event.preventDefault() });

    // Act
    await submit();

    // Assert
    expect(onSend).not.toHaveBeenCalled();
  });
});

describe("a form in the pill itself, short of room", () => {
  /** jsdom has no layout: the pill at `pill` px (345 at most), the field at `field`, the button with its label at 132 */
  function layOut(sizes: { pill: number; field: number }) {
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.mp === "pill") return sizes.pill;
      if (this.dataset.mp === "field") return sizes.field;
      if (this.getAttribute("type") === "submit") return 132;
      return 0;
    });
  }
  const renderForm = () =>
    render(
      <Pill placement="bottom" style={{ maxInlineSize: "345px" }}>
        <PillForm>
          <PillInput label="Your email" hideLabel type="email" name="email" />
          <PillSubmit label="Subscribe" expanded />
        </PillForm>
      </Pill>,
    );
  const form = () => document.querySelector<HTMLElement>('[data-mp="form"]')!;

  it("folds its button's label when the field has no room to type in (a phone), not before", () => {
    layOut({ pill: 345, field: 60 });
    renderForm();
    expect(form().hasAttribute("data-tight")).toBe(true);
    // Still its name, read out
    expect(screen.getByRole("button", { name: "Subscribe" })).toBeTruthy();
    vi.restoreAllMocks();
  });

  it("doesn't fold while the pill can still grow (out of a circle, its size animating)", () => {
    layOut({ pill: 100, field: 0 });
    renderForm();
    expect(form().hasAttribute("data-tight")).toBe(false);
    vi.restoreAllMocks();
  });

  it("leaves it as it is while it's sent: the field yields the button's live label its room (B16)", async () => {
    // A phone: folded, then sent. Squeezed to nothing meanwhile, the field would unfold it again, and
    // fold it back once it's done
    const sizes = { pill: 345, field: 60 };
    layOut(sizes);
    const sending = deferred();
    render(
      <Pill placement="bottom" style={{ maxInlineSize: "345px" }}>
        <PillForm onSend={() => sending.promise}>
          <PillInput label="Your email" hideLabel type="email" name="email" defaultValue="camille@example.com" />
          <PillSubmit label="Subscribe" expanded />
        </PillForm>
      </Pill>,
    );
    expect(form().hasAttribute("data-tight")).toBe(true);
    await act(async () => void fireEvent.submit(form()));
    expect(form().getAttribute("aria-busy")).toBe("true");
    sizes.field = 0;
    sizes.pill = 200;
    act(() => void window.dispatchEvent(new Event("resize")));
    expect(form().hasAttribute("data-tight")).toBe(true);
    vi.restoreAllMocks();
  });
});

describe("the submit's label, replaced", () => {
  it("widens or narrows with the new one when it's open, not while it's folded or unfolding (B16)", () => {
    const animate = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true, writable: true });
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(function (this: HTMLElement) {
      return 8 * (this.textContent?.length ?? 0);
    });
    try {
      const { rerender } = render(
        <Pill>
          <PillForm>
            <PillSubmit label="Subscribe" expanded />
          </PillForm>
        </Pill>,
      );
      const labelBox = () => document.querySelector<HTMLElement>('[type="submit"] [data-mp="label"]')!;
      // Folded (or just starting to unfold): the label's own unfolding shows the new one
      labelBox().style.opacity = "0";
      rerender(
        <Pill>
          <PillForm>
            <PillSubmit label="Adding you…" expanded />
          </PillForm>
        </Pill>,
      );
      expect(animate).not.toHaveBeenCalled();
      // Open: from the old text's length to the new one's
      labelBox().style.opacity = "1";
      rerender(
        <Pill>
          <PillForm>
            <PillSubmit label="Nearly there…" expanded />
          </PillForm>
        </Pill>,
      );
      expect(animate).toHaveBeenCalledTimes(1);
      expect(animate.mock.calls[0][0]).toMatchObject([{ width: `${8 * 11}px` }, { width: `${8 * 13}px` }]);
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
      vi.restoreAllMocks();
    }
  });
});
