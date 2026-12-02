import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PillNavbar, type NavItem } from "./PillNavbar";
import { unfoldedWidth } from "./room";
import Pill from "../Pill/Pill";
import { PillPanel } from "../Pill/PillPanel";
import BoxIcon from "../icons/BoxIcon";

const items: NavItem[] = [
  { href: "/", label: "Home", icon: <BoxIcon /> },
  { href: "/blog", label: "Blog", icon: <BoxIcon /> },
  { href: "/about", label: "About", icon: <BoxIcon /> },
];

const link = (name: string) => screen.getByRole("link", { name });
const navbar = () => screen.getByRole("navigation");
const isTight = () => navbar().hasAttribute("data-tight");

/** jsdom has no layout: a 300px pill, whose labels take 120px each once open */
function layOut() {
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(300);
  vi.spyOn(Element.prototype, "scrollWidth", "get").mockImplementation(function (this: Element) {
    const open = this.querySelectorAll('[data-mp="action"]:is([aria-current="page"], [data-expanded])').length;
    return 100 + open * 120;
  });
}

const renderNavbar = (props: Partial<Parameters<typeof Pill>[0]> = {}) =>
  render(
    <Pill {...props}>
      <PillNavbar items={items} pathname="/" />
    </Pill>,
  );

describe("a navbar sharing its pill", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("folds its current page's label when what's beside it in the pill leaves it no room (the page's actions)", () => {
    // Arrange: a 300px pill, the navbar 220px with its label open; 100px of actions beside it
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(300);
    vi.spyOn(Element.prototype, "scrollWidth", "get").mockImplementation(function (this: Element) {
      return this.getAttribute("data-mp") === "navbar" ? (this.hasAttribute("data-folded") ? 100 : 220) : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.testid === "beside" ? 100 : 0;
    });

    // Act
    render(
      <Pill>
        <PillNavbar items={items} pathname="/" />
        <span data-testid="beside" />
      </Pill>,
    );

    // Assert: 220 + 100 > 300: folded (alone, 220 would have seemed to fit)
    expect(navbar().hasAttribute("data-folded")).toBe(true);
  });
});

describe("a navbar with no room for two labels", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("folds the current page's label while another item is pointed at", () => {
    // Arrange
    layOut();
    renderNavbar();

    // Act + Assert
    fireEvent.pointerOver(link("Blog"), { pointerType: "mouse" });
    expect(isTight()).toBe(true);
    fireEvent.pointerOver(link("Home"), { pointerType: "mouse" });
    expect(isTight()).toBe(false);
    fireEvent.pointerOver(link("About"), { pointerType: "mouse" });
    expect(isTight()).toBe(true);
    fireEvent.pointerLeave(navbar());
    expect(isTight()).toBe(false);
  });

  it("does it for keyboard focus too, until the focus leaves the navbar", () => {
    // Arrange
    layOut();
    renderNavbar();

    // Act + Assert: jsdom shows any focus as :focus-visible
    link("Blog").focus();
    expect(isTight()).toBe(true);
    link("Blog").blur();
    expect(isTight()).toBe(false);
  });

  it("leaves the labels alone when both fit", () => {
    // Arrange
    layOut();
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(400);
    renderNavbar();

    // Act
    fireEvent.pointerOver(link("Blog"), { pointerType: "mouse" });

    // Assert
    expect(isTight()).toBe(false);
  });

  it.each([
    ["a touch", {}, "touch"],
    ["a vertical pill", { orientation: "vertical" as const }, "mouse"],
    ["an unstyled pill", { unstyled: true }, "mouse"],
  ])("ignores %s", (_name, props, pointerType) => {
    // Arrange
    layOut();
    renderNavbar(props);

    // Act
    fireEvent.pointerOver(link("Blog"), { pointerType });

    // Assert
    expect(isTight()).toBe(false);
  });

  it("measures on a copy that shares no radio group with the pill, and is gone at once", () => {
    // Arrange
    layOut();
    render(
      <Pill>
        <PillNavbar items={items} pathname="/" />
        <PillPanel>
          <input type="radio" name="size" value="s" defaultChecked aria-label="Small" />
        </PillPanel>
      </Pill>,
    );

    // Act
    fireEvent.pointerOver(link("Blog"), { pointerType: "mouse" });

    // Assert
    expect(document.querySelectorAll('[data-mp="pill"]')).toHaveLength(1);
    expect(document.querySelector<HTMLInputElement>("input")?.checked).toBe(true);
  });
});

describe("a navbar's labels at rest", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const isFolded = () => navbar().hasAttribute("data-folded");
  const renderWith = (labels?: "current" | "closed" | "auto") =>
    render(
      <Pill>
        <PillNavbar items={items} pathname="/" labels={labels} />
      </Pill>,
    );
  /** A pill `room` px wide: the icons take 100 px, the current page's label 120 more unless it's folded */
  const layOutWith = (room: number) => {
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(room);
    vi.spyOn(Element.prototype, "scrollWidth", "get").mockImplementation(function (this: Element) {
      const folded = this.closest?.('[data-mp="navbar"]')?.hasAttribute("data-folded") ?? this.hasAttribute("data-folded");
      return 100 + (folded ? 0 : 120);
    });
  };

  it("shows the current page's label while it fits, and folds it when it doesn't (auto, the default)", () => {
    layOutWith(300);
    const { unmount } = renderWith();
    expect(navbar().dataset.labels).toBe("auto");
    expect(isFolded()).toBe(false);
    unmount();

    layOutWith(180);
    renderWith();
    expect(isFolded()).toBe(true);
  });

  it("decides for the pill open while it's a circle (on its way to another placement), so that it opens at its size", () => {
    // Open, the pill has room for the label; as a circle, none
    layOutWith(300);
    vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(function (this: Element) {
      return (this as HTMLElement).dataset?.presence === "rest" ? 40 : 300;
    });
    render(
      <Pill presence="rest">
        <PillNavbar items={items} pathname="/" />
      </Pill>,
    );
    expect(isFolded()).toBe(false);
  });

  it("folds for the room its satellites are about to take beside it, before that room caps the pill", () => {
    // A 300 px pill, less the room its satellites take (--_mp-shift-x caps it); they plan 88 px
    // (--_mp-room-x) and cap it only once it's short enough: it folds for the planned room
    layOutWith(300);
    vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(function (this: Element) {
      return 300 - (Number.parseFloat((this as HTMLElement).style?.getPropertyValue("--_mp-shift-x")) || 0);
    });
    render(
      <Pill placement="bottom" style={{ "--_mp-room-x": "88px" } as React.CSSProperties}>
        <PillNavbar items={items} pathname="/" />
      </Pill>,
    );
    expect(isFolded()).toBe(true);
  });

  it("keeps it open with labels=\"current\", even without room", () => {
    layOutWith(180);
    renderWith("current");
    expect(isFolded()).toBe(false);
  });

  it("folds them all with labels=\"closed\", even with room", () => {
    layOutWith(600);
    renderWith("closed");
    expect(isFolded()).toBe(true);
  });
});

describe("a navbar folding by itself as its pill moves", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("lays out a copy again only when something it depends on changed, not at every frame of a morph", () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "setTimeout"] });
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(300);
    vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(220);
    const after = vi.spyOn(Element.prototype, "after");
    renderNavbar();
    const copies = () => after.mock.calls.filter(([node]) => (node as HTMLElement).style?.visibility === "hidden").length;
    const first = copies();

    // The pill resizing at every frame as it morphs: nothing it depends on changed
    for (let frame = 0; frame < 10; frame++) {
      window.dispatchEvent(new Event("resize"));
      vi.advanceTimersByTime(16);
    }
    expect(copies()).toBe(first);

    // Its room changed (the satellites beside it): once more
    navbar().closest<HTMLElement>('[data-mp="pill"]')!.style.setProperty("--_mp-room-x", "120px");
    window.dispatchEvent(new Event("resize"));
    vi.advanceTimersByTime(16);
    expect(copies()).toBe(first + 1);
  });
});

describe("how long a pill is with its navbar's label open", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const pillOf = () =>
    render(
      <Pill>
        <PillNavbar items={items} pathname="/" />
      </Pill>,
    ).container.querySelector<HTMLElement>('[data-mp="pill"]')!;

  it("is its own length when its content fits: the end padding isn't counted twice", () => {
    const pill = pillOf();
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(295);
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(295);
    vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(295);
    vi.spyOn(window, "getComputedStyle").mockReturnValue({ paddingRight: "14px" } as CSSStyleDeclaration);
    expect(unfoldedWidth(pill)).toBe(295);
  });

  it("is its content's length past its largest size, with its end padding", () => {
    const pill = pillOf();
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(300);
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(300);
    vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(340);
    vi.spyOn(window, "getComputedStyle").mockReturnValue({ paddingRight: "14px" } as CSSStyleDeclaration);
    expect(unfoldedWidth(pill)).toBe(354);
  });
});
