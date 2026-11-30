# A sidebar that opens into a drawer: API proposal

> **Status: approved, 2026-11-30.** The maintainer asked for "the drawer option for the sidebar through a boolean". It was tried in a throwaway prototype (the **Sidebar Drawer Lab**, private, built on the real `src/`), and the maintainer approved its defaults (§3) and answered the six questions of §10 (2026-11-30). **Planned for the 9.5 beta**, so 9.4 stays feature-complete for rc.1.

## 1. What it is

A sidebar stays a slim rail of icons, and opens into a drawer with every label when you need them. Closed, it's today's sidebar with `labels="closed"`. Open, it's the same pill in its `expanded` presence, with the size animation the pill already has. Only what opens and closes it is new.

```tsx
<MagicPill placement="left" drawer>
  <PillNavbar items={sections} pathname={pathname} labels="closed" />
</MagicPill>
```

It's **opt-in**: `drawer` is `false` by default, so every sidebar stays as it is until an app adds it. The docs will add it to their own sidebar on narrow screens (§10, Q5).

## 2. The prop

On `<MagicPill>`, read only while the host is vertical (`left`/`right`, or `orientation="vertical"`). A horizontal host ignores it: a horizontal navbar already folds its labels.

```ts
/**
 * A sidebar that opens into a drawer with every label: when the pointer
 * rests on it, when the focus enters it, or with a swipe out on a
 * touchscreen. Closed, it shows what its navbar's `labels` asks for.
 */
drawer?: boolean;

/** How a finger opens it: a swipe out from the rail (the default), a tap on the rail's free space, or a long press. */
drawerOpenOn?: "swipe" | "tap" | "press";

/** Choosing a page closes it (the default). `false` keeps it open. */
drawerCloseOnChoose?: boolean;
```

`drawerOpenOn` follows `orbitalsOpenOn`; `drawerCloseOnChoose` follows `closeOnBackdropClick`. Both are read only when `drawer` is set.

Written to the pill as `data-drawer="open"` while it's open, with its width as `--mp-drawer-width` on the host's element, so apps can style around it (§6).

## 3. How it opens and closes (the lab's defaults, approved)

| | Opens | Closes |
|---|---|---|
| **A mouse** | Resting on the rail for `--mp-drawer-delay` (`150ms`, see Q3) | The pointer leaving it (after a short grace, `250ms`, so a slip out doesn't close it) |
| **The keyboard** | The focus entering it | The focus leaving it, or Escape |
| **A touchscreen** | `drawerOpenOn`: a swipe out from the rail, towards the middle of the screen (24 px, mostly sideways), the default; a tap on the rail's free space; or a long press (450 ms) | A swipe back, a tap outside it, or Escape on a keyboard |
| **From code** | `pill(id).drawer(true)` (Q4) | `pill(id).drawer(false)` |
| **Choosing a page** | | It closes, unless `drawerCloseOnChoose={false}` |

- **Per pointer, not per screen size.** The pointer's type decides (`pointerType`), so a laptop with a touchscreen gets both: hovering with the trackpad, swiping with a finger.
- **On a touchscreen, the page dims behind it** (a light scrim), and a tap on the scrim closes it. With a mouse there's no scrim: the drawer closes as soon as the pointer leaves.
- **Why the swipe is the default:** the navbar breadcrumbs planned for 9.5 open on a long press of an item, and a tap on the rail's free space is easy to miss on a phone. Both stay available through `drawerOpenOn`. **With `"press"`,** a long press opens the drawer, so the breadcrumbs' proposal must settle how the two share it (for example: the first long press opens the drawer, a long press on an item of the open drawer shows its breadcrumbs).
- **Screen readers** always hear every label, open or closed (they're folded visually only, as today). Opening on focus doesn't move the focus.
- **A swipe that opens it isn't a tap:** the click that follows the gesture is swallowed, so a swipe that starts on an item doesn't follow its link.

## 4. Closing: every label at once

In the lab, the current page's label tucks in before the others. That's not part of the design, the maintainer doesn't like it, and the build won't do it:

- **Why it happens:** the lab switches `labels` from `"current"` to `"closed"` as it closes (see §7). The current page's label has no delay (`styles.css`, the `[aria-current]` rule sets `transition-delay: 0s`), while the others wait `--_mp-change`, so it folds first.
- **In the build:** closing the drawer folds every label together, on the same delay.

## 5. Alignment, colours and corners

Nothing new: the existing tokens apply to the drawer, open and closed.

- **Alignment, `--mp-align`:** `start`, `center` or `end`, following the text direction. A `left` sidebar lines its items up along the left edge by default (like the docs' sidebar), a `right` one along the right edge. **The lab's pills are centred** only because they aren't placed by a host: a pill without a side is centred.
- **The current page's colour:** `--mp-action-current` and `--mp-on-action-current`.
- **Corners:** `--mp-radius` (9.4), for a rounded rectangle instead of a capsule.
- **Glass:** `theme="glass"` or `"liquid"`. Its actions are see-through by default (the lab's Glass card fills the current page because it sets `--mp-action-current`). `--mp-action-glass: 1` makes the actions little lenses of the same glass, with the light on their edges and, with `<PillOptics>`, their own refraction.

## 6. Over the page, or pushing it

The drawer goes **over the page** by default: the library doesn't own the page's layout. For an app that wants its content pushed aside, the host writes:

- `data-drawer="open"` on the pill while it's open;
- `--mp-drawer-width`, the open drawer's width, on the host's element.

```css
main {
  margin-inline-start: 4.5rem;
  transition: margin-inline-start 0.3s;
}

body:has([data-mp="pill"][data-drawer="open"]) main {
  margin-inline-start: var(--mp-drawer-width);
}
```

## 7. What changes in the library

1. **The host:** the open state, the pointer, focus and Escape handlers, the three touch gestures (`drawerOpenOn`), the swallowed click, closing on a new `pathname` (unless `drawerCloseOnChoose={false}`), and the scrim on touchscreens. While open, the host's presence is `expanded`.
2. **The store:** `pill(id).drawer(open)`, for an app's own menu button.
3. **A token:** `--mp-drawer-delay` (`150ms`), the mouse's resting time before it opens.
4. **The stylesheet:** an open drawer shows every label, even with `labels="closed"`. Today, `labels="closed"` writes `data-folded` on the navbar, and that rule beats the `expanded` one; the lab worked around it by switching `labels` while open. **The fix is scoped to an open drawer** (`[data-drawer="open"]`), so no existing layout changes.
5. **Every label folds at once** when it closes (§4).
6. **Reduced motion:** the drawer opens and closes with a fade of its labels, with no size animation.

## 8. With the rest of the pill

- **A notification** in the sidebar (`notificationLayout` `pill`, `card` or `rows`) takes the pill over, as today: the drawer closes first. A `flag` comes out of its edge and leaves the drawer as it is.
- **A panel** opened from an item (a navbar item linked to a panel) closes the drawer as it grows into the panel.
- **Electrons and the page's actions** already keep clear of the sidebar (`avoidPills`); they re-plan once the drawer has opened or closed, as they do when a pill resizes.
- **`unstyled`:** the attributes and the variable are written; the look is yours.

## 9. Cost and delivery

Estimated: the host's handlers, the three gestures, the store method and the scrim, about 0.8 kB for the quick start; the stylesheet, about 0.2 kB. Budgets raised as needed, with the reasons.

Two PRs, in the 9.5 beta, each checked in Chromium frame by frame (and slowed down) and on the docs:

1. `drawer`, `drawerOpenOn`, `drawerCloseOnChoose`, `pill(id).drawer()`, `--mp-drawer-delay`, the scrim, `data-drawer`, `--mp-drawer-width`, the stylesheet fix and the labels folding at once, with tests.
2. The docs: the docs' own sidebar becomes a drawer on narrow screens, and a section on the Navbar page with a drawer live, the three gestures, the push recipe (§6) and the tokens (§5).

## 10. The maintainer's answers (2026-11-30)

- **Q1, the name:** `drawer`, a boolean on `<MagicPill>`. **Yes.**
- **Q2, the touchscreen gesture:** **all three**, through `drawerOpenOn: "swipe" | "tap" | "press"`, **`"swipe"` by default** (§2, §3).
- **Q3, the hover delay:** **its own token, `--mp-drawer-delay`, `150ms` by default.** An app that prefers the orbitals' `300ms` sets the token: "that's the beauty of tokens".
- **Q4, opening it from code:** `pill(id).drawer(true)` / `drawer(false)`. **Yes, in PR 1.**
- **Q5, the docs' own sidebar:** **a drawer on narrow screens**, where the sidebar is cramped and hard to use today, **and** a section on the Navbar page. On wide screens it stays as it is (labels on hover, item by item). The demo decides "narrow" with a media query (`matchMedia`) and passes `drawer` accordingly.
- **Q6, choosing a page:** **closes it by default, with a prop to keep it open:** `drawerCloseOnChoose` (`true` by default).

**A note for a later beta (the maintainer):** setting things by display size. Tokens already can, since they're CSS custom properties: a media or container query sets them (`@media (width < 40rem) { :root { --mp-drawer-delay: 0ms } }`). Props can't (`drawer`, `labels`, `placement`…): today the app reads a media query itself, as the docs will for Q5. Worth a look later: a documented recipe, a small hook, or props that take breakpoints.

## 11. Also seen in the lab: vertical text

A horizontal pill under `writing-mode: vertical-rl` (set by the page, not the library) becomes a column whose labels read top to bottom, as in a Japanese manga reader. It needed no change to the library, since its stylesheet uses logical properties. Worth a prototype with the manga app demo (9.5's vertical layouts), to see what, if anything, is missing. **The maintainer wants it shown in the demo** (2026-11-30), with **right-to-left text** as well (`dir="rtl"`, which the placements and `--mp-align` already follow), to show how easily the pill fits less common layouts.
