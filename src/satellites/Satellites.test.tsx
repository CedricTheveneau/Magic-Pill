import type React from "react";
import { act, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import MagicPill from "../MagicPill/MagicPill";
import Pill from "../Pill/Pill";
import { PillNavbar } from "../PillNavbar/PillNavbar";
import { getStore, pill, resetStores, type ElectronOptions } from "../store/store";
import { satellites, usePillActions } from "./index";
import { dropIn, dropOut } from "./drop";
import { settledHeight, settlesIn } from "./measure";
import type { PillActionItem } from "../store/store";
import { playOrbit } from "../Pill/goo";

// The goo, watched: which way a satellite goes back into the host
vi.mock("../Pill/goo", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../Pill/goo")>();
  return { ...actual, playOrbit: vi.fn(actual.playOrbit) };
});

const FADE = 150;
const CHANGE = 250;
const EXIT = 300;
const ENTER = 500;

const electron = () => document.querySelector<HTMLElement>('[data-mp="pill"][data-satellite="electron"]');
const host = () => document.querySelector<HTMLElement>('[data-mp="pill"]:not([data-satellite])')!;
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const start = (input: ElectronOptions) => {
  let id = "";
  act(() => {
    id = pill().electron(input);
  });
  return id;
};
const items = [
  { href: "/", label: "Home" },
  { href: "/focus", label: "Focus" },
];

function App({ pathname = "/", ...props }: { pathname?: string } & Partial<Parameters<typeof MagicPill>[0]>) {
  return (
    <MagicPill pathname={pathname} satellites={satellites} {...props}>
      <PillNavbar items={items} pathname={pathname} />
    </MagicPill>
  );
}

describe("settledHeight", () => {
  const withMorph = (frames: Keyframe[], playState = "running") => {
    const root = document.createElement("div");
    Object.defineProperty(root, "offsetHeight", { value: 296 });
    const animation = { id: "mp-morph", playState, effect: { getKeyframes: () => frames } };
    Object.assign(root, { getAnimations: () => [animation] });
    return root;
  };

  it("is the host's height once its morph is over: a panel closing (round 5, V6)", () => {
    // Planned from the height drawn, the satellites came out of the closing panel's top edge
    expect(settledHeight(withMorph([{ height: "298px" }, { height: "72px" }]))).toBe(72);
  });

  it("is its height as it is with no morph running", () => {
    expect(settledHeight(withMorph([{ height: "298px" }, { height: "72px" }], "finished"))).toBe(296);
    expect(settledHeight(withMorph([{ opacity: 0 }, { opacity: 1 }]))).toBe(296);
  });
});

describe("the controller", () => {
  beforeEach(() => resetStores());

  it("starts, updates and ends electrons, remembering where each one was started", () => {
    window.history.pushState({}, "", "/focus");
    const id = pill().electron({ label: "Focus timer", value: "25:00" });
    expect(getStore("main").getElectrons()).toEqual([{ id, input: { label: "Focus timer", value: "25:00" }, origin: "/focus" }]);

    pill().updateElectron(id, { value: "24:59" });
    expect(getStore("main").getElectrons()[0].input.value).toBe("24:59");

    pill().electron({ id, label: "Focus timer", value: "24:58" });
    expect(getStore("main").getElectrons()).toHaveLength(1);

    pill().endElectron(id);
    expect(getStore("main").getElectrons()).toEqual([]);
    window.history.pushState({}, "", "/");
  });

  it("gives an electron with an empty id an id of its own (two of them aren't one)", () => {
    pill().electron({ id: "", label: "Focus timer" });
    pill().electron({ id: "", label: "Upload" });
    const ids = getStore("main").getElectrons().map((electron) => electron.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    expect(ids).not.toContain("");
  });

  it("takes its own href as its origin", () => {
    pill().electron({ label: "Upload", href: "/notes" });
    expect(getStore("main").getElectrons()[0].origin).toBe("/notes");
  });
});

describe("the satellites' electrons", () => {
  beforeEach(() => {
    resetStores();
    vi.useFakeTimers();
  });

  it("shows an electron away from its page, as a link back to it, with its ring and value", () => {
    render(<App pathname="/" />);
    start({ label: "Focus timer", value: "4:34", valueText: "5 minutes left", progress: 0.4, href: "/focus" });

    expect(electron()?.dataset.presence).toBe("compact");
    const link = electron()!.querySelector<HTMLAnchorElement>('a[data-mp="electron"]')!;
    expect(link.getAttribute("href")).toBe("/focus");
    expect(link.getAttribute("aria-label")).toBe("Focus timer, 5 minutes left");
    expect(link.querySelector('[data-mp="progress"] [data-mp="progress-bar"]')?.getAttribute("stroke-dasharray")).toBe("40 100");
    expect(link.querySelector('[data-mp="electron-value"]')?.textContent).toBe("4:34");
  });

  it("is tucked in on its own page (and its sub-pages), and comes out once the person leaves", () => {
    const { rerender } = render(<App pathname="/focus/settings" />);
    start({ label: "Focus timer", href: "/focus" });
    expect(electron()?.dataset.presence).toBe("hidden");

    rerender(<App pathname="/" />);
    expect(electron()?.dataset.presence).toBe("compact");
  });

  it("stays out on its page with hideOnOrigin={false}", () => {
    render(<App pathname="/focus" />);
    start({ label: "Focus timer", href: "/focus", hideOnOrigin: false });
    expect(electron()?.dataset.presence).toBe("compact");
  });

  it("tucks in while a notification has the pill, unless kept out", () => {
    const { rerender } = render(<App />);
    start({ label: "Focus timer", href: "/focus" });
    act(() => void pill().notify({ message: "Saved" }));
    expect(electron()?.dataset.presence).toBe("hidden");

    rerender(<App keepElectronsOut />);
    expect(electron()?.dataset.presence).toBe("compact");
  });

  it("ending as a notification comes, goes into the host's centre with it, as one kept does, not to its edge", () => {
    render(<App />);
    const id = start({ label: "Upload", href: "/upload" });
    vi.mocked(playOrbit).mockClear();
    act(() => {
      pill().endElectron(id);
      pill().notify({ message: "Your file is uploaded" });
    });
    const joins = vi.mocked(playOrbit).mock.calls.filter(([, items, kind]) => kind === "close" && items[0]?.element === electron());
    expect(joins).toHaveLength(1);
    // Into the centre (a bud from a point), not a droplet into the edge, which is gone by then
    expect(joins[0][1][0].droplet).toBeFalsy();
  });

  it("takes the tokens set in the host's style (the adaptive glass, the light following the pointer…)", () => {
    render(<App style={{ "--mp-adaptive": 1, "--mp-light-follow": 1, color: "red" } as React.CSSProperties} />);
    start({ label: "Focus timer", href: "/focus" });
    const style = electron()!.style;
    expect(style.getPropertyValue("--mp-adaptive")).toBe("1");
    expect(style.getPropertyValue("--mp-light-follow")).toBe("1");
    // Only the tokens: the rest of the host's style is its own
    expect(style.color).toBe("");
    // Still placed by the satellites
    expect(style.position).toBe("fixed");
  });

  it("takes the tokens set on the host by a class (a palette), and nothing else of that class", () => {
    const sheet = document.createElement("style");
    sheet.textContent = ".palette-navy { --mp-surface: #0d3142; margin: 3rem; position: absolute; }";
    document.head.append(sheet);
    try {
      render(<App className="palette-navy" style={{ "--mp-gap": "1rem", color: "red" } as React.CSSProperties} />);
      start({ label: "Focus timer", href: "/focus" });
      expect(getComputedStyle(electron()!).getPropertyValue("--mp-surface").trim()).toBe("#0d3142");
      // Around it, with no box of its own: the class's place and margins have nothing to apply to
      // Not one of its children either: what the class says of the pill's children isn't for it
      expect(electron()!.matches(".palette-navy > *")).toBe(false);
      const around = electron()!.parentElement!.parentElement!;
      expect(electron()!.parentElement!.style.display).toBe("contents");
      expect(around.className).toBe("palette-navy");
      expect(around.style.display).toBe("contents");
      expect(around.style.getPropertyValue("--mp-gap")).toBe("1rem");
      expect(around.style.color).toBe("");
      expect(around.contains(host())).toBe(false);
      // Still placed by the satellites
      expect(electron()!.style.position).toBe("fixed");
    } finally {
      sheet.remove();
    }
  });

  it("leaves when it ends, and goes from the page once it has gone", () => {
    render(<App />);
    const id = start({ label: "Focus timer", href: "/focus" });
    act(() => pill().endElectron(id));
    expect(electron()?.dataset.presence).toBe("hidden");
    expect(electron()?.dataset.ending).toBeUndefined();

    advance(FADE + CHANGE + EXIT + 100);
    expect(electron()).toBeNull();
  });

  it("tucks in while the host travels to another placement, and comes out once it's there", () => {
    const { rerender } = render(<App />);
    start({ label: "Focus timer", href: "/focus" });
    expect(electron()?.dataset.presence).toBe("compact");
    rerender(<App placement="left" />);
    expect(electron()?.dataset.presence).toBe("hidden");
    advance(1600);
    expect(electron()?.dataset.presence).toBe("compact");
  });

  it("keeps the host where it is while it closes to travel, instead of moving the group for its new placement", async () => {
    // A 300 × 72 host and a 72 px electron: at the bottom, the group's shift is along the bottom edge.
    // Laid out for "left" while still at the bottom, the host was shifted down the screen (and to
    // the side for "top-start"), then slid back as the electron tucked in: a jump across the screen
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.satellite ? 72 : this.dataset.mp === "pill" ? 300 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "pill" ? 72 : 0;
    });
    vi.stubGlobal("innerWidth", 1200);
    vi.stubGlobal("innerHeight", 800);
    const { rerender } = render(<App />);
    start({ label: "Focus timer", href: "/focus" });
    advance(100);
    const shifts: string[] = [];
    const setProperty = CSSStyleDeclaration.prototype.setProperty;
    vi.spyOn(CSSStyleDeclaration.prototype, "setProperty").mockImplementation(function (this: CSSStyleDeclaration, name, value, priority) {
      if (name === "translate" && this === host().style) shifts.push(`${host().dataset.placement} ${value}`);
      return setProperty.call(this, name, value, priority);
    });
    for (const placement of ["left", "bottom", "top-start"] as const) {
      rerender(<App placement={placement} />);
      // Step by step, letting the host's changes be observed on the way (microtasks)
      for (let step = 0; step < 20; step++) await act(async () => void vi.advanceTimersByTime(100));
    }
    // Every shift is along the edge of the placement the host is at when it's set
    for (const shift of shifts) {
      const [placement, x, y] = shift.split(" ");
      if (placement === "left" || placement === "right") expect(x, shift).toBe("0px");
      else expect(y, shift).toBe("0px");
    }
  });

  it("keeps the host's room and spot while an electron goes back into it, and moves it once it's in", async () => {
    // Its page opened: the electron goes into the host's end where it is. The host used to open its label
    // and slide back to the centre at once, over the electron, which shrank behind it
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.satellite ? 72 : this.dataset.mp === "pill" ? 300 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "pill" ? 72 : 0;
    });
    vi.stubGlobal("innerWidth", 1200);
    vi.stubGlobal("innerHeight", 800);
    const { rerender } = render(<App />);
    start({ label: "Focus timer", href: "/focus" });
    await act(async () => void vi.advanceTimersByTime(100));
    const spot = host().style.getPropertyValue("translate");
    expect(host().style.getPropertyValue("--_mp-shift-x")).toBe("88px");
    expect(spot).not.toBe("");

    rerender(<App pathname="/focus" />);
    expect(electron()?.dataset.presence).toBe("hidden");
    await act(async () => void vi.advanceTimersByTime(FADE + EXIT - 50));
    expect(host().style.getPropertyValue("--_mp-shift-x")).toBe("88px");
    expect(host().style.getPropertyValue("translate")).toBe(spot);
    await act(async () => void vi.advanceTimersByTime(100));
    expect(host().style.getPropertyValue("--_mp-shift-x")).toBe("");
    // (centred alone: jsdom lays it out at 0, so the shift is the screen's half less its own)
    expect(host().style.getPropertyValue("translate")).toBe("450px");
    expect(spot).toBe("406px");
  });

  it("keeps the host's room and spot with its satellites through a trip, to open there at its size", async () => {
    // A 300 × 72 host and a 72 px electron after it, at the bottom of a 1200 px screen: the electron's room
    // (88 px) and the group's shift. They used to go while the electron was tucked in for the trip, the
    // host opening wide at the screen's centre, then shrinking and sliding as the electron came out
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.satellite ? 72 : this.dataset.mp === "pill" ? 300 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "pill" ? 72 : 0;
    });
    vi.stubGlobal("innerWidth", 1200);
    vi.stubGlobal("innerHeight", 800);
    const { rerender } = render(<App />);
    start({ label: "Focus timer", href: "/focus" });
    await act(async () => void vi.advanceTimersByTime(100));
    const room = host().style.getPropertyValue("--_mp-shift-x");
    const spot = host().style.getPropertyValue("translate");
    expect(room).toBe("88px");
    rerender(<App placement="top" />);
    for (let step = 0; step < 20; step++) {
      await act(async () => void vi.advanceTimersByTime(100));
      expect(host().style.getPropertyValue("--_mp-shift-x")).toBe(room);
      expect(host().style.getPropertyValue("translate")).toBe(spot);
    }
    expect(host().dataset.placement).toBe("top");
    expect(electron()?.dataset.presence).toBe("compact");
  });

  it("doesn't keep squeezing the host once the screen gets narrower (a phone turned back upright)", async () => {
    // The host: 300 px, 240 with its labels folded, never wider than the screen leaves it beside the
    // satellites' room. An electron (72 px) and the actions (184 px, or 72 px turned across)
    const room = (element: HTMLElement) => window.innerWidth - 48 - (Number.parseFloat(element.style.getPropertyValue("--_mp-shift-x")) || 0);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.satellite === "actions") return this.dataset.orientation === "vertical" ? 72 : 184;
      if (this.dataset.satellite) return 72;
      if (this.dataset.mp !== "pill") return 0;
      const natural = this.querySelector('[data-mp="navbar"][data-folded]') ? 240 : 300;
      return Math.max(72, Math.min(natural, room(this)));
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.satellite === "actions") return this.dataset.orientation === "vertical" ? 184 : 72;
      return this.dataset.mp === "pill" ? 72 : 0;
    });
    vi.stubGlobal("innerWidth", 1200);
    vi.stubGlobal("innerHeight", 800);
    render(<App />);
    start({ label: "Focus timer", href: "/focus" });
    act(() => pill().setActions([{ icon: <span>✎</span>, label: "Write" }, { icon: <span>✓</span>, label: "Done" }]));
    for (let step = 0; step < 10; step++) await act(async () => void vi.advanceTimersByTime(100));
    // Wide: all in the pill's row
    expect(host().style.getPropertyValue("--_mp-shift-x")).toBe("288px");
    vi.stubGlobal("innerWidth", 390);
    act(() => void window.dispatchEvent(new Event("resize")));
    for (let step = 0; step < 20; step++) await act(async () => void vi.advanceTimersByTime(100));
    // Narrow: they no longer all fit, and the host keeps at least its folded width
    expect(host().offsetWidth).toBeGreaterThanOrEqual(240);
  });

  it("slides the satellites along their side as the group gathers: no circle, no droplet", async () => {
    // A 300 px host on a 1200 px screen, the actions (128 px) before it, an electron after it: a second
    // electron makes the group gather again, everything moving 44 px along its side. They used to go
    // down to a circle (the actions) and a droplet (an electron) to move further than a gap: it looked
    // like they were leaving, and a few pixels (Safari's toolbar) cost a shrink and a grow
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.satellite === "actions") return this.dataset.presence === "rest" ? 72 : 128;
      if (this.dataset.satellite) return 72;
      return this.dataset.mp === "pill" ? 300 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "pill" ? 72 : 0;
    });
    vi.stubGlobal("innerWidth", 1200);
    vi.stubGlobal("innerHeight", 800);
    const animate = vi.fn((..._args: unknown[]) => ({ id: "", cancel() {}, finished: Promise.resolve(), playState: "finished" }));
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true, writable: true });
    try {
      render(<App />);
      start({ label: "Focus timer", href: "/focus" });
      act(() => pill().setActions([{ icon: <span>✎</span>, label: "Write" }, { icon: <span>✓</span>, label: "Done" }]));
      for (let step = 0; step < 10; step++) await act(async () => void vi.advanceTimersByTime(100));
      const first = electron()!;
      animate.mockClear();
      start({ id: "upload", label: "Upload", href: "/notes" });
      await act(async () => void vi.advanceTimersByTime(10));
      const actions = document.querySelector<HTMLElement>('[data-satellite="actions"]')!;
      expect(actions.dataset.presence).toBe("compact");
      const framesOf = (element: HTMLElement) =>
        animate.mock.contexts.flatMap((context, index) => (context === element ? [animate.mock.calls[index][0] as Keyframe[]] : []));
      const slid = (element: HTMLElement) => framesOf(element).some((frames) => frames.length === 2 && String(frames[0]?.translate).includes("px"));
      expect(slid(first)).toBe(true);
      expect(slid(actions)).toBe(true);
      // Nothing shrinks on the way
      for (const element of [first, actions]) expect(framesOf(element).some((frames) => frames.some((frame) => frame.scale !== undefined))).toBe(false);
      for (let step = 0; step < 20; step++) await act(async () => void vi.advanceTimersByTime(100));
      expect(actions.dataset.presence).toBe("compact");
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    }
  });

  it("resizes the page's actions where they are for another list, with no circle, sliding with the host", async () => {
    // A 300 px host on a 1200 px screen, the actions before it: 56 px an action, 16 px of padding
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.satellite === "actions") return this.dataset.presence === "rest" ? 72 : 16 + 56 * this.querySelectorAll('[data-mp="action"]').length;
      if (this.dataset.satellite) return 72;
      return this.dataset.mp === "pill" ? 300 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "pill" ? 72 : 0;
    });
    vi.stubGlobal("innerWidth", 1200);
    vi.stubGlobal("innerHeight", 800);
    const animate = vi.fn((..._args: unknown[]) => ({ id: "", cancel() {}, finished: Promise.resolve(), playState: "finished" }));
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true, writable: true });
    const action = (label: string) => ({ icon: <span>•</span>, label });
    try {
      render(<App />);
      act(() => pill().setActions([action("Write"), action("Done")]));
      for (let step = 0; step < 10; step++) await act(async () => void vi.advanceTimersByTime(100));
      const actions = document.querySelector<HTMLElement>('[data-satellite="actions"]')!;
      const before = Number.parseFloat(actions.style.left) + 128;
      animate.mockClear();
      act(() => pill().setActions([action("Write"), action("Done"), action("New"), action("Search")]));
      await act(async () => void vi.advanceTimersByTime(10));
      // No circle: it stays open, and its size animates from the old one to the new one
      expect(actions.dataset.presence).toBe("compact");
      const own = animate.mock.contexts.flatMap((context, index) => (context === actions ? [animate.mock.calls[index][0] as Keyframe[]] : []));
      expect(own.some((frames) => frames[0]?.width === "128px" && frames[1]?.width === "240px")).toBe(true);
      // Its edge facing the host travels as the host does: from where it was. From the first frame,
      // it's placed by that edge at the size it starts from (placed at 240 px while drawn at 128 px,
      // it sat 112 px off for a frame: a flicker)
      const slide = own.find((frames) => typeof frames[0]?.translate === "string");
      const after = Number.parseFloat(actions.style.left) + 128;
      expect(Number.parseFloat(String(slide?.[0].translate))).toBeCloseTo(before - after, 0);
      for (let step = 0; step < 10; step++) await act(async () => void vi.advanceTimersByTime(100));
      expect(actions.dataset.presence).toBe("compact");
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    }
  });

  it("beside the host, in a row of their own, resize for another list from the end lined up with it (round 4)", async () => {
    // A 300 px host on a 1200 px screen, the actions above it from its start: 56 px an action, 16 px of padding
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.satellite === "actions") return this.dataset.presence === "rest" ? 72 : 16 + 56 * this.querySelectorAll('[data-mp="action"]:not([data-action-leaving])').length;
      if (this.dataset.satellite) return 72;
      return this.dataset.mp === "pill" ? 300 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "pill" ? 72 : 0;
    });
    vi.stubGlobal("innerWidth", 1200);
    vi.stubGlobal("innerHeight", 800);
    const animate = vi.fn((..._args: unknown[]) => ({ id: "", cancel() {}, finished: Promise.resolve(), playState: "finished" }));
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true, writable: true });
    const action = (label: string) => ({ icon: <span>•</span>, label });
    try {
      render(<App actionsSide="beside" />);
      act(() => pill().setActions([action("Write"), action("Done")]));
      for (let step = 0; step < 10; step++) await act(async () => void vi.advanceTimersByTime(100));
      const actions = document.querySelector<HTMLElement>('[data-satellite="actions"]')!;
      const left = actions.style.left;
      animate.mockClear();
      act(() => pill().setActions([action("Write"), action("Done"), action("New"), action("Search")]));
      await act(async () => void vi.advanceTimersByTime(10));
      // Their start stays put, and their size animates: held by their far end, it jumped
      expect(actions.style.left).toBe(left);
      const own = animate.mock.contexts.flatMap((context, index) => (context === actions ? [animate.mock.calls[index][0] as Keyframe[]] : []));
      expect(own.some((frames) => frames[0]?.width === "128px" && frames[1]?.width === "240px")).toBe(true);
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    }
  });

  it("going to the other side with another list, go into the host at the size they had (B14)", async () => {
    // As above: a 300 px host on a 1200 px screen, 56 px an action, 16 px of padding
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.satellite === "actions") return this.dataset.presence === "rest" ? 72 : 16 + 56 * this.querySelectorAll('[data-mp="action"]:not([data-action-leaving])').length;
      if (this.dataset.satellite) return 72;
      return this.dataset.mp === "pill" ? 300 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "pill" ? 72 : 0;
    });
    vi.stubGlobal("innerWidth", 1200);
    vi.stubGlobal("innerHeight", 800);
    const animate = vi.fn((..._args: unknown[]) => ({ id: "", cancel() {}, finished: Promise.resolve(), playState: "finished" }));
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true, writable: true });
    const action = (label: string) => ({ icon: <span>•</span>, label });
    try {
      const { rerender } = render(<App actionsSide="start" />);
      act(() => pill().setActions([action("Write"), action("Done")]));
      for (let step = 0; step < 10; step++) await act(async () => void vi.advanceTimersByTime(100));
      const actions = document.querySelector<HTMLElement>('[data-satellite="actions"]')!;
      animate.mockClear();
      vi.mocked(playOrbit).mockClear();
      act(() => {
        pill().setActions([action("Write"), action("Done"), action("New"), action("Search")]);
        rerender(<App actionsSide="end" />);
      });
      await act(async () => void vi.advanceTimersByTime(10));
      // Held at two actions' size (they took four's at once, where they were, over the host)
      const held = animate.mock.contexts.flatMap((context, index) =>
        context === actions && (animate.mock.calls[index][1] as KeyframeAnimationOptions)?.id === "mp-satellite-hold" ? [animate.mock.calls[index][0] as Keyframe[]] : [],
      );
      expect(held).toContainEqual([expect.objectContaining({ width: "128px" }), expect.objectContaining({ width: "128px" })]);
      // And from there, as a circle (round 5, V4): their content fades, they close to a circle at the
      // pill's level, then the circle goes in. They shrank as a pill, at their own proportions
      const total = FADE + CHANGE + EXIT;
      const sizes = animate.mock.contexts.flatMap((context, index) =>
        context === actions && (animate.mock.calls[index][1] as KeyframeAnimationOptions)?.composite === "replace" ? [animate.mock.calls[index][0] as Keyframe[]] : [],
      );
      expect(sizes).toContainEqual([
        expect.objectContaining({ width: "128px", height: "72px" }),
        expect.objectContaining({ width: "128px", height: "72px", offset: FADE / total }),
        expect.objectContaining({ width: "72px", height: "72px", offset: (FADE + CHANGE) / total }),
        expect.objectContaining({ width: "72px", height: "72px" }),
      ]);
      const join = vi.mocked(playOrbit).mock.calls.find(([, items, kind]) => kind === "close" && items[0]?.element === actions);
      expect(join?.[1][0].delay).toBe(FADE + CHANGE);
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    }
  });

  it("shrinks the actions' pill to a shorter list over the ones leaving, then lets them go", async () => {
    const fades: { cancel: () => void }[] = [];
    const animate = vi.fn(() => {
      const animation = { id: "", cancel() {}, finished: Promise.resolve(), playState: "running" };
      fades.push(animation);
      return animation;
    });
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true, writable: true });
    const action = (label: string) => ({ icon: <span>•</span>, label });
    try {
      render(<App />);
      act(() => pill().setActions([action("Write"), action("Done"), action("New"), action("Search")]));
      for (let step = 0; step < 10; step++) await act(async () => void vi.advanceTimersByTime(100));
      act(() => pill().setActions([action("Write"), action("Done")]));
      // Still drawn, out of the row and out of reach: the pill's size is the new list's, and it clips them
      const row = document.querySelector<HTMLElement>('[data-satellite="actions"] [data-mp="actions"]')!;
      const leaving = [...row.querySelectorAll<HTMLElement>("[data-action-leaving]")];
      expect(leaving.map((element) => element.textContent)).toEqual(["•New", "•Search"]);
      expect(leaving.every((element) => element.style.position === "absolute" && element.getAttribute("aria-hidden") === "true")).toBe(true);
      expect(row.querySelectorAll(":scope > :not([data-action-leaving])")).toHaveLength(2);
      // Gone once it has shrunk (its change duration)
      for (let step = 0; step < 10; step++) await act(async () => void vi.advanceTimersByTime(100));
      expect(row.querySelectorAll("[data-action-leaving]")).toHaveLength(0);
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    }
  });

  it("keeps an electron out when the screen's height changes under it (Safari's toolbar), its row being the same", async () => {
    let top = 704;
    vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "pill" && !this.dataset.satellite ? top : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.satellite) return 72;
      return this.dataset.mp === "pill" ? 300 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "pill" ? 72 : 0;
    });
    vi.stubGlobal("innerWidth", 390);
    vi.stubGlobal("innerHeight", 800);
    render(<App />);
    start({ label: "Focus timer", href: "/focus" });
    for (let step = 0; step < 10; step++) await act(async () => void vi.advanceTimersByTime(100));
    vi.mocked(playOrbit).mockClear();
    // The toolbar shrinks: the screen is taller, the host lower, the electron's row with it
    top = 760;
    vi.stubGlobal("innerHeight", 856);
    act(() => void window.dispatchEvent(new Event("resize")));
    for (let step = 0; step < 10; step++) await act(async () => void vi.advanceTimersByTime(100));
    expect(vi.mocked(playOrbit).mock.calls.filter(([, , kind]) => kind === "close")).toHaveLength(0);
    expect(electron()?.dataset.presence).toBe("compact");
  });

  it("plans from the host open or folded, never from the length it has as its label folds (no back and forth)", async () => {
    // A navbar whose label folds by itself: the host is 290 px open, 240 px folded, centred on a 600 px screen
    const VIEWPORT = 600;
    const lengthOf = (pill: HTMLElement) => (pill.querySelector('[data-mp="navbar"]')?.hasAttribute("data-folded") ? 240 : 290);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.satellite) return 72;
      return this.dataset.mp === "pill" ? lengthOf(this) : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "pill" && !this.dataset.satellite ? (VIEWPORT - lengthOf(this)) / 2 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "pill" ? 72 : 0;
    });
    vi.stubGlobal("innerWidth", VIEWPORT);
    vi.stubGlobal("innerHeight", 800);
    const settle = async () => {
      act(() => void window.dispatchEvent(new Event("resize")));
      for (let step = 0; step < 10; step++) await act(async () => void vi.advanceTimersByTime(100));
    };
    render(<App />);
    const id = start({ label: "Focus timer", href: "/focus" });
    await settle();
    const navbar = document.querySelector<HTMLElement>('[data-mp="navbar"]')!;
    const planned = () => ({ left: electron()!.style.left, room: host().style.getPropertyValue("--_mp-shift-x") });
    const open = planned();
    // The label folds while the satellites plan again (a pass after a render): the plan stays the
    // one for the host open, which fits (it followed the host's length, and the label folded or
    // unfolded for the room that plan took: back and forth)
    navbar.setAttribute("data-folded", "");
    act(() => pill().updateElectron(id, { value: "24:59" }));
    expect(planned()).toEqual(open);
    navbar.removeAttribute("data-folded");
    act(() => pill().updateElectron(id, { value: "24:58" }));
    expect(planned()).toEqual(open);
  });

  it("makes room as a label opened by the pointer grows the host, and comes back with it as it closes, the fold unchanged", async () => {
    // The host is 290 px with its current page's label open, 240 px folded; pointing at another page's
    // opens that one too, and the host grows (the copies it's measured on aren't pointed at)
    const VIEWPORT = 1200;
    let grownTo = 0;
    let clock = 10_000;
    vi.spyOn(performance, "now").mockImplementation(() => clock);
    const lengthOf = (pill: HTMLElement) =>
      pill.querySelector('[data-mp="navbar"]')?.hasAttribute("data-folded") ? 240 : grownTo && pill.style.visibility !== "hidden" ? grownTo : 290;
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.satellite) return 72;
      return this.dataset.mp === "pill" ? lengthOf(this) : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "pill" && !this.dataset.satellite ? (VIEWPORT - lengthOf(this)) / 2 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "pill" ? 72 : 0;
    });
    vi.stubGlobal("innerWidth", VIEWPORT);
    vi.stubGlobal("innerHeight", 800);
    const settle = async () => {
      act(() => void window.dispatchEvent(new Event("resize")));
      for (let step = 0; step < 10; step++) await act(async () => void vi.advanceTimersByTime(100));
    };
    render(<App />);
    start({ label: "Focus timer", href: "/focus" });
    await settle();
    const navbar = document.querySelector<HTMLElement>('[data-mp="navbar"]')!;
    const left = () => Number.parseFloat(electron()!.style.left);
    const atRest = left();
    const folded = navbar.hasAttribute("data-folded");

    // Pointed at: the host 340 px, 25 px longer on each side, the electron 25 px further out
    const item = navbar.querySelector<HTMLElement>('[data-mp="action"]')!;
    item.setAttribute("data-pointed", "");
    grownTo = 340;
    await settle();
    expect(left()).toBeCloseTo(atRest + 25, 0);
    expect(navbar.hasAttribute("data-folded")).toBe(folded);

    // The pointer resting there a while, then leaving: the label closing, the host on its way back
    // (320 px), the electron follows it (it used to go back at once while the host was still long)
    clock += 5000;
    item.removeAttribute("data-pointed");
    grownTo = 320;
    act(() => void window.dispatchEvent(new Event("resize")));
    expect(left()).toBeCloseTo(atRest + 15, 0);

    // Closed: back where it was
    grownTo = 0;
    clock += 1000;
    await settle();
    expect(left()).toBeCloseTo(atRest, 0);
  });

  it("folds the label to keep an electron in the pill's row, the room capping the host once it has folded", async () => {
    // A 402 px phone: the host is 290 px open, 240 px folded; an electron (72 px) and its gap need 88 px.
    // Open, it doesn't fit beside (378 > 354); folded, it does (328): the label folds, rather than the
    // electron going above the pill
    const VIEWPORT = 402;
    const lengthOf = (pill: HTMLElement) => (pill.querySelector('[data-mp="navbar"]')?.hasAttribute("data-folded") ? 240 : 290);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.satellite) return 72;
      return this.dataset.mp === "pill" ? lengthOf(this) : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "pill" && !this.dataset.satellite ? (VIEWPORT - lengthOf(this)) / 2 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "pill" && !this.dataset.satellite ? 704 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "pill" ? 72 : 0;
    });
    vi.stubGlobal("innerWidth", VIEWPORT);
    vi.stubGlobal("innerHeight", 800);
    render(<App placement="bottom" />);
    start({ label: "Focus timer", href: "/focus" });
    await act(async () => void vi.advanceTimersByTime(10));
    // In the host's row (704 px down, 72 px high: held by its bottom edge, as the host is at the bottom,
    // so Safari's toolbar moves them together), the navbar told the room they'll take at once
    expect(electron()!.style.top).toBe("auto");
    expect(electron()!.style.bottom).toBe("24px");
    expect(host().style.getPropertyValue("--_mp-room-x")).toBe("88px");
    // The room doesn't cap the host yet: 290 px long, it would be cut short at once (a jump)
    expect(host().style.getPropertyValue("--_mp-shift-x")).toBe("");
    // The label folds (the navbar measures with the room planned): the host fits, the room caps it
    document.querySelector('[data-mp="navbar"]')!.setAttribute("data-folded", "");
    act(() => void window.dispatchEvent(new Event("resize")));
    expect(host().style.getPropertyValue("--_mp-shift-x")).toBe("88px");
  });

  it("caps the host with the satellites' room after the fold's time, even if its label never folded", async () => {
    // The same phone, the navbar's label staying open (the app's own styles, say): the room waits
    // for the fold no longer than its time
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.satellite) return 72;
      if (this.dataset.mp !== "pill") return 0;
      return this.querySelector('[data-mp="navbar"][data-folded]') ? 240 : 290;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "pill" ? 72 : 0;
    });
    vi.stubGlobal("innerWidth", 402);
    vi.stubGlobal("innerHeight", 800);
    render(<App placement="bottom" />);
    start({ label: "Focus timer", href: "/focus" });
    await act(async () => void vi.advanceTimersByTime(10));
    expect(host().style.getPropertyValue("--_mp-shift-x")).toBe("");
    await act(async () => void vi.advanceTimersByTime(CHANGE * 2 + 50));
    expect(host().style.getPropertyValue("--_mp-shift-x")).toBe("88px");
  });

  it("leaves the ladder's shift alone when the host travels to a side", async () => {
    // On a side, the zone's ladder (Pill/zone.ts) uses the property the satellites use for their room
    // beside a horizontal host: cleaning their own up once the host had left, they removed the ladder's
    const { rerender } = render(<App />);
    start({ label: "Focus timer", href: "/focus" });
    // Set as the zone sets it: when the host gets to the side (before the satellites hear of it)
    const ladder = new MutationObserver(() => {
      if (host().dataset.placement === "left") host().style.setProperty("--_mp-shift-x", "150px");
    });
    ladder.observe(host(), { attributes: true, attributeFilter: ["data-placement"] });
    rerender(<App placement="left" />);
    for (let step = 0; step < 20; step++) await act(async () => void vi.advanceTimersByTime(100));
    ladder.disconnect();
    expect(host().dataset.placement).toBe("left");
    expect(host().style.getPropertyValue("--_mp-shift-x")).toBe("150px");
  });

  it("pops away instead with ending=\"pop\"", () => {
    render(<App />);
    const id = start({ label: "Upload", href: "/notes", ending: "pop" });
    act(() => pill().endElectron(id));
    expect(electron()?.dataset.ending).toBe("pop");
  });

  it("is a button for its own onClick", () => {
    const onClick = vi.fn();
    render(<App />);
    start({ label: "Call", onClick });
    const button = electron()!.querySelector<HTMLButtonElement>('button[data-mp="electron"]')!;
    act(() => button.click());
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("says a milestone once", () => {
    render(<App />);
    const id = start({ label: "Focus timer", href: "/focus" });
    act(() => pill().updateElectron(id, { announce: "Break time" }));
    const announcers = [...document.querySelectorAll('[data-mp="announcer"]')];
    expect(announcers.some((announcer) => announcer.textContent === "Break time")).toBe(true);
  });

  it("gives the host back its spot when the satellites go", () => {
    const { rerender } = render(<App />);
    start({ label: "Focus timer", href: "/focus" });
    rerender(<App satellites={undefined} />);
    expect(host().style.getPropertyValue("translate")).toBe("");
    expect(host().style.getPropertyValue("--_mp-shift-x")).toBe("");
  });

  it("warns in development when there are electrons and no satellites", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <MagicPill>
        <PillNavbar items={items} pathname="/" />
      </MagicPill>,
    );
    start({ label: "Focus timer" });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('needs the satellites: <MagicPill satellites={satellites}>'));
    expect(electron()).toBeNull();
  });
});

describe("an electron's orbitals", () => {
  beforeEach(() => {
    resetStores();
    vi.useFakeTimers();
  });

  const link = () => electron()!.querySelector<HTMLElement>('[data-mp="electron"]')!;
  const menu = () => document.querySelector<HTMLElement>('[role="menu"]');
  const orbitals = () => [...document.querySelectorAll<HTMLElement>('[data-satellite="orbital"]')];
  const items = () => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
  const timer = (onClick = vi.fn()) => ({
    label: "Focus timer",
    href: "/focus",
    orbitals: [
      { icon: <span>+</span>, label: "+1 min", onClick },
      { icon: <span>II</span>, label: "Pause" },
      { icon: <span>»</span>, label: "Skip" },
    ],
  });
  const longPress = () => {
    act(() => void link().dispatchEvent(Object.assign(new Event("pointerdown", { bubbles: true }), { button: 0, clientX: 0, clientY: 0, pointerId: 1 })));
    advance(450);
    advance(200);
  };

  it("opens on a long press: a menu of its orbitals, coming out one after the other", () => {
    render(<App />);
    start(timer());
    expect(link().getAttribute("aria-haspopup")).toBe("menu");
    expect(menu()).toBeNull();

    longPress();
    expect(menu()?.getAttribute("aria-label")).toBe("Focus timer");
    expect(items().map((item) => item.getAttribute("aria-label"))).toEqual(["+1 min", "Pause", "Skip"]);
    expect(orbitals().every((orbital) => orbital.dataset.presence === "compact")).toBe(true);
    expect(link().getAttribute("aria-expanded")).toBe("true");
  });

  it("opens from the keyboard with the arrow away from the edge, focusing the first; Escape closes them", () => {
    render(<App />);
    start(timer());
    act(() => void link().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })));
    advance(200);
    expect(document.activeElement?.getAttribute("aria-label")).toBe("+1 min");

    act(() => void items()[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })));
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Pause");

    act(() => void items()[1].dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(document.activeElement).toBe(link());
    advance(1000);
    expect(menu()).toBeNull();
  });

  it("closes once: asked again while closing (a tap away, then another), they don't start over", () => {
    render(<App />);
    start(timer());
    longPress();
    vi.mocked(playOrbit).mockClear();
    const tapAway = () => act(() => void document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    tapAway();
    advance(50);
    tapAway();
    advance(50);
    tapAway();
    // They started over from their spots each time, springing back out as the mouse moved
    expect(vi.mocked(playOrbit).mock.calls.filter(([, , kind]) => kind === "close")).toHaveLength(1);
    advance(1000);
    expect(menu()).toBeNull();
  });

  it("runs an orbital and stays open, or closes with orbitalsStayOpen={false}", () => {
    const onClick = vi.fn();
    const { rerender } = render(<App />);
    start(timer(onClick));
    longPress();
    act(() => items()[0].click());
    expect(onClick).toHaveBeenCalledOnce();
    advance(1000);
    expect(menu()).not.toBeNull();

    rerender(<App orbitalsStayOpen={false} />);
    act(() => items()[0].click());
    advance(1000);
    expect(menu()).toBeNull();
  });

  it("opens on a tap with orbitalsOpenOn=\"tap\", with a first orbital going back", () => {
    render(<App orbitalsOpenOn="tap" />);
    start(timer());
    act(() => link().click());
    advance(200);
    expect(items()[0].getAttribute("aria-label")).toBe("Back");
    expect(items()[0].getAttribute("href")).toBe("/focus");
    expect(items()).toHaveLength(4);
  });

  it("closes on a tap away", () => {
    render(<App />);
    start(timer());
    longPress();
    act(() => void document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    advance(1000);
    expect(menu()).toBeNull();
  });

  it("come out from behind the electron and go back in behind it, the electron itself under the host", () => {
    render(<App />);
    start(timer());
    // Under the host: it comes out from behind it and goes back in behind it
    expect(electron()!.style.zIndex).toBe("calc(var(--mp-z-index, 50) - 1)");
    longPress();
    // Its orbitals under it, the whole time (an electron ending from one goes back in behind the host)
    expect(menu()!.style.zIndex).toBe("calc(var(--mp-z-index, 50) - 2)");
    expect(electron()!.style.zIndex).toBe("calc(var(--mp-z-index, 50) - 1)");
    act(() => void document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    advance(1000);
    expect(menu()).toBeNull();
    expect(electron()!.style.zIndex).toBe("calc(var(--mp-z-index, 50) - 1)");
  });

  it("closes when the electron tucks in", () => {
    render(<App />);
    start(timer());
    longPress();
    act(() => void pill().notify({ message: "Saved" }));
    advance(1000);
    expect(menu()).toBeNull();
  });

  it("shows the label of the one focused, unless orbitalLabels={false}", () => {
    const { rerender } = render(<App />);
    start(timer());
    act(() => void link().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })));
    advance(200);
    expect(document.querySelector('[data-satellite="orbital-label"]')?.textContent).toBe("+1 min");
    expect(orbitals()[0].dataset.hot).toBe("");

    rerender(<App orbitalLabels={false} />);
    expect(document.querySelector('[data-satellite="orbital-label"]')).toBeNull();
  });
});

describe("an electron's orbitals as a wheel", () => {
  beforeEach(() => {
    resetStores();
    vi.useFakeTimers();
    // jsdom has no layout: the electron in the bottom right corner, the navbar on its left
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const box = (left: number, top: number, width: number, height: number) =>
        ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
      const element = this as HTMLElement;
      if (element.dataset?.satellite === "electron") return box(928, 672, 72, 72);
      if (element.dataset?.mp === "pill" && !element.dataset.satellite) return box(400, 672, 500, 72);
      return box(0, 0, 0, 0);
    });
  });

  const link = () => electron()!.querySelector<HTMLElement>('[data-mp="electron"]')!;
  const pills = () => [...document.querySelectorAll<HTMLElement>('[data-satellite="orbital"]')];
  const items = () => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
  const eight = () => ({
    label: "Focus timer",
    href: "/focus",
    orbitals: Array.from({ length: 8 }, (_, index) => ({ icon: <span>{index}</span>, label: `Action ${index + 1}` })),
  });

  it("shows what fits, the others faded out, and turns to bring the focused one into view", () => {
    render(<App />);
    start(eight());
    act(() => void link().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })));
    advance(400);
    expect(pills()[0].style.opacity).toBe("1");
    expect(pills()[7].style.opacity).toBe("0");
    expect(pills()[7].style.pointerEvents).toBe("none");

    act(() => void items()[0].dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true })));
    advance(400);
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Action 8");
    expect(pills()[7].style.opacity).toBe("1");
    expect(pills()[0].style.opacity).toBe("0");
  });

  it("follow their electron as it moves while they're out (Safari's toolbar folding as the page scrolls)", () => {
    // Where the electron is: it moves down 56 px with the pill as the screen gets taller
    let top = 672;
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
      const box = (left: number, top: number, width: number, height: number) =>
        ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
      const element = this as HTMLElement;
      if (element.dataset?.satellite === "electron") return box(928, top, 72, 72);
      if (element.dataset?.mp === "pill" && !element.dataset.satellite) return box(400, top, 500, 72);
      return box(0, 0, 0, 0);
    });
    render(<App />);
    start(eight());
    act(() => void link().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })));
    advance(100);
    const tops = () => pills().map((pill) => Number.parseFloat(pill.style.top));
    const before = tops();
    top += 56;
    advance(50);
    // Moved by as much, on the same arc (they stayed where they had opened, apart from it)
    expect(tops()).toEqual(before.map((value) => value + 56));
  });

  it("turns from anywhere on its track, between the orbitals too; a tap on the track closes them", () => {
    render(<App />);
    start(eight());
    act(() => void link().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })));
    advance(400);
    const track = document.querySelector<HTMLElement>('[data-mp="orbital-track"]')!;
    expect(track).not.toBeNull();
    const pointer = (type: string, angle: number) => {
      // Around the electron's centre (964, 708), 100 px out
      const clientX = 964 + Math.cos((angle * Math.PI) / 180) * 100;
      const clientY = 708 + Math.sin((angle * Math.PI) / 180) * 100;
      const target = type === "pointerdown" ? track : document;
      act(() => void target.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { button: 0, clientX, clientY, pointerId: 1 })));
    };
    const spots = () => pills().map((pill) => pill.style.left).join(" ");
    const before = spots();
    // A drag along the arc, from between two of them (on the track, not on an orbital), towards the
    // ones past its end
    pointer("pointerdown", 200);
    for (let angle = 195; angle >= 140; angle -= 5) pointer("pointermove", angle);
    pointer("pointerup", 140);
    advance(400);
    expect(document.querySelector('[role="menu"]')).not.toBeNull();
    expect(spots()).not.toBe(before);
    // A tap on the track: outside the orbitals, they close
    pointer("pointerdown", 200);
    pointer("pointerup", 200);
    advance(1000);
    expect(document.querySelector('[role="menu"]')).toBeNull();
  });

  it("says how many are past an end with dots (orbitalsMore=\"dots\"), the ones on the arc as they are", () => {
    render(<App orbitalsMore="dots" />);
    start(eight());
    act(() => void link().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })));
    advance(400);
    const shown = pills().filter((pill) => Number(pill.style.opacity) > 0).length;
    // No fading at the ends (the user preferred the wheel as it was): the last one on the arc shows fully
    expect(pills()[shown - 1].style.opacity).toBe("1");
    const dots = (end: string) => document.querySelector<HTMLElement>(`[data-mp="orbital-dots"][data-end="${end}"]`)!;
    expect(dots("high").children).toHaveLength(Math.min(3, 8 - shown));
    expect(dots("high").style.opacity).toBe("1");
    expect(dots("low").style.opacity).toBe("0");
  });

  it("turns a page towards an end when its count is pressed (orbitalsMore=\"count\"), staying open", () => {
    render(<App orbitalsMore="count" />);
    start(eight());
    act(() => void link().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })));
    advance(400);
    const count = (end: string) => document.querySelector<HTMLElement>(`[data-satellite="orbital-more"][data-end="${end}"]`)!;
    const shown = pills().filter((pill) => Number(pill.style.opacity) > 0).length;
    expect(count("high").textContent).toBe(`+${8 - shown}`);
    expect(count("high").querySelector("button")!.getAttribute("aria-hidden")).toBe("true");
    act(() => {
      count("high").dispatchEvent(new Event("pointerdown", { bubbles: true }));
      count("high").querySelector("button")!.click();
    });
    advance(400);
    expect(document.querySelector('[role="menu"]')).not.toBeNull();
    expect(pills()[0].style.opacity).toBe("0");
    expect(count("low").textContent).toBe(`+${Math.max(1, shown - 1)}`);
  });

  it("stays open when the mouse leaves it", () => {
    render(<App />);
    start(eight());
    act(() => void link().dispatchEvent(Object.assign(new Event("pointerenter"), { pointerType: "mouse" })));
    advance(400);
    expect(document.querySelector('[role="menu"]')).not.toBeNull();
    act(() => void document.dispatchEvent(Object.assign(new Event("pointermove"), { clientX: 10, clientY: 10 })));
    advance(1000);
    expect(document.querySelector('[role="menu"]')).not.toBeNull();
  });
});

describe("an electron's orbitals and the other pills", () => {
  // A sidebar pill above the electron, where its orbitals would open
  const SIDEBAR = { left: 700, top: 540, width: 200, height: 100 };

  beforeEach(() => {
    resetStores();
    vi.useFakeTimers();
    // jsdom has no layout: the navbar, the electron on its right, and the sidebar over them
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const box = (left: number, top: number, width: number, height: number) =>
        ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
      const element = this as HTMLElement;
      if (element.dataset?.placement === "right") return box(SIDEBAR.left, SIDEBAR.top, SIDEBAR.width, SIDEBAR.height);
      if (element.dataset?.satellite === "electron") return box(728, 672, 72, 72);
      if (element.dataset?.mp === "pill" && !element.dataset.satellite) return box(200, 672, 500, 72);
      return box(0, 0, 0, 0);
    });
  });

  // The centres of the orbitals that show (jsdom gives them no size: left and top are their centres)
  const shownCentres = () =>
    [...document.querySelectorAll<HTMLElement>('[data-satellite="orbital"]')]
      .filter((orbital) => orbital.style.opacity !== "0")
      .map((orbital) => ({ x: Number.parseFloat(orbital.style.left), y: Number.parseFloat(orbital.style.top) }));
  const inSidebar = ({ x, y }: { x: number; y: number }, margin = 0) =>
    x > SIDEBAR.left - margin && x < SIDEBAR.left + SIDEBAR.width + margin && y > SIDEBAR.top - margin && y < SIDEBAR.top + SIDEBAR.height + margin;
  const open = (avoidPills: boolean) => {
    render(
      <>
        <App avoidPills={avoidPills} />
        <Pill placement="right" aria-label="Sidebar">
          Sidebar
        </Pill>
      </>,
    );
    start({ label: "Focus timer", href: "/focus", orbitals: [1, 2, 3, 4].map((n) => ({ icon: <span>{n}</span>, label: `Action ${n}` })) });
    const link = electron()!.querySelector<HTMLElement>('[data-mp="electron"]')!;
    act(() => void link.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })));
    advance(400);
  };

  it("turn away from them with avoidPills (the default), showing what fits clear of them", () => {
    open(true);
    expect(shownCentres().length).toBeGreaterThan(0);
    expect(shownCentres().some((centre) => inSidebar(centre, 20))).toBe(false);
  });

  it("may go over them with avoidPills={false}", () => {
    open(false);
    expect(shownCentres().some((centre) => inSidebar(centre))).toBe(true);
  });
});

describe("the page's actions", () => {
  beforeEach(() => {
    resetStores();
    vi.useFakeTimers();
  });

  const write: PillActionItem[] = [
    { icon: <span>✎</span>, label: "Write" },
    { icon: <span>✓</span>, label: "Mark all as read", href: "/inbox/read" },
  ];
  function Inbox({ items = write }: { items?: PillActionItem[] | null }) {
    usePillActions(items);
    return null;
  }
  const atom = () => document.querySelector<HTMLElement>('[data-mp="pill"][data-satellite="actions"]');

  it("are set by the page while it's mounted, and go with it", () => {
    const { rerender } = render(
      <>
        <App />
        <Inbox />
      </>,
    );
    expect(getStore("main").getActions()).toBe(write);
    rerender(<App />);
    expect(getStore("main").getActions()).toBeNull();
  });

  it("leave the next page's own alone", () => {
    const next: PillActionItem[] = [{ icon: <span>+</span>, label: "New note" }];
    const { rerender } = render(
      <>
        <App />
        <Inbox />
      </>,
    );
    rerender(
      <>
        <App />
        <Inbox items={next} />
      </>,
    );
    expect(getStore("main").getActions()).toBe(next);
  });

  it("come out of the host in a pill of their own, named, with a label on each", () => {
    render(
      <>
        <App />
        <Inbox />
      </>,
    );
    expect(atom()?.dataset.presence).toBe("compact");
    expect(atom()?.getAttribute("aria-label")).toBe("Page actions");
    expect([...atom()!.querySelectorAll('[data-mp="action"] [data-mp="label"]')].map((label) => label.textContent)).toEqual([
      "Write",
      "Mark all as read",
    ]);
    expect(atom()!.querySelector("a")?.getAttribute("href")).toBe("/inbox/read");
  });

  it("go back into the host when there are none, and while a notification has the pill", () => {
    const { rerender } = render(
      <>
        <App />
        <Inbox />
      </>,
    );
    act(() => void pill().notify({ message: "Saved" }));
    expect(atom()?.dataset.presence).toBe("hidden");
    rerender(
      <>
        <App />
        <Inbox items={null} />
      </>,
    );
    expect(atom()?.dataset.presence).toBe("hidden");
  });

  it("can be set from anywhere with pill().setActions()", () => {
    render(<App />);
    act(() => pill().setActions(write));
    expect(atom()?.dataset.presence).toBe("compact");
    act(() => pill().setActions([]));
    expect(getStore("main").getActions()).toBeNull();
  });

  it("go in the pill itself, after a divider, with actionsStyle=\"inside\"", () => {
    render(
      <>
        <App actionsStyle="inside" />
        <Inbox />
      </>,
    );
    expect(atom()).toBeNull();
    const parts = [...host().children].map((child) => child.getAttribute("data-mp"));
    expect(parts.slice(0, 3)).toEqual(["actions", "divider", "navbar"]);
  });

  it("after the content on the end side", () => {
    render(
      <>
        <App actionsStyle="inside" actionsSide="end" />
        <Inbox />
      </>,
    );
    const parts = [...host().children].map((child) => child.getAttribute("data-mp"));
    expect(parts.slice(0, 3)).toEqual(["navbar", "divider", "actions"]);
  });

  const inside = () => host().querySelector<HTMLElement>('[data-mp="actions"][data-inside]');
  /** The motion, watched: the fold of the actions in the pill finishes when the test says */
  function watchFold() {
    let finish = () => {};
    const animate = vi.fn(function (this: HTMLElement, _frames: unknown, options?: KeyframeAnimationOptions) {
      const folding = options?.id === "mp-inside-actions" && options.fill === "forwards" && this.dataset.mp === "actions";
      const finished = new Promise<void>((resolve) => (folding ? (finish = resolve) : resolve()));
      return { id: options?.id ?? "", cancel() {}, finished, playState: "running" };
    });
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true, writable: true });
    return { finish: async () => act(async () => finish()) };
  }

  /** What the actions' own pill was animated with: [keyframes, options] */
  const animationsOf = (animate: ReturnType<typeof vi.fn>, element: Element) =>
    animate.mock.contexts.flatMap((context, index) => (context === element ? [animate.mock.calls[index] as [Keyframe[], KeyframeAnimationOptions]] : []));

  it("switched into the pill, close to a circle where they stand, then go in as one (round 4)", () => {
    // They went in as a small pill, at their own proportions
    const animate = vi.fn((..._args: unknown[]) => ({ id: "", cancel() {}, finished: Promise.resolve(), playState: "finished" }));
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true, writable: true });
    try {
      const { rerender } = render(
        <>
          <App />
          <Inbox />
        </>,
      );
      advance(100);
      const own = atom()!;
      // Laid out at their size, drawn small (still coming out): from the size they're laid out at (A33)
      vi.spyOn(own, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, width: 36, height: 11, right: 36, bottom: 11, x: 0, y: 0, toJSON: () => ({}) } as DOMRect);
      Object.defineProperty(own, "offsetWidth", { value: 240, configurable: true });
      Object.defineProperty(own, "offsetHeight", { value: 72, configurable: true });
      animate.mockClear();
      vi.mocked(playOrbit).mockClear();
      rerender(
        <>
          <App actionsStyle="inside" />
          <Inbox />
        </>,
      );
      const total = FADE + CHANGE + EXIT;
      // Their content fades, then they close to a circle, and stay one while they go in
      expect(animationsOf(animate, own)).toContainEqual([
        [
          expect.objectContaining({ width: "240px", height: "72px", minWidth: "0px", maxWidth: "none" }),
          expect.objectContaining({ width: "240px", height: "72px", offset: FADE / total }),
          expect.objectContaining({ width: "72px", height: "72px", offset: (FADE + CHANGE) / total }),
          expect.objectContaining({ width: "72px", height: "72px" }),
        ],
        expect.objectContaining({ duration: total, fill: "forwards", composite: "replace" }),
      ]);
      // Around their centre: half of what their width loses, on top of the droplet's own motion
      expect(animationsOf(animate, own)).toContainEqual([
        [{ translate: "0px 0px" }, { translate: "0px 0px", offset: FADE / total }, { translate: "84px 0px", offset: (FADE + CHANGE) / total }, { translate: "84px 0px" }],
        expect.objectContaining({ duration: total, composite: "add" }),
      ]);
      // The droplet waits for the circle
      const join = vi.mocked(playOrbit).mock.calls.find(([, items, kind]) => kind === "close" && items[0]?.element === own);
      expect(join?.[1][0].delay).toBe(FADE + CHANGE);
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    }
  });

  it("come out of the host as a circle, then open to their pill, then show their content (round 4)", () => {
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.satellite === "actions" ? 240 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.satellite === "actions" ? 72 : 0;
    });
    const animate = vi.fn((..._args: unknown[]) => ({ id: "", cancel() {}, finished: Promise.resolve(), playState: "finished" }));
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true, writable: true });
    try {
      render(
        <>
          <App />
          <Inbox />
        </>,
      );
      advance(100);
      const own = atom()!;
      const total = ENTER + CHANGE + FADE;
      expect(animationsOf(animate, own)).toContainEqual([
        [
          expect.objectContaining({ width: "72px", height: "72px" }),
          expect.objectContaining({ width: "72px", height: "72px", offset: ENTER / total }),
          expect.objectContaining({ width: "240px", height: "72px", offset: (ENTER + CHANGE) / total }),
          expect.objectContaining({ width: "240px", height: "72px" }),
        ],
        expect.objectContaining({ duration: total, fill: "backwards", composite: "replace" }),
      ]);
      // Their content once their pill has opened
      const content = own.firstElementChild!;
      expect(animationsOf(animate, content)).toContainEqual([
        [{ opacity: 0 }, { opacity: 0, offset: (ENTER + CHANGE) / total }, { opacity: 1 }],
        expect.objectContaining({ duration: total }),
      ]);
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    }
  });

  it("leaving the page, close to a circle at the pill's level, then go in as one, the host waiting for them", () => {
    const animate = vi.fn((..._args: unknown[]) => ({ id: "", cancel() {}, finished: Promise.resolve(), playState: "finished" }));
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true, writable: true });
    try {
      const { rerender } = render(
        <>
          <App />
          <Inbox />
        </>,
      );
      advance(100);
      const own = atom()!;
      // A column beside the pill at the bottom of the screen
      Object.defineProperty(own, "offsetWidth", { value: 72, configurable: true });
      Object.defineProperty(own, "offsetHeight", { value: 240, configurable: true });
      animate.mockClear();
      vi.mocked(playOrbit).mockClear();
      rerender(
        <>
          <App />
          <Inbox items={null} />
        </>,
      );
      // The full C, as switched into the pill: they went in at once with the electrons, rounding on the
      // way (the user prefers this, after round 4). The droplet waits for the circle
      const join = vi.mocked(playOrbit).mock.calls.find(([, items, kind]) => kind === "close" && items[0]?.element === own);
      expect(join?.[1][0].delay).toBe(FADE + CHANGE);
      const total = FADE + CHANGE + EXIT;
      expect(animationsOf(animate, own)).toContainEqual([
        [
          expect.objectContaining({ width: "72px", height: "240px", minHeight: "0px", maxHeight: "none" }),
          expect.objectContaining({ width: "72px", height: "240px", offset: FADE / total }),
          expect.objectContaining({ width: "72px", height: "72px", offset: (FADE + CHANGE) / total }),
          expect.objectContaining({ width: "72px", height: "72px" }),
        ],
        expect.objectContaining({ duration: total, fill: "forwards", composite: "replace" }),
      ]);
      // Down to the pill's level (placed by their bottom, which stays): it floated in their middle,
      // 84 px above it (the user)
      expect(animationsOf(animate, own)).toContainEqual([
        [{ translate: "0px 0px" }, { translate: "0px 0px", offset: FADE / total }, { translate: "0px 0px", offset: (FADE + CHANGE) / total }, { translate: "0px 0px" }],
        expect.objectContaining({ duration: total, composite: "add" }),
      ]);
      // And the droplet goes in from there: from the column's middle, it ended below the pill
      const from = join![1][0].from!;
      expect(from({ left: 10, top: 500, width: 72, height: 240 }, own)).toEqual(from({ left: 10, top: 668, width: 72, height: 72 }, own));
      expect(from({ left: 10, top: 500, width: 72, height: 240 }, own)).not.toEqual(from({ left: 10, top: 584, width: 72, height: 72 }, own));
      // Still there until the circle is in
      advance(FADE + CHANGE + EXIT - 50);
      expect(atom()).not.toBeNull();
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    }
  });

  it("come out at the pill's level too: a column beside a sidebar opens from a circle against its side", () => {
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.satellite === "actions" ? 240 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.satellite === "actions" ? 72 : 0;
    });
    const animate = vi.fn((..._args: unknown[]) => ({ id: "", cancel() {}, finished: Promise.resolve(), playState: "finished" }));
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true, writable: true });
    try {
      render(
        <>
          <App placement="right" />
          <Inbox />
        </>,
      );
      advance(100);
      const own = atom()!;
      const total = ENTER + CHANGE + FADE;
      // A row across a sidebar on the right: the circle at its right end, against the screen's edge
      expect(animationsOf(animate, own)).toContainEqual([
        [{ translate: "168px 0px" }, { translate: "168px 0px", offset: ENTER / total }, { translate: "0px 0px", offset: (ENTER + CHANGE) / total }, { translate: "0px 0px" }],
        expect.objectContaining({ duration: total, composite: "add" }),
      ]);
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    }
  });

  it("switched into the pill, go back into it in their own pill first: the pill shows them once it's in", () => {
    const { rerender } = render(
      <>
        <App />
        <Inbox />
      </>,
    );
    advance(100);
    expect(atom()?.dataset.presence).toBe("compact");
    rerender(
      <>
        <App actionsStyle="inside" />
        <Inbox />
      </>,
    );
    // Not twice: their own pill goes in, the pill doesn't show them yet (nor grow for them)
    expect(atom()?.dataset.presence).toBe("hidden");
    expect(inside()).toBeNull();
    // (closing to a circle, then going in as one)
    advance(FADE + CHANGE + EXIT + 20);
    expect(atom()).toBeNull();
    expect(inside()).not.toBeNull();
  });

  it("in the pill, moving to its other side, fold away where they are first, then open there (round 5, V4)", async () => {
    const fold = watchFold();
    try {
      const { rerender } = render(
        <>
          <App actionsStyle="inside" />
          <Inbox />
        </>,
      );
      advance(100);
      rerender(
        <>
          <App actionsStyle="inside" actionsSide="end" />
          <Inbox />
        </>,
      );
      // Still before the navbar, folding away: they vanished there at once, and opened after it
      const rows = () => [...host().querySelectorAll<HTMLElement>('[data-mp="actions"][data-inside]')];
      expect(rows()).toHaveLength(1);
      expect(inside()?.hasAttribute("data-leaving")).toBe(true);
      expect([...host().children].map((child) => child.getAttribute("data-mp")).slice(0, 3)).toEqual(["actions", "divider", "navbar"]);
      await fold.finish();
      expect(rows()).toHaveLength(1);
      expect(inside()?.hasAttribute("data-leaving")).toBe(false);
      expect([...host().children].map((child) => child.getAttribute("data-mp")).slice(0, 3)).toEqual(["navbar", "divider", "actions"]);
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    }
  });

  it("switched out of the pill, fold away in it first: their own pill comes out once they've gone", async () => {
    const fold = watchFold();
    try {
      const { rerender } = render(
        <>
          <App actionsStyle="inside" />
          <Inbox />
        </>,
      );
      advance(100);
      rerender(
        <>
          <App />
          <Inbox />
        </>,
      );
      // Folding away, left out of what measures the pill; their own pill not even there yet
      expect(inside()?.hasAttribute("data-leaving")).toBe(true);
      expect(host().querySelector('[data-mp="divider"]')?.hasAttribute("data-leaving")).toBe(true);
      expect(atom()).toBeNull();
      await fold.finish();
      expect(inside()).toBeNull();
      expect(atom()?.dataset.presence).toBe("compact");
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    }
  });

  it("in the pill, resize their row for another list, over the ones leaving (B13)", () => {
    const four: PillActionItem[] = [...write, { icon: <span>+</span>, label: "New" }, { icon: <span>⌕</span>, label: "Search" }];
    const animate = vi.fn((..._args: unknown[]) => ({ id: "", cancel() {}, finished: Promise.resolve(), playState: "finished" }));
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true, writable: true });
    // A row as long as the actions in it (the ones leaving are out of it)
    const width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth")!;
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
      configurable: true,
      get(this: HTMLElement) {
        return this.dataset.mp === "actions" ? this.querySelectorAll(":scope > :not([data-action-leaving])").length * 50 : 0;
      },
    });
    try {
      const { rerender } = render(
        <>
          <App actionsStyle="inside" />
          <Inbox />
        </>,
      );
      advance(1000);
      const resizes = () =>
        animate.mock.contexts.flatMap((context, index) =>
          context === inside() && (animate.mock.calls[index][1] as KeyframeAnimationOptions)?.duration === CHANGE ? [animate.mock.calls[index][0]] : [],
        );
      animate.mockClear();
      rerender(
        <>
          <App actionsStyle="inside" />
          <Inbox items={four} />
        </>,
      );
      expect(resizes()).toContainEqual([expect.objectContaining({ width: "100px" }), expect.objectContaining({ width: "200px" })]);
      animate.mockClear();
      rerender(
        <>
          <App actionsStyle="inside" />
          <Inbox />
        </>,
      );
      expect(resizes()).toContainEqual([expect.objectContaining({ width: "200px" }), expect.objectContaining({ width: "100px" })]);
      // The two leaving stay in the row, out of it, while it shrinks over them
      expect(inside()!.querySelectorAll("[data-action-leaving]")).toHaveLength(2);
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
      Object.defineProperty(HTMLElement.prototype, "offsetWidth", width);
    }
  });

  it("in the pill, resize from the length their row is drawn at, a wheel having cut it since (round 4)", () => {
    const four: PillActionItem[] = [...write, { icon: <span>+</span>, label: "New" }, { icon: <span>⌕</span>, label: "Search" }];
    const animate = vi.fn((..._args: unknown[]) => ({ id: "", cancel() {}, finished: Promise.resolve(), playState: "finished" }));
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true, writable: true });
    // Observers called by hand: the wheel cuts the row once it's laid out (a pass later)
    const observers: { callback: ResizeObserverCallback; targets: Element[] }[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        private entry: { callback: ResizeObserverCallback; targets: Element[] };
        constructor(callback: ResizeObserverCallback) {
          this.entry = { callback, targets: [] };
          observers.push(this.entry);
        }
        observe(target: Element) {
          this.entry.targets.push(target);
        }
        unobserve() {}
        disconnect() {
          this.entry.targets = [];
        }
      },
    );
    // 50 px an action, or 44 px once a wheel cuts the row to one
    let cut = false;
    const width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth")!;
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
      configurable: true,
      get(this: HTMLElement) {
        if (this.dataset.mp !== "actions") return 0;
        return cut ? 44 : this.querySelectorAll(":scope > :not([data-action-leaving])").length * 50;
      },
    });
    try {
      const { rerender } = render(
        <>
          <App actionsStyle="inside" />
          <Inbox />
        </>,
      );
      advance(1000);
      // Cut to 44 px by the wheel, after the two were laid out at 100 px
      cut = true;
      for (const { callback, targets } of observers) {
        if (targets.includes(inside()!)) callback([], {} as ResizeObserver);
      }
      animate.mockClear();
      rerender(
        <>
          <App actionsStyle="inside" />
          <Inbox items={four} />
        </>,
      );
      // Still 44 px: nothing to resize. From the 100 px it had before the cut, it grew, then shrank back
      const fromFull = animate.mock.contexts.some(
        (context, index) => context === inside() && (animate.mock.calls[index][0] as Keyframe[])[0]?.width === "100px",
      );
      expect(fromFull).toBe(false);
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
      Object.defineProperty(HTMLElement.prototype, "offsetWidth", width);
      vi.unstubAllGlobals();
    }
  });

  it("in the pill, fold away before they go when there are none", async () => {
    const fold = watchFold();
    try {
      const { rerender } = render(
        <>
          <App actionsStyle="inside" />
          <Inbox />
        </>,
      );
      advance(100);
      rerender(
        <>
          <App actionsStyle="inside" />
          <Inbox items={null} />
        </>,
      );
      expect(inside()?.hasAttribute("data-leaving")).toBe(true);
      await fold.finish();
      expect(inside()).toBeNull();
      expect(host().querySelector('[data-mp="divider"]')).toBeNull();
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    }
  });
});

describe("the page's actions turning across", () => {
  beforeEach(() => {
    resetStores();
    vi.useFakeTimers();
  });

  it("turn through a circle, as a pill changes placement: closed where they are, turned, then opened again", () => {
    const actions = () => document.querySelector<HTMLElement>('[data-satellite="actions"]')!;
    const { rerender } = render(<App actionsOrientation="horizontal" />);
    act(() => pill().setActions([{ icon: <span>✎</span>, label: "Write" }, { icon: <span>✓</span>, label: "Done" }]));
    advance(100);
    expect(actions().dataset.presence).toBe("compact");
    rerender(<App actionsOrientation="vertical" />);
    // A circle where they are: not back into the host (hidden), still the old way round
    expect(actions().dataset.presence).toBe("rest");
    expect(actions().dataset.orientation).toBe("horizontal");
    advance(FADE + CHANGE + 20);
    expect(actions().dataset.orientation).toBe("vertical");
    advance(CHANGE + 20);
    expect(actions().dataset.presence).toBe("compact");
    expect(actions().dataset.orientation).toBe("vertical");
  });

  it("turned, slide to their spot from the circle they closed to, at the host's level (A39)", () => {
    // A 300 px host at the bottom of a 1200 × 800 screen; the actions a 72 × 128 column beside it, or a
    // 128 × 72 row, or a 72 px circle
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.satellite === "actions") return this.dataset.presence === "rest" || this.dataset.orientation === "vertical" ? 72 : 128;
      return this.dataset.mp === "pill" ? 300 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.satellite === "actions") return this.dataset.presence !== "rest" && this.dataset.orientation === "vertical" ? 128 : 72;
      return this.dataset.mp === "pill" ? 72 : 0;
    });
    vi.stubGlobal("innerWidth", 1200);
    vi.stubGlobal("innerHeight", 800);
    const animate = vi.fn((..._args: unknown[]) => ({ id: "", cancel() {}, finished: Promise.resolve(), playState: "finished" }));
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true, writable: true });
    try {
      const actions = () => document.querySelector<HTMLElement>('[data-satellite="actions"]')!;
      const { rerender } = render(<App actionsOrientation="vertical" />);
      act(() => pill().setActions([{ icon: <span>✎</span>, label: "Write" }, { icon: <span>✓</span>, label: "Done" }]));
      advance(1000);
      animate.mockClear();
      rerender(<App actionsOrientation="horizontal" />);
      advance(FADE + CHANGE + 20);
      advance(CHANGE + 20);
      const slides = animate.mock.contexts.flatMap((context, index) => {
        const [frames, options] = animate.mock.calls[index] as [Keyframe[], KeyframeAnimationOptions];
        return context === actions() && options?.id === "mp-satellite-shift" && typeof frames[0]?.translate === "string" ? [frames[0].translate] : [];
      });
      // Along the host's edge only: they used to go back up to the column's top (56 px), then down again
      expect(slides.length).toBeGreaterThan(0);
      for (const translate of slides) expect(Math.abs(Number.parseFloat(String(translate).split(" ")[1] ?? "0"))).toBeLessThan(1);
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    }
  });

  it("settles instead of turning back and forth when the turned pill measures oddly (its size animating)", () => {
    // A 390 px phone: the host 290 px wide (240 folded), the actions 128 × 72 along it; turned, their pill
    // measures 200 × 128 while its size animates. Laid out on that, they'd turn back and forth forever
    const width = (element: HTMLElement) => {
      if (element.dataset.satellite === "actions") return element.dataset.orientation === "vertical" ? 200 : 128;
      // 240 px with its navbar's labels folded (the satellites measure that on a copy)
      if (element.dataset.mp === "pill") return element.querySelector('[data-mp="navbar"][data-folded]') ? 240 : 290;
      return 0;
    };
    const height = (element: HTMLElement) => (element.dataset.satellite === "actions" && element.dataset.orientation === "vertical" ? 128 : 72);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      return width(this);
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return height(this);
    });
    vi.stubGlobal("innerWidth", 390);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    render(<App />);
    act(() => pill().setActions([{ icon: <span>✎</span>, label: "Write" }, { icon: <span>✓</span>, label: "Done" }]));
    advance(100);
    expect(errors).not.toHaveBeenCalledWith(expect.stringContaining("Maximum update depth"), expect.anything(), expect.anything());
    expect(document.querySelector('[data-satellite="actions"]')).not.toBeNull();
  });
});

describe("a droplet out of a host that slides", () => {
  /** The host from 100 to 400 px (where it's going), the droplet's spot at 600 px, on its right */
  const pills = () => {
    const anchor = document.createElement("div");
    const element = document.createElement("div");
    const box = (left: number, width: number) => ({ left, top: 0, width, height: 72, right: left + width, bottom: 72, x: left, y: 0, toJSON: () => ({}) }) as DOMRect;
    vi.spyOn(anchor, "getBoundingClientRect").mockReturnValue(box(100, 300));
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue(box(600, 72));
    const animate = vi.fn(() => ({ id: "", cancel() {} }) as unknown as Animation);
    Object.assign(element, { animate, getAnimations: () => [] });
    document.body.append(anchor, element);
    return { anchor, element, animate, at: () => ({ left: 100, top: 0, width: 300, height: 72 }) };
  };
  const delays = () => {
    const { calls } = vi.mocked(playOrbit).mock;
    return calls[calls.length - 1][1].map((item) => item.delay);
  };

  it("waits for the host, hidden, when its way out runs against the host's slide (a phone turned)", () => {
    const { anchor, element, animate, at } = pills();
    // The host slides left (it was 250 px to the right): the droplet's way out is to the right
    dropOut(anchor, element, { duration: 500, at, slide: { x: 250, y: 0, duration: 300 } });
    expect(delays()).toEqual([300]);
    expect(animate).toHaveBeenCalledWith([{ opacity: 0 }, { opacity: 0 }], expect.objectContaining({ duration: 300 }));
    document.body.innerHTML = "";
  });

  it("waits, hidden, for a host still changing size (its label folding for it), then comes out of its edge", () => {
    const { anchor, element, animate, at } = pills();
    dropOut(anchor, element, { duration: 500, at, settles: 420 });
    expect(delays()).toEqual([420]);
    expect(animate).toHaveBeenCalledWith([{ opacity: 0 }, { opacity: 0 }], expect.objectContaining({ duration: 420 }));
    // A join doesn't wait: it goes into the host as it is
    dropIn(anchor, element, { duration: 500, at, settles: 420 });
    expect(delays()).toEqual([0]);
    document.body.innerHTML = "";
  });

  it("follows the host while it's attached when they go the same way", () => {
    const { anchor, element, animate, at } = pills();
    dropOut(anchor, element, { duration: 500, at, slide: { x: -250, y: 0, duration: 300 } });
    expect(delays()).toEqual([0]);
    expect(animate).toHaveBeenCalledWith([{ translate: "-250px 0px" }, { translate: "0px 0px" }], expect.objectContaining({ duration: 300 }));
    document.body.innerHTML = "";
  });
});

describe("how long until a host stops changing size", () => {
  const running = (props: Partial<Animation> & { transitionProperty?: string }, end: number, now: number) =>
    ({ playState: "running", currentTime: now, effect: { getComputedTiming: () => ({ endTime: end }) }, ...props }) as unknown as Animation;

  it("counts its morph and its labels folding, not what doesn't change its size", () => {
    const root = document.createElement("div");
    const animations = [
      running({ transitionProperty: "grid-template-columns" }, 750, 300),
      running({ transitionProperty: "opacity" }, 2000, 0),
      running({ id: "mp-satellite-shift" }, 1500, 0),
      running({ transitionProperty: "padding-right" }, 750, 100),
    ];
    Object.assign(root, { getAnimations: () => animations });
    expect(settlesIn(root)).toBe(650);
    animations.push(running({ id: "mp-morph" }, 1200, 200));
    expect(settlesIn(root)).toBe(1000);
  });

  it("is 0 when nothing resizes it, or what does has finished", () => {
    const root = document.createElement("div");
    Object.assign(root, { getAnimations: () => [running({ transitionProperty: "width", playState: "finished" }, 750, 750)] });
    expect(settlesIn(root)).toBe(0);
  });
});
