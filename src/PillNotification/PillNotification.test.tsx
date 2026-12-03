import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { NotificationContent, PillNotification } from "./PillNotification";
import Pill from "../Pill/Pill";
import CheckIcon from "../icons/CheckIcon";
import UndoIcon from "../icons/UndoIcon";

const part = (name: string) => document.querySelector<HTMLElement>(`[data-mp="${name}"]`);

describe("PillNotification", () => {
  it("lays out icon, divider, message and action, like the mockups", () => {
    // Arrange
    const onClick = vi.fn();

    // Act
    render(
      <Pill variant="success">
        <PillNotification
          icon={<CheckIcon />}
          message="Item successfully removed from cart!"
          action={{ icon: <UndoIcon />, label: "Undo", onClick }}
        />
      </Pill>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));

    // Assert
    const order = [...part("pill")!.children].map((child) => (child as HTMLElement).dataset.mp);
    expect(order).toEqual(["icon", "divider", "message", "actions"]);
    expect(part("message")!.textContent).toBe("Item successfully removed from cart!");
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("puts the message and the actions in a body of their own in rows, beside the icon", () => {
    // Act
    render(
      <Pill>
        <PillNotification
          layout="rows"
          icon={<CheckIcon />}
          message="Saved"
          action={{ label: "Undo", onClick: () => {} }}
          panel={{ title: "Details", content: "More" }}
        />
      </Pill>,
    );

    // Assert: the panel stays a part of the pill, which shows it in place of the rest
    const order = [...part("pill")!.children].map((child) => (child as HTMLElement).dataset.mp);
    expect(order).toEqual(["icon", "divider", "body", "panel"]);
    const body = [...part("body")!.children].map((child) => (child as HTMLElement).dataset.mp);
    expect(body).toEqual(["message", "actions"]);
  });

  it("fits a wrapped message to its longest line in rows, its actions under it from the pill's edge", () => {
    // jsdom has no layout: two lines of 180 and 150 px in a box as wide as a message can be (384 px),
    // the actions under it
    const lines = [
      { left: 0, right: 180, top: 0, width: 180 },
      { left: 0, right: 150, top: 20, width: 150 },
    ];
    const createRange = vi.spyOn(document, "createRange").mockImplementation(
      () => ({ selectNodeContents() {}, getClientRects: () => lines }) as unknown as Range,
    );
    vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "actions" ? 48 : 0;
    });
    try {
      render(
        <Pill>
          <PillNotification layout="rows" icon={<CheckIcon />} message="Your changes are saved and shared with the team." action={{ label: "Undo", onClick: () => {} }} />
        </Pill>,
      );
      expect(part("message")!.style.inlineSize).toBe("180px");
      expect(part("body")!.hasAttribute("data-under")).toBe(true);
    } finally {
      createRange.mockRestore();
      vi.restoreAllMocks();
    }
  });

  it("in rows, keeps a message on one line in a body as wide as it, to the fraction of a pixel", () => {
    // One line of 316.4 px: offsetWidth says 316, and the message wrapped in a 316 px body, balanced
    // into two short lines in a wide box (a sidebar's notification)
    const lines = [{ left: 0, right: 316.4, top: 0, width: 316.4 }];
    const createRange = vi.spyOn(document, "createRange").mockImplementation(
      () => ({ selectNodeContents() {}, getClientRects: () => lines }) as unknown as Range,
    );
    vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "actions" ? 48 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.mp === "message" ? 316 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const width = this.dataset.mp === "message" ? 316.4 : this.dataset.mp === "action" ? 100 : 0;
      return { left: 0, right: width, top: 0, bottom: 0, width, height: 0 } as DOMRect;
    });
    try {
      render(
        <Pill>
          <PillNotification layout="rows" icon={<CheckIcon />} message="Your changes are saved and shared with the team." action={{ label: "Undo", onClick: () => {} }} />
        </Pill>,
      );
      expect(part("body")!.style.inlineSize).toBe("317px");
    } finally {
      createRange.mockRestore();
      vi.restoreAllMocks();
    }
  });

  it("stacks everything in a column as a card, its actions showing their labels", () => {
    // Act
    render(
      <Pill orientation="vertical">
        <PillNotification
          layout="card"
          icon={<CheckIcon />}
          message="Saved"
          action={{ label: "Undo", onClick: () => {} }}
          panel={{ title: "Details", content: "More", trigger: { label: "Details" } }}
        />
      </Pill>,
    );

    // Assert
    const order = [...part("pill")!.children].map((child) => (child as HTMLElement).dataset.mp);
    expect(order).toEqual(["card", "panel"]);
    const card = [...part("card")!.children].map((child) => (child as HTMLElement).dataset.mp);
    expect(card).toEqual(["icon", "divider", "message", "actions"]);
    const actions = [...part("actions")!.querySelectorAll<HTMLElement>('[data-mp="action"]')];
    expect(actions.every((action) => action.hasAttribute("data-expanded"))).toBe(true);
  });

  it("renders any content as React nodes, never as HTML (L3)", () => {
    // Act
    render(
      <Pill>
        <PillNotification
          message={
            <>
              Total: <strong>768.99$</strong>
            </>
          }
          panel={{ content: "<img src=x onerror=alert(1)>" }}
        />
      </Pill>,
    );

    // Assert
    expect(part("message")!.querySelector("strong")!.textContent).toBe("768.99$");
    expect(document.querySelector("img")).toBeNull();
    expect(part("panel-body")!.textContent).toBe("<img src=x onerror=alert(1)>");
  });

  it("leaves out the icon, divider and actions when not given", () => {
    // Act
    render(
      <Pill>
        <PillNotification message="Saved" />
      </Pill>,
    );

    // Assert
    expect([...part("pill")!.children].map((child) => (child as HTMLElement).dataset.mp)).toEqual(["message"]);
  });

  it.each([
    ["a button", { onClick: () => {} }],
    ["a link", { href: "/cart" }],
  ] as const)("keeps the label of %s action open with expanded", (_kind, target) => {
    // Act
    render(
      <Pill>
        <PillNotification
          message="Your current cart total is 768.99$"
          action={{ icon: <CheckIcon />, label: "Checkout", expanded: true, ...target }}
          panel={{ content: "Details", trigger: { label: "Learn more", icon: <CheckIcon />, expanded: true } }}
        />
      </Pill>,
    );

    // Assert
    const actions = [...part("actions")!.querySelectorAll<HTMLElement>('[data-mp="action"]')];
    expect(actions).toHaveLength(2);
    for (const action of actions) expect(action.hasAttribute("data-expanded")).toBe(true);
  });

  it("shows action labels on hover and focus only, by default", () => {
    // Act
    render(
      <Pill>
        <PillNotification message="Hello" action={{ icon: <CheckIcon />, label: "OK", onClick: () => {} }} />
      </Pill>,
    );

    // Assert
    expect(part("action")!.hasAttribute("data-expanded")).toBe(false);
  });

  it("renders link actions through linkComponent", () => {
    // Arrange
    const Link = vi.fn((props: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} data-router="" />);

    // Act
    render(
      <Pill>
        <PillNotification
          message="Your cart"
          action={{ icon: <CheckIcon />, label: "Checkout", href: "/checkout" }}
          linkComponent={Link}
        />
      </Pill>,
    );
    const link = screen.getByRole("link", { name: "Checkout" });

    // Assert
    expect(link.getAttribute("href")).toBe("/checkout");
    expect(link.hasAttribute("data-router")).toBe(true);
  });

  it("opens and closes its panel with the default trigger and close labels", () => {
    // Arrange
    render(
      <Pill>
        <PillNotification message="Discover" panel={{ title: "Powers", content: <p>Body</p> }} />
      </Pill>,
    );
    const trigger = screen.getByRole("button", { name: "Learn more" });

    // Act
    fireEvent.click(trigger);

    // Assert
    expect(part("pill")!.dataset.presence).toBe("panel");
    expect(screen.getByRole("region", { name: "Powers" })).toBe(part("panel"));

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    // Assert
    expect(part("pill")!.dataset.presence).toBe("compact");
  });

  it("takes a custom trigger and close label, and per-part class names", () => {
    // Act
    render(
      <Pill>
        <PillNotification
          icon={<CheckIcon />}
          message="Discover"
          panel={{ content: "Body", trigger: { label: "Read" }, closeLabel: "Done" }}
          classNames={{ icon: "i", divider: "d", message: "m", actions: "as", action: "a", panel: "p" }}
        />
      </Pill>,
    );

    // Assert
    const trigger = screen.getByRole("button", { name: "Read" });
    expect(trigger.className).toBe("a");
    expect(trigger.querySelector('[data-mp="action-icon"]')).toBeNull();
    expect(screen.getByRole("button", { name: "Done", hidden: true })).toBeTruthy();
    expect(["icon", "divider", "message", "actions", "panel"].map((name) => part(name)!.className)).toEqual([
      "i",
      "d",
      "m",
      "as",
      "p",
    ]);
  });

  describe("onAction (used by <MagicPill> to dismiss)", () => {
    it("runs after the action's own handler, for buttons and links", () => {
      // Arrange
      const calls: string[] = [];
      const onAction = vi.fn(() => calls.push("host"));
      const { rerender } = render(
        <Pill>
          <NotificationContent message="m" action={{ label: "Go", onClick: () => calls.push("action") }} onAction={onAction} />
        </Pill>,
      );

      // Act
      fireEvent.click(screen.getByRole("button", { name: "Go" }));
      rerender(
        <Pill>
          <NotificationContent message="m" action={{ label: "Go", href: "#go" }} onAction={onAction} />
        </Pill>,
      );
      fireEvent.click(screen.getByRole("link", { name: "Go" }));

      // Assert
      expect(calls).toEqual(["action", "host", "host"]);
    });

    it("sees preventDefault() from the action's handler", () => {
      // Arrange
      let prevented: boolean | undefined;
      render(
        <Pill>
          <NotificationContent
            message="m"
            action={{ label: "Keep", onClick: (event) => event.preventDefault() }}
            onAction={(event) => (prevented = event.defaultPrevented)}
          />
        </Pill>,
      );

      // Act
      fireEvent.click(screen.getByRole("button", { name: "Keep" }));

      // Assert
      expect(prevented).toBe(true);
    });

    it("isn't called by the panel trigger or the panel's close button", () => {
      // Arrange
      const onAction = vi.fn();
      render(
        <Pill>
          <NotificationContent message="m" panel={{ content: "Body" }} onAction={onAction} />
        </Pill>,
      );

      // Act
      fireEvent.click(screen.getByRole("button", { name: "Learn more" }));
      fireEvent.click(screen.getByRole("button", { name: "Close" }));

      // Assert
      expect(onAction).not.toHaveBeenCalled();
    });
  });
});
