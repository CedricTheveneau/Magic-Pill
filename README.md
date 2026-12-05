# Magic Pill
Let it empower you.

> **9.0.0 is the first stable release of Magic Pill**; earlier versions are deprecated. Upgrading from 8.x? Read the [migration guide](./MIGRATING.md). 8.x is documented in the [8.1.0 README](https://github.com/CedricTheveneau/Magic-Pill/tree/v8.1.0#readme).

**[Try it on the live demo](https://cedrictheveneau.github.io/Magic-Pill/)**: the playground, the templates, the building blocks, and [the docs](https://cedrictheveneau.github.io/Magic-Pill/docs/) with live examples.

## Badges
![npm version](https://img.shields.io/npm/v/magic-pill?color=blue)
[![npm downloads](https://img.shields.io/npm/dm/magic-pill?color=green)](https://npm-stat.com/charts.html?package=magic-pill)
[![DeepScan grade](https://deepscan.io/api/teams/23515/projects/28307/branches/911491/badge/grade.svg)](https://deepscan.io/dashboard#view=project&tid=23515&pid=28307&bid=911491)
[![Known Vulnerabilities](https://snyk.io/test/github/CedricTheveneau/Magic-Pill/badge.svg)](https://snyk.io/test/github/CedricTheveneau/Magic-Pill)
[![Socket Badge](https://badge.socket.dev/npm/package/magic-pill/latest)](https://badge.socket.dev/npm/package/magic-pill/latest)
[![quick start, gzipped](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FCedricTheveneau%2FMagic-Pill%2Fmain%2F.github%2Fbadges%2Fsize.json)](https://github.com/CedricTheveneau/Magic-Pill/blob/main/scripts/size.mjs)

## Introduction
Magic Pill is **a design primitive, not just a notification library.** At its core is *the pill*: a dark, fully rounded, elevated container with a strong design language, and you can put anything inside it.

On top of it come ready-made **templates** (a notification, a navbar, a form panel) and a **controller** you can call from anywhere: `pill().notify(...)`. Use one pill as a discreet assistant at the bottom of the page, or several pills together (a sidebar, a navbar, a modal) to build a whole interface.

## Features
 - [X] Two lines to get started: mount `<MagicPill />`, then call `pill().notify(...)` from anywhere, even outside React
 - [X] A notification queue on top of a **base layer** (e.g. a navbar): notifications take the pill over, then hand it back
 - [X] Several named pills on one page, at any edge or corner, inline, or as a modal; pills that share a spot line up instead of overlapping
 - [X] Anything inside: messages, icons and panels are React content; build your own templates from the same parts
 - [X] Shape-changing animations (circle ↔ pill ↔ panel) at the pill's real size, notifications that slide into each other, a pill that travels when its placement changes, all respecting reduced motion
 - [X] Notifications laid out the way the pill is: in one row, in rows, and in a sidebar as cards or as a flag out of its edge
 - [X] **Beta:** the Electron, a small round pill that splits out of the main one to keep a background activity (a timer, an upload) in reach anywhere in the app, with its quick actions fanned out around it; and the page's own actions next to the pill (optional)
 - [X] Forms: fields on native controls, in a panel or in the pill, validated by the browser, and a calendar (optional)
 - [X] Themes (optional): glass and Liquid Glass, with refraction, a pointer light and adaptive tinting, or a theme of your own from the tokens
 - [X] Accessible: screen reader announcements, keyboard focus pauses the countdown, focus handling for panels and modals
 - [X] Works in any React 18+ app, including React Server Components (Next.js App Router), with any router
 - [X] Styles you can override without `!important`, design tokens, no fonts loaded behind your back
 - [X] Tiny: the quick start adds about **22 kB gzipped** to your app (17.4 kB of JavaScript + 4.6 kB of CSS, minified by your bundler), checked in CI; the Electron's optional entry about 20 kB more. Unused parts are tree-shaken.
 - [X] Written in TypeScript, zero runtime dependencies

## Installation
```bash
npm install magic-pill
```

### Requirements
- **React and React DOM 18 or later** (peer dependencies).
- **Next.js is optional**: Magic Pill works in any React app (Vite, React Router, Remix…).
- **TypeScript is optional**: the type definitions ship with the package.
- Browsers from 2023 onwards (the stylesheet uses CSS nesting and cascade layers).

> **No CDN build:** Magic Pill is published for bundlers (Next.js, Vite, webpack…) as ES modules and CommonJS. It has no UMD build, so it can't be loaded with a plain `<script>` tag yet.

## Quick start
**1. Import the stylesheet and mount the pill once**, e.g. in your root layout:
```tsx
// app/layout.tsx (Next.js App Router: this can stay a Server Component)
import "magic-pill/styles.css";
import { MagicPill } from "magic-pill";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <MagicPill />
      </body>
    </html>
  );
}
```

**2. Notify from anywhere** in your client code: an event handler, a store, a fetch callback…
```tsx
import { pill, CheckIcon } from "magic-pill";

pill().notify({ icon: <CheckIcon />, message: "Saved!", variant: "success" });
```

That's it. The pill pops in at the bottom of the page, stays for 5 seconds, then goes away.

> **Icons:** the examples use the built-in icons (`CheckIcon`…), which are **deprecated**: they still work, and go in the next major version. Any icon works instead, from your own SVGs to Lucide or Font Awesome: see [Icons](#icons).

### Fonts
Magic Pill loads no fonts: it uses your page's fonts. For the signature look, an italic serif for messages (**Overlock**) and a bold sans for action labels (**Lexend**), point the two font tokens at them.

With `next/font`, the `variable` option sets the tokens directly:
```tsx
// app/layout.tsx
import { Lexend, Overlock } from "next/font/google";

const overlock = Overlock({ subsets: ["latin"], style: "italic", weight: ["400", "700", "900"], variable: "--mp-font-text" });
const lexend = Lexend({ subsets: ["latin"], weight: "700", variable: "--mp-font-accent" });

// <html lang="en" className={`${overlock.variable} ${lexend.variable}`}>
```

Without Next.js, load the fonts however you like (self-hosted is best for privacy), then set the tokens:
```css
:root {
  --mp-font-text: "Overlock", serif;
  --mp-font-accent: "Lexend", sans-serif;
}
```

## Notifications
```tsx
import { pill, CheckIcon, UndoIcon } from "magic-pill";

const id = pill().notify({
  variant: "success",
  icon: <CheckIcon />,
  message: "Item successfully removed from cart!",
  action: { icon: <UndoIcon />, label: "Undo", onClick: restoreItem },
  duration: 8000,
});
```

| Option | Type | Notes |
|---|---|---|
| `message` | `ReactNode` | Required (unless you use `render`). Any content, e.g. `<>Total: <strong>768.99$</strong></>`. Never parsed as HTML. |
| `icon` | `ReactNode` | The leading icon, followed by the divider. |
| `action` | `{ icon?, label, onClick }` or `{ icon?, label, href }`, plus `expanded?` | The round button. Its label shows on hover and focus, or all the time with `expanded: true` (phones don't hover). Clicking it dismisses the notification; call `event.preventDefault()` in `onClick` to keep it open. |
| `panel` | `{ title?, titleAction?, content, footer?, trigger?, closeLabel?, closeExpanded? }` | A "Learn more" action that grows the pill into a panel. `trigger` defaults to `{ icon: <PlusIcon />, label: "Learn more" }` and takes `expanded` too, `closeLabel` to `"Close"`: like the other labels, it shows on hover and focus, or all the time with `closeExpanded`. `titleAction` and `footer`: see [the panel](#the-primitive). |
| `variant` | `"neutral"` · `"success"` · `"danger"` · any string | Defaults to the host's variant. |
| `duration` | `number` (ms) | Defaults to the host's (5000). `Infinity` keeps it until dismissed. |
| `layout` | `"pill"` · `"rows"` · `"card"` · `"flag"` | Defaults to the host's `notificationLayout`. `"rows"` puts the actions under the message when they need the room: when the message wraps, or with an action and a panel. Under it, they're centred in the pill (`--mp-rows-actions-align` lines them up at the `start` or the `end` instead), and the pill is as wide as the message's longest line. `"card"`, in a sidebar: a column of the sidebar's width (at least `--mp-card-width`, `12.5rem`), the icon on top, the actions full width with their labels; a horizontal host shows it in one row. `"flag"`, in a `left` or `right` sidebar with a base layer: a pill of its own out of the sidebar's edge, while the sidebar stays (see below). |
| `at` | `string` | `"flag"` only: the `href` of the navbar item it's about, to come out next to it (matched as the navbar matches the current page). Default: the middle of the sidebar. |
| `id` | `string` | Notifying again with the same id updates the notification in place. |
| `announce` | `string` · `false` | What screen readers hear. Defaults to the message's text. |
| `onDismiss` | `(id, reason) => void` | `reason` is `"timeout"`, `"action"`, `"dismissed"` or `"cleared"`. |
| `render` | `({ id, dismiss }) => ReactNode` | Your own content instead of the template, with the same queue, timing and animation. See [Your own templates](#your-own-templates). |

**How it behaves:**
- Notifications queue up and show one at a time, first in, first out.
- The countdown starts once the pill is fully shown. It pauses while the pill is hovered, holds keyboard focus or has its panel open, or while the browser tab is hidden, and it starts again from the full duration afterwards.
- Calls made before `<MagicPill>` mounts are kept, and shown once it mounts.
- `pill()` is for client code. Called on the server, it does nothing (it warns in development), so visitors never see each other's notifications.

**The controller:**
```ts
const id = pill().notify({ message: "Saving…", duration: Infinity });
pill().update(id, { message: "Saved", variant: "success", duration: 3000 }); // in place, countdown restarts
pill().dismiss(id); // or pill().dismiss() for the visible one
pill().clear();     // empty the queue
```

**More examples**, the templates from the design:
```tsx
// A question: the action is an answer
pill().notify({ icon: <HelpIcon />, message: "Do you need some help?", action: { icon: <CheckIcon />, label: "Yes", onClick: openHelp } });

// Live data, and a link (rendered with your router's link component, see below)
pill().notify({
  icon: <InfoIcon />,
  message: <>Your current cart total is: <strong>{total}$</strong></>,
  action: { icon: <CheckIcon />, label: "Checkout", href: "/checkout" },
});

// A promotion that stays open while it works
pill().notify({
  icon: <CouponIcon />,
  message: "Interested in 10% off your next purchase?",
  action: {
    icon: <ArrowIcon />,
    label: "Activate the promo code",
    onClick: (event) => {
      event.preventDefault();
      activatePromo().then(() => pill().dismiss());
    },
  },
});

// An expandable panel
pill().notify({
  icon: <InfoIcon />,
  message: "Discover the powers Magic Pill gives you!",
  panel: { title: "Discover the powers Magic Pill gives you!", content: <p>Anything can go in a panel.</p> },
  duration: Infinity,
});
```

## The host: `<MagicPill>`
`<MagicPill>` is a pill plus its queue. It takes every [`<Pill>` prop](#the-primitive) except `presence`, and adds:

| Prop | Default | Notes |
|---|---|---|
| `name` | `"main"` | Which `pill(name)` controls it. Mount one host per name. |
| `children` | none | The **base layer**: shown whenever no notification is. Without it, the pill hides between notifications. |
| `scene` | none | A name for what the base layer shows: when it changes, the pill goes from one to the other (through the circle, or sliding with `swap="always"`) instead of jumping. |
| `duration` | `5000` | Default display time for notifications. |
| `idle` | `"hidden"` | With no base layer and nothing queued: `"hidden"`, or `"rest"` for a small resting circle showing `idleIcon`. |
| `idleIcon` | none | The icon of the resting circle. |
| `notificationLayout` | `"pill"` | How notifications are laid out: in one row, `"rows"` (the actions under the message when they need the room), or, in a sidebar, `"card"` or `"flag"` (see `layout` above). A notification's own `layout` wins. |
| `swap` | `"queue"` | Where new content slides into the open pill (out through the top, in from the bottom, the other way round for a top pill) instead of closing it to a circle and growing back: `"queue"` between notifications, `"always"` also between the base layer and notifications, `"never"` nowhere. |
| `linkComponent` | `<a>` | Renders notification actions that have an `href`, e.g. Next's `Link`. |
| `classNames` | none | Classes for the notification's parts: `icon`, `divider`, `message`, `actions`, `action`, `panel`. |
| `placement` | `"bottom"` | See [placements](#the-primitive). |

### A navbar as the base layer
Notifications take the pill over, then it goes back to the navbar. The navbar works with any router: give it the current `pathname` and your link component.

```tsx
// app/app-pill.tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MagicPill, PillNavbar, BoxIcon, DocumentIcon, MailIcon } from "magic-pill";

const items = [
  { href: "/", label: "Home", icon: <BoxIcon /> },
  { href: "/blog", label: "Blog", icon: <DocumentIcon /> },
  { href: "/contact", label: "Contact", icon: <MailIcon /> },
];

export function AppPill() {
  return (
    <MagicPill linkComponent={Link}>
      <PillNavbar items={items} pathname={usePathname()} linkComponent={Link} />
    </MagicPill>
  );
}
```

- **Matching:** an item is active on its own path and below it, on whole segments: `/blog` is active on `/blog/my-post`, not on `/blogroll`. `/` is only active on `/`. When several items match, the longest `href` wins. Override with `match: "exact"` or `match: (pathname) => boolean`.
- **Items can be actions**, or open a panel of the same pill: `{ onClick, label, icon }` and `{ panel: "settings", label, icon }`, with `expanded: true` to always show their label. The panels sit next to the navbar:

```tsx
<MagicPill>
  <PillNavbar
    items={[
      { href: "/", label: "Home", icon: <BoxIcon /> },
      { onClick: skipSession, label: "Skip session", icon: <ArrowIcon />, expanded: true },
      { panel: "settings", label: "Timer settings", icon: <InfoIcon /> },
    ]}
  />
  <PillPanel name="settings" title="Timer settings">…</PillPanel>
</MagicPill>
```

- **The active link** shows its label and gets `aria-current="page"`. `labels` says which labels show at rest: `"auto"` (the default) shows the current page's while the pill has room for it, and folds it when it doesn't (next to an electron on a phone, or on a very narrow screen, where the pill used to cut its last items off); `"current"` always shows it; `"closed"` shows none. An item pointed at or focused shows its label in every case. A folded navbar has `data-folded`. Too long for its pill even then (many items on a narrow phone, a sidebar on a short screen), it scrolls inside it, and where the browser has scroll-driven animations, the ends that hide some fade out.
- **Without `pathname`**, the navbar reads `window.location.pathname` after mounting and on back/forward navigation. That misses client-side navigations, so pass `pathname` when you use a client-side router.
- **On a narrow screen**, when there's no room for the current page's label and the one you point at (or focus), the current one folds meanwhile. A label that still has no room ends with an ellipsis.
- **`aria-label`** defaults to `"Main"`.

**React Router:** its `Link` takes `to` instead of `href`. Wrap it once:
```tsx
import { forwardRef, type AnchorHTMLAttributes } from "react";
import { Link, useLocation } from "react-router";
import type { LinkComponent } from "magic-pill";

export const RouterLink: LinkComponent = forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }>(
  function RouterLink({ href, ...props }, ref) {
    return <Link to={href} {...props} ref={ref} />;
  },
);

// <PillNavbar items={items} pathname={useLocation().pathname} linkComponent={RouterLink} />
```

### Several pills
Give each host a name, and target it with `pill(name)`:
```tsx
<MagicPill name="sidebar" placement="left">
  <PillNavbar items={items} pathname={pathname} linkComponent={Link} />
</MagicPill>
<MagicPill name="assistant" placement="bottom-end" idle="rest" idleIcon={<HelpIcon />} />
```
```ts
pill("sidebar").notify({ message: "3 new posts" });
pill("assistant").notify({ icon: <HelpIcon />, message: "Need a hand?", duration: Infinity });
```
A sidebar's notifications are pills like the others: it turns horizontal for them while it's a circle, and back once they're gone. Between its base layer and a notification it goes through the circle, even with `swap="always"`, unless the notification is in `rows` (it slides, turning as it goes) or a `card`: a card stays in the sidebar's column, and slides like any other content.

**A flag** (`notificationLayout="flag"`, `left`/`right` sidebars) leaves the sidebar where it is, usable: the notification comes out of its edge as a pill of its own (`[data-layout="flag"]`), next to the section it's about (`at`), and goes back into it. Pointing at it or focusing it pauses it; the next one slides in it, and it moves to its own section. Its panel opens beside the sidebar, in the middle of the screen. It comes out of the sidebar's edge as a droplet, as an electron does (drawn out small on a neck, growing to its size as it comes free, then showing its content), and goes back into it the same way played backwards: `--mp-duration-split` and `--mp-duration-join` time it, `--mp-ease-split` can pick another curve (`bouncy`, `pop`, `smooth` or any CSS easing), `--mp-goo` how sticky it is (`0`: no neck), `--mp-electron-start` the size it starts at.

## The Electron (beta)
A small round pill that splits out of the host to keep a background activity in reach while the person goes elsewhere in the app: a timer, a call, an upload. It's tucked into the pill on the page that started it, and comes out as a droplet (with the goo, like a sidebar's flag) anywhere else; a tap goes back to that page. **Beta** since 9.4.0: its API may still change in a minor version.

It's optional: import `satellites` and give it to the host, with the current path.

```tsx
"use client";
import { MagicPill, PillNavbar } from "magic-pill";
import { satellites } from "magic-pill/satellites";

<MagicPill pathname={pathname} satellites={satellites} linkComponent={Link}>
  <PillNavbar items={items} pathname={pathname} linkComponent={Link} />
</MagicPill>
```

```ts
// Anywhere in the app
const id = pill().electron({ label: "Focus timer", value: "25:00", valueText: "25 minutes left", progress: 0 });
pill().updateElectron(id, { value: "24:59", progress: 1 / 1500 }); // every second
pill().endElectron(id); // it goes back into the pill
```

| Option | Type | Notes |
|---|---|---|
| `label` | `string` | Required: its accessible name ("Focus timer"). |
| `value` / `valueText` | `string` | A short live text ("4:34", "64%"), and what screen readers read for it ("5 minutes left", default: `value`). Round `valueText`, so the name doesn't change every second. |
| `progress` | `number` (0 to 1) | Draws a progress ring around its content (`PillProgress`, which you can use in any pill). |
| `icon` | `ReactNode` | With `progress` and no `value`, it sits inside the ring. |
| `render` | `() => ReactNode` | Your own content instead of the ring, the value and the icon. |
| `href` | `string` | Where a tap goes back to (with the host's `linkComponent`). Default: the path it was started on. |
| `onClick` | `(event) => void` | Instead of going back: a button. |
| `hideOnOrigin` | `boolean` | Tucked into the pill while the current path is its `href` (or a page under it). Default `true`. |
| `variant` | as a pill's | Default: the host's. |
| `ending` | `"join"` · `"pop"` | How it leaves when it ends: back into the pill, or scaling out like any pill. Default: the host's `electronEnding` (`"join"`). |
| `announce` | `string` | Said once by screen readers whenever it changes, for a milestone ("Break time"). Its value is never announced on its own. |
| `orbitals` | `{ icon, label, onClick?, href?, id? }[]` | Its quick actions, fanned out around it (see below). |
| `backLabel` | `string` | With `orbitalsOpenOn="tap"`: the label of the first orbital, which goes back. Default `"Back"`. |
| `id` | `string` | Starting an electron with an id that's there updates it in place. |

| Host prop | Default | Notes |
|---|---|---|
| `satellites` | none | `satellites` from `magic-pill/satellites`. Without it, `pill().electron()` warns in development and shows nothing. |
| `pathname` | none | The current path, as for the navbar: an electron tucks in on its page. |
| `electronSide` | `"after"` | `"after"` (further along the edge), `"before"`, or `"beside"` (one row towards the page: above a bottom pill, next to a sidebar). |
| `electronLine` | `"along"` | Several electrons line up `"along"` the pill or stack `"across"` it. |
| `keepElectronsOut` | `false` | They tuck in while a notification has the pill (and come back once it has its base layer again); `true` keeps them out. |
| `electronEnding` | `"join"` | `"join"` or `"pop"`. |
| `arrange` | `"gather"` | `"gather"`: the pill and its electrons are centred as a group (or at the edge, for a `-start` or `-end` placement). `"spread"`: the pill stays where it is, the electrons go to the screen's edge (under the thumb on a tablet). |
| `orbitalsOpenOn` | `"press-hover"` | What opens an electron's orbitals: a long press, or hovering it with a mouse; `"press"`, a long press only; `"tap"`, a tap, with a first orbital going back. |
| `orbitalLabels` | `true` | The orbital under the finger, the pointer or the focus shows its label next to it, in a small pill of the electron's look (its theme and colours). |
| `orbitalsStayOpen` | `true` | They stay open after one of them runs (Pause becomes Resume in place). |
| `orbitalsMore` | `"peek"` | How a wheel of orbitals says there are more past its ends: the next one peeks out faintly where there's room; `"dots"`, small dots by the end orbital instead, one per orbital past it (up to three); `"count"`, a small pill there with how many, which turns the wheel a page that way when pressed. |

**Orbitals** are an electron's quick actions, small round pills that bud out of its centre with the goo, one after the other, and fold back into it (quicker, the other way round):

```ts
pill().electron({
  label: "Focus timer",
  value: "4:34",
  orbitals: [
    { icon: <PlusIcon />, label: "+1 min", onClick: addMinute },
    { icon: <PauseIcon />, label: "Pause", onClick: pause },
    { icon: <SkipIcon />, label: "Skip to the break", onClick: skip },
  ],
});
```

- A long press opens them. Keep pressing, slide to one (it's picked by its angle from the electron) and release to run it; released on none, they stay open until a tap away. While they're open, a press slides onto one at once. With a mouse, hovering opens them too, and they close once the pointer leaves them; on their way back in, they're out of reach.
- They fan out on an arc away from the screen's edge, clear of the pill, the other electrons, the page's actions and the screen's edges, moving out a little if they must. **When they don't all fit, they're a wheel:** the arc shows what fits and turns to show the others, with the mouse wheel, a drag along it, or the arrow keys (it brings the focused one into view). On a touchscreen, a finger turns it from anywhere on its track, between the orbitals and a little outside them too, and the page doesn't scroll under it; a tap on the track, off the orbitals, closes them. One past an end fades out (it peeks out faintly where its spot is clear). A wheel stays open until a tap away or Escape. `--mp-orbital-size` (an action's size), `--mp-orbital-distance` (`0.875rem`), `--mp-orbital-spread` (`auto`, or an angle such as `120deg`), `--mp-orbital-stagger` (`30ms`), `--mp-hover-delay` (`300ms`) and `--mp-long-press` (`450ms`) tune them.
- The keyboard opens them with the arrow pointing away from the edge, Shift+F10 or the context-menu key, and goes round them with the arrows, Home and End; Escape closes them and gives the focus back. An ARIA menu named after the electron.

**How it behaves:**
- **Short of room** (the pill and its electrons wider than the screen), a navbar folds its labels first (`labels="auto"`, its default); if they still don't fit, the last ones go beside the pill, one row towards the page, like the ladder. There they make a row of their own, clear of each other and on the screen, wrapping into a further row as a last resort.
- It comes out of the pill as a droplet, drawn out small on the goo's neck, growing to its size as it comes free, then showing its content, and goes back into it the same way played backwards, drawing itself the whole way (its glass too), on the split's tokens (`--mp-duration-split`, `--mp-duration-join`, `--mp-ease-split`, `--mp-goo`, `--mp-electron-start`, see [Styling](#styling)); `--mp-electron-gap` (`--mp-gap` by default) keeps it apart from the pill. With reduced motion, it fades.
- While a notification has the pill (or it travels to another placement), it goes into the pill's centre as the pill closes to a circle, and comes out once the pill has grown back. Changing sides or rows, it goes back in, the pill waiting until it is, then comes out at its new spot as the pill moves. Two satellites passing each other melt together as they meet.
- It's a link (or a button, or an image for neither) named after its `label` and `valueText`, with its own focus ring.

### The page's actions (beta)
The design's wide atom: one or more actions for the current page, next to the pill. A page sets them while it's mounted, and they go with it:

```tsx
"use client";
import { usePillActions } from "magic-pill/satellites";

const ACTIONS = [
  { icon: <PenIcon />, label: "Write", onClick: compose },
  { icon: <CheckIcon />, label: "Mark all as read", href: "/inbox/read" },
];

export function InboxPage() {
  usePillActions(ACTIONS); // a stable array: a constant, or useMemo
  return …;
}
```

`pill().setActions(items)` does the same from anywhere (`null` or none: they go). Each one is `{ icon, label, onClick?, href?, expanded?, id? }`, shown like the pill's own actions: the label on hover and focus, or all the time with `expanded`.

| Host prop | Default | Notes |
|---|---|---|
| `actionsStyle` | `"detached"` | `"detached"`: a pill of their own, which comes out of the host with the goo and goes back into it when the page has none (or while a notification has the pill). `"inside"`: in the pill itself, after a divider, opening out of nothing as they come and folding away before they go. Changing it, their own pill goes back into the host before they open in it; the other way, they fold away in the pill before their own pill comes out of it. |
| `actionsSide` | `"start"` | `"start"` or `"end"` (following the text direction: under the thumb you want), or `"beside"` (one row towards the page). |
| `actionsOrientation` | `"auto"` | `"auto"`: like the pill, turning across it when they'd leave the pill too little room (a column next to a bottom pill), in its row or in the row beside it; decided again once a resize settles. `"horizontal"` or `"vertical"`, always. Turning, they close to a circle where they are and open again the other way, as the pill does when it changes placement. |
| `actionsWheel` | `true` in the pill, `false` in a pill of their own | Short of room, they show what fits (two at least in the pill's row) and the others turn in, like the orbitals' wheel: a mouse wheel, a drag, a swipe or the arrow keys, each one snapping into place, the ends that hide some fading out. Instead of turning across. In the pill (`"inside"`), the cut starts at the divider, and the navbar keeps its room first: `false` there shows them all. |
| `nearestToPill` | `"actions"` | On a side they share, the page's actions are nearer the pill, or `"electrons"` are. |
| `avoidPills` | `true` | The satellites keep clear of the other pills on the screen (a sidebar, a help pill): over one, the actions go to the other side, then turn across, then (with `actionsWheel`) show fewer; the layout that covers them least when none is clear. An electron's orbitals turn away from them too (a wheel shows what fits clear of them). `false`: they go where the props say. |
| `actionsLabel` | `"Page actions"` | Their accessible name. |

Short of room, the actions turn across first (`"auto"`, or show what fits with `actionsWheel`), then the farthest ones go beside the pill: the last electrons, then the first electron and the actions, the nearer of them last. They slide with the group as it changes (gathered or spread, another one coming or going).

They go into the host and come out of it as a circle: their icons fade, they close to a circle at the pill's level (a column beside a bottom pill closes down to it), then the circle goes in. Leaving their page, the pill waits for them before it takes the next page's shape; a panel with no room for them beside it waits for them before it opens. Coming out, a circle opens to their pill, then their icons show. Changing sides, they go in and come out on the other side the same way; in the pill, they fold away on one side before they open on the other.

## The primitive
Everything above is built from `<Pill>` and its parts, and you can use them directly. A `<Pill>` you write yourself isn't connected to `pill()`: you control it with props.

```tsx
import { Pill, PillActions, PillAction, PhoneIcon, MailIcon, DocumentIcon } from "magic-pill";

// The toolbox from the design: only actions
<Pill placement="bottom" aria-label="Contact us">
  <PillActions>
    <PillAction icon={<PhoneIcon />} label="Call us" href="tel:+33100000000" />
    <PillAction icon={<MailIcon />} label="Send an email" href="mailto:hello@example.com" />
    <PillAction icon={<DocumentIcon />} label="Ask for a quotation" href="/quote" linkComponent={Link} />
  </PillActions>
</Pill>
```

| `<Pill>` prop | Values | Default |
|---|---|---|
| `placement` | `"inline"` (in the page flow), `"top"`, `"bottom"`, `"left"`, `"right"`, `"top-start"`, `"top-end"`, `"bottom-start"`, `"bottom-end"` (fixed; `start`/`end` follow the text direction), `"overlay"` (a modal `<dialog>`). Change it and the pill travels to its new place (e.g. with the scroll, or for a guided tour), through the circle (see `moveThroughCircle`), except to or from `"overlay"`. | `"inline"` |
| `presence` / `defaultPresence` / `onPresenceChange` | `"hidden"`, `"rest"` (a circle with the icon only), `"compact"`, `"expanded"` (every action label shown), `"panel"` | `"compact"` |
| `closeOnBackdropClick` | `boolean`, for the `"overlay"` placement: a click outside the modal does what Escape does (closes its panel if it's open, the modal otherwise). Call `event.preventDefault()` in your `onClick` to keep it open | `false` |
| `backdrop` | `"plain"`, `"glow"`, or any string, for the `"overlay"` placement: what's behind the modal (see below) | `"plain"` |
| `ladder` | `boolean`, for the fixed placements: pills with the same placement line up like the rungs of a ladder (see below). `false` leaves this one out: it stays in its spot and the others ignore it | `true` |
| `moveThroughCircle` | `boolean`, for the fixed placements: when the placement (or the orientation) changes, the pill closes to a circle where it is, the circle travels, and the pill opens at its new place, so its content never jumps on the way (from the bottom to a side, it turns vertical inside the circle). `false` travels at full size. At once with reduced motion | `true` |
| `scene` / `sceneChange` | A name for what the pill shows: when it changes, the pill goes from one content to the other instead of jumping (see below). `"circle"`, `"slide"` or `"none"` | none / `"circle"` |
| `orientation` | `"horizontal"`, `"vertical"` | `"vertical"` for `left`/`right` |
| `variant` | `"neutral"`, `"success"`, `"danger"`, or any string (see [Styling](#styling)) | `"neutral"` |
| `theme` | `"plain"`, `"glass"`, `"liquid"`, or any string (see [Themes](#themes)). The variant picks the colour, the theme the material | `"plain"` |
| `unstyled` | `boolean`: keep the behaviour, drop the look | `false` |

Any other prop (`className`, `aria-label`, `ref`…) goes to the element.

**The parts:**
- `PillIcon`: the leading icon. Decorative unless you give it a `label`.
- `PillDivider`: the thin line after the icon.
- `PillMessage`: the message, in the italic serif.
- `PillProgress`: a progress ring around a value or an icon, in the text colour (`--mp-progress-size`, `--mp-progress-width`).
- `PillActions` and `PillAction`: round buttons. `label` is required: it's the accessible name, and it shows on hover, on focus, with `expanded`, or at the `expanded` level. A `PillAction` is a `<button>` with `onClick`, or a link with `href` (through `linkComponent` if you pass one).
- `PillPanel` and `PillPanelTrigger`: content shown at the `panel` level, and the action that opens it. The panel takes the focus when it opens, closes on Escape or with its close button (`closeLabel`, `closeIcon`, and `closeExpanded` to always show the label), and gives the focus back to the trigger. `titleAction` goes at the end of the title's row and `footer` before the close button, which is then quieter (an outline, `--mp-close`). **Several panels in one pill:** give each a `name`, and its trigger the same `panel`.

**Scenes:** when what a pill shows changes altogether, name it. The pill closes to a circle on the old content and opens on the new one, as a host does between its navbar and a notification; `sceneChange="slide"` slides one out and the other in, as between two notifications. The colour follows, each scene starts anew, and a focus that leaves with the old content goes to the pill. At once with reduced motion.
```tsx
<Pill scene={isIn ? "done" : "form"} variant={isIn ? "success" : "neutral"}>
  {isIn ? <PillMessage>You're in!</PillMessage> : <PillForm onSend={subscribe}>…</PillForm>}
</Pill>
```

**Pills in the same spot:** pills with the same fixed `placement` make room for each other, `<MagicPill>` hosts included. The first one set up keeps its spot, and the next ones line up after it: below it at the top of the screen, above it at the bottom, further in from the edge on the `left` and `right`. Each one keeps its own `--mp-gap` from the one before it.
- When a pill hides or unmounts, the ones after it take its place. A hidden pill keeps its turn, and takes its spot back when it shows again; one that unmounts comes back last.
- An open panel covers the other pills instead of pushing them.
- The order is the one the pills mount in. For a layout's pill to stay ahead of its pages' pills, render it before them.

**A modal:** `placement="overlay"` renders a native modal `<dialog>`, which brings a focus trap, Escape and an inert page with it. It pops in and scales out like any other pill, while its backdrop fades in and out: the dialog closes, and gives the focus back, once the exit has played. Add `closeOnBackdropClick` to also close it with a click outside (off by default, so a confirmation isn't dismissed by accident).
```tsx
<Pill placement="overlay" variant="danger" presence={open ? "compact" : "hidden"} onPresenceChange={(p) => setOpen(p !== "hidden")}>
  <PillMessage>Delete this item?</PillMessage>
  <PillActions>
    <PillAction icon={<CheckIcon />} label="Delete" expanded onClick={confirmDelete} />
    <PillAction icon={<CloseIcon />} label="Cancel" onClick={() => setOpen(false)} />
  </PillActions>
</Pill>
```

Its backdrop is `--mp-backdrop`: a colour, or any CSS background. `--mp-backdrop-blur: 10px` also blurs the page. `backdrop="glow"` adds two soft lights drifting over them: import `magic-pill/themes.css`, and set `--mp-glow-1`, `--mp-glow-2` (their colours) and `--mp-glow-duration` (a full turn, `14s`). They stand still with reduced motion. Any other string is written to `data-backdrop`, for a backdrop of your own: `[data-mp="pill"][data-backdrop="dots"]::backdrop { … }`.

### Your own templates
Templates are plain arrangements of the parts, so yours work the same way. `usePill()` gives a part access to its pill (`presence`, `setPresence`, `openPanel(name?)`, `closePanel()`, `placement`, `orientation`, `variant`). Inside a `<MagicPill>`, the `render` option puts your arrangement in the queue:

```tsx
pill().notify({
  announce: "Incoming call from Alex",
  duration: Infinity,
  render: ({ dismiss }) => (
    <>
      <PillIcon><PhoneIcon /></PillIcon>
      <PillDivider />
      <PillMessage>Alex is calling</PillMessage>
      <PillActions>
        <PillAction icon={<CheckIcon />} label="Answer" onClick={() => { answer(); dismiss(); }} />
        <PillAction icon={<CloseIcon />} label="Decline" onClick={dismiss} />
      </PillActions>
    </>
  ),
});
```

### React Server Components
- The parts, `PillAction`, `PillNotification`, the icons and `pill()` have no `"use client"`. A Server Component can render them (and pass `linkComponent={Link}`) without shipping them to the browser.
- `Pill`, `MagicPill`, `PillPanel`, `PillPanelTrigger`, `PillNavbar`, `PillOptics`, the fields, `PillForm`, `PillSubmit`, `PillFormPanel`, `usePill` and `usePillQueue` are for the client. You can still render them from a Server Component.
- Call `pill()` from client code: event handlers, effects, client-side stores.

### Headless: `usePillQueue`
To build your own display on the same store: `const { current, queued } = usePillQueue("main");`.

## Forms
Fields for a panel, or for the pill itself, on native controls: phones keep their keyboards and date pickers, and autofill, `FormData` and form libraries work as usual. Their look comes in a third stylesheet, so other apps don't load it:

```tsx
import "magic-pill/styles.css";
import "magic-pill/forms.css"; // in any order

<MagicPill>
  <PillNavbar items={[{ href: "/", label: "Home", icon: <BoxIcon /> }, { panel: "contact", label: "Write to us", icon: <MailIcon /> }]} />
  <PillFormPanel name="contact" title="Write to us" submitLabel="Send" onSubmit={send}>
    <PillInput name="email" label="Email" type="email" required />
    <PillSelect name="about" label="About" options={["An order", "A return", "Something else"]} />
    <PillTextarea name="message" label="Message" required maxLength={400} />
  </PillFormPanel>
</MagicPill>;

async function send(data: FormData) {
  await api.send(Object.fromEntries(data)); // the panel waits, then closes; if this throws, it stays open and says why
  pill().notify({ message: "Sent", variant: "success" });
}
```

**`<PillFormPanel>`** is a `<PillPanel>` that is a form. It takes the panel's `name`, `title`, `titleAction`, `closeLabel`, `closeIcon` and `closeExpanded`, the form's `look`, `layout`, `errors` and `disabled`, and:

| Prop | |
|---|---|
| `onSubmit(data, event)` | Called once every field is valid. The panel closes after it, unless it returns `false`. While the promise it returns is pending, the fields wait; if it's rejected, the panel stays open, keeps what was typed and shows the error's message |
| `submitLabel` / `submitIcon` | The main action. Without a label there's none: for settings that apply at once |
| `busyLabel` / `busyInterval` | Its label while it waits: one, or several that follow one another (every 2500 ms; the last one stays). Default "Just a moment…" |
| `resetLabel` | An action in the title's row that resets the fields |
| `errorLabel` | Shown when the error has no message. Default "Something went wrong." |

**The fields.** Any other prop goes to the native control (`name`, `value`, `defaultValue`, `required`, `onChange`, `ref`…).

| Component | |
|---|---|
| `PillInput` | `type`: `text`, `email`, `password` (with a button that shows it), `search`, `tel`, `url`, `number`, `date`, `time`, `datetime-local`, `month`, `week`. Also `icon`, `suffix` (`"kg"`), `suggestions` (a list), `revealLabel` |
| `PillTextarea` | Grows with its text, and counts it with `maxLength` |
| `PillSelect` | `options`: strings, `{ value, label, disabled? }`, or groups (`{ label, options }`). `placeholder`, `icon`, and `layout="inline"` for a chip at the end of the row |
| `PillSlider` | A range, with its value at the end of the label's line: `format={(v) => `${v} min`}` |
| `PillSwitch` | On or off, at once |
| `PillCheckbox` | Something to agree to, sent with the form. `indeterminate` |
| `PillChoices` | One of several (radios), or several with `multiple` (checkboxes). `look`: `"list"`, `"segmented"` (one bar, where the choice slides) or `"chips"`. `options`: strings or `{ value, label, icon?, hint?, disabled? }`. `onChange(value)` |
| `PillStepper` | A number, one step at a time, with a `unit` |
| `PillCode` | A one-time code of `length` digits (6): one input, drawn as slots, so pasting and SMS autofill work. `onComplete(code)` |
| `PillFile` | Files: an area to click or drop them on, which names them. `multiple`, `accept`, `prompt` |
| `PillColor` | A colour |
| `PillDate` | A date, a month, a week, a time, or a date and time, in a calendar of the pill's instead of the browser's: see below |
| `PillFields` | Fields that go together: a `label`, `columns={2}`, `separators` |
| `PillSubmit` | The action that sends the form: a `PillAction` that says so meanwhile (`busyLabel`, `busyInterval`) |
| `PillField` | The label, the hint and the error, wired to a control of yours: `{(control) => <input {...control} />}` |

| Every field's props | |
|---|---|
| `label` | Required: it's the accessible name. `hideLabel` keeps it for assistive technology |
| `hint` | Under the control, and read with it |
| `error` | Your own error, e.g. from the server. It wins over the browser's |
| `optional` | Writes "optional" after the label, or your own word |
| `layout` | For text: the label above (`"stacked"`) or beside (`"inline"`) |

**`<PillForm>`** is a `<form>`, with:

| Prop | Default | |
|---|---|---|
| `look` | `"solid"` | Of every field, switches and choices included: `"solid"` (like the actions), `"soft"` (a hint of the pill's text), `"outline"`, or any string (written to `data-look`) |
| `layout` | `"stacked"` | Its text fields' labels: above, or beside (`"inline"`) |
| `errors` | `"inline"` | The browser's validation messages: under the fields, or in its bubbles (`"native"`) |
| `onSend(data, event)` | none | Instead of `onSubmit`: called once every field is valid, with no page load. While the promise it returns is pending, the form is busy; if it's rejected, the error's message shows (`errorLabel` if it has none) |
| `disabled` / `busy` | `false` | Disables every field (`busy`: while something is being sent; `onSend` does it for you) |

- **Validation** is the browser's own (`required`, `type`, `pattern`, `min`…), in the reader's language: on an attempt to submit, which focuses the first wrong field, or on leaving a field that was changed and is wrong. A message goes as soon as the value is right.
- **In the pill itself**, a `<PillForm>` is a row, with fields as tall as the actions: one field, one action. Short of room (a phone), its `expanded` submit button folds its label to its icon (still its name, read out), so the field keeps room to type in.
- **On phones**, the pill stays above the keyboard while one of its fields has the focus.
- **Escape** closes an open list, not the panel.
- **Notifications wait** while a form of the base layer is open, so what's being typed isn't taken away. The base layer unmounts while a notification shows: keep what must last in your own state.

```tsx
<Pill>
  <PillForm onSend={subscribe}>
    <PillInput label="Your email" hideLabel type="email" name="email" required />
    <PillSubmit icon={<ArrowIcon />} label="Subscribe" expanded busyLabel={["Adding you…", "Nearly there…"]} />
  </PillForm>
</Pill>
```

| Token | Default |
|---|---|
| `--mp-field` / `--mp-on-field` / `--mp-field-rim` | the actions' colours and outline (the variant's, the theme's) |
| `--mp-placeholder` | `--mp-on-field` at 70% (92% on glass) |
| `--mp-field-size` / `--mp-field-radius` / `--mp-field-gap` | an action's height / half of it / 1.25 times `--mp-gap` |
| `--mp-field-scheme` | `light` (`dark` on glass, `soft` and `outline`): what the browser draws, such as a calendar |
| `--mp-label-font` / `--mp-label-style` / `--mp-label-weight` | `--mp-font-accent` / `normal` / `400` |
| `--mp-error` | `--mp-danger` mixed with the pill's text (its text alone on `success`, `danger` and glass) |
| `--mp-list` / `--mp-on-list` / `--mp-picker` | what opens over the page (a calendar, and a list where the browser lets it be drawn, Chromium): the fields' colours, the pill's own with the `soft` and `outline` looks, and the same glass as the pill on `glass` and `liquid`. What's chosen takes the accent, if you set one. `--mp-picker: none` keeps the system's lists |
| `--mp-accent` / `--mp-on-accent` | the pill's text / its surface: switches, sliders, ticks, the submit action |
| `--mp-track` / `--mp-track-size` / `--mp-thumb` | the pill's text at 48% / `4px` / `1.25rem`: what's off; a slider's thickness and thumb |

### The calendar
`PillInput type="date"` opens the browser's own calendar: the one people know on their device, and it costs nothing. `PillDate` draws one in the pill's language instead, with the same values, so one can replace the other. It's optional, with a stylesheet of its own:

```tsx
import "magic-pill/forms.css";
import "magic-pill/calendar.css";

<PillDate name="when" label="When" defaultValue="2026-12-24" min="2026-12-01" onChange={(value) => {}} />
<PillDate name="slot" label="Slot" type="datetime-local" step={900} />
```

| Prop | |
|---|---|
| `type` | `"date"`, `"month"`, `"week"`, `"time"`, `"datetime-local"` |
| `value` / `defaultValue` / `onChange(value)` | As the native input of that type writes it: `2026-12-24`, `2026-12`, `2026-W52`, `19:30`, `2026-12-24T19:30`. It's sent with the form the same way |
| `min` / `max` / `step` / `required` / `disabled` | As on the native input (`step` in seconds: how far apart the times are, five minutes by default) |
| `disabledDate(day)` | Days that can't be chosen, e.g. weekends |
| `inline` | Always there, in the form, instead of in a popover |
| `locale` / `firstDay` / `format` | The reader's by default: the language, the first day of the week, how the value is written (`Intl.DateTimeFormat` options) |
| `labels` / `placeholder` | Its own words (`today`, `now`, `clear`, `done`, `previous`, `next`, `hours`, `minutes`…) |

With the keyboard: the arrows, Home and End (the week), Page Up and Page Down (the month; the year with Shift), Enter, and Escape, which closes it alone. The title goes up to the months, then to the years. It looks like open lists do (`--mp-list`, `--mp-on-list`): made of the fields, of the form's `look`, or of the pill's glass; of the pill itself when it's `inline`; `--mp-calendar-cell` (`2.25rem`) is its days' size. Weeks start on Monday.

> **Your app's resets:** CSS like `input { border: 1px solid }` that isn't in a layer also reaches the pill's fields. Their look is on what surrounds the controls, so they only need to stay bare: scope such rules, or put them in a layer. A global `:focus-visible` outline is the exception, already handled: the focus ring is drawn around the field, for the keyboard only (not after a click or a tap), and the bare control never draws one of its own.

## Icons
Bring your own: every `icon` (a notification's, an action's, a navbar item's, a field's, `idleIcon`, a panel's `trigger`) and `<PillIcon>` take any React content. The slot sizes and colours it for you:

- an `<svg>` or an `<img>` is drawn 1em square, whatever its own `width` and `height` (1.25rem in an action, larger as the leading icon);
- a font icon (Font Awesome's `<i>`, an emoji) takes the slot's font size;
- it's in the pill's text colour: draw your SVGs in `currentColor` to follow it (most icon libraries do);
- it's decorative (`aria-hidden`): the action's label or the message says what it means. Give `<PillIcon>` a `label` when the icon carries meaning of its own.

```tsx
import { ShoppingCart } from "lucide-react";                   // or Heroicons, Phosphor, Material…
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTruck } from "@fortawesome/free-solid-svg-icons";

pill().notify({ icon: <ShoppingCart />, message: "Added to your cart" });
pill().notify({ icon: <FontAwesomeIcon icon={faTruck} />, message: "Shipped today" });
pill().notify({ icon: <i className="fa-solid fa-truck" />, message: "Shipped today" }); // Font Awesome's web font
pill().notify({ icon: <img src="/icons/cart.svg" alt="" />, message: "Added to your cart" });
pill().notify({
  icon: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2 2 22h20L12 2Z" />
    </svg>
  ),
  message: "Your own SVG",
});
```

An `<img>` keeps its file's colours: `currentColor` only reaches inline SVGs and font icons.

**The twelve built-in icons are deprecated** (`ArrowIcon` · `BoxIcon` · `CheckIcon` · `CloseIcon` · `CouponIcon` · `DocumentIcon` · `HelpIcon` · `InfoIcon` · `MailIcon` · `PhoneIcon` · `PlusIcon` · `UndoIcon`, and `IconProps`). They still work, unchanged, and editors strike them through; they go in the next major version. The library keeps the three it uses as defaults (the panel's trigger, its close button, the submit's tick), so nothing changes when you don't pass your own. To keep one of them, copy its SVG from `src/icons/` (MIT).

## Styling
- **Easy to override:** every rule sits in a `magic-pill` cascade layer. Any CSS of yours that isn't in a layer wins, whatever its specificity, with no `!important`.
- **No collisions:** parts are selected by `data-mp` attributes (`[data-mp="pill"]`, `"icon"`, `"divider"`, `"message"`, `"actions"`, `"action"`, `"action-body"`, `"action-icon"`, `"label"`, `"panel"`, `"panel-head"`, `"panel-title"`, `"panel-title-action"`, `"panel-body"`, `"panel-footer"`, `"navbar"`), and states by `data-presence`, `data-placement`, `data-orientation`, `data-variant`, `data-theme`, `data-backdrop` and `data-scheme`. There are no class names of ours to clash with yours.
- **Classes:** every part takes a `className`; templates and `<MagicPill>` take `classNames`.
- **Global resets are safe:** an action's look lives on its inner `[data-mp="action-body"]`, so app-wide rules such as `a { color: inherit }` or `button { background: none }` don't break it. To restyle an action, target `[data-mp="action-body"]`.
- **Tailwind CSS v4:** declare the layer order once, before your imports, so utilities win: `@layer theme, base, magic-pill, components, utilities;`.
- **Your own variants:** `variant="brand"` gives `data-variant="brand"`, so you can write `[data-variant="brand"] { --mp-surface: #4b2bd6; }` (and `--mp-on-surface`, `--mp-action`… for its text and actions).

**Tokens:** set them on `:root`, on one pill, or anywhere in between. The text and action colours can be set for every pill at once, or for one variant:

```css
:root {
  --mp-surface: #fffaf0; --mp-on-neutral: #2b2118;                          /* a light neutral pill, with dark text… */
  --mp-neutral-action: #2b2118; --mp-on-neutral-action: #fffaf0;            /* …and dark actions: success and danger stay as they are */
  --mp-danger-action: #ffd7db; --mp-on-danger-action: #7a1420;              /* pink actions on danger pills */
}
```

| Token | Default |
|---|---|
| `--mp-surface` / `--mp-on-surface` | `#141414` / `#f9f9f9` |
| `--mp-action` / `--mp-on-action` | `#f9f9f9` / `#141414` |
| `--mp-on-neutral` / `--mp-on-success` / `--mp-on-danger` | `--mp-on-surface`: the text of one variant |
| `--mp-neutral-action` / `--mp-success-action` / `--mp-danger-action` | `--mp-action`: the actions of one variant |
| `--mp-on-neutral-action` / `--mp-on-success-action` / `--mp-on-danger-action` | `--mp-on-action`: the text of one variant's actions |
| `--mp-action-rim` | `transparent`: a thin outline on the actions |
| `--mp-action-current` / `--mp-on-action-current` | the action's own colours: the action with `aria-current` (a navbar's current page) |
| `--mp-accent` / `--mp-on-accent` | the pill's text / its surface: what stands out, such as a panel's `titleAction` |
| `--mp-close` / `--mp-on-close` / `--mp-close-rim` | `transparent` / the pill's text / the same at 48%: the close button next to a panel's `footer` |
| `--mp-success` / `--mp-danger` | `#3f7253` / `#c2303e` |
| `--mp-font-text` / `--mp-font-accent` | `inherit` (see [Fonts](#fonts)) |
| `--mp-text-size` / `--mp-title-size` | fluid, about 1rem / 1.5–2rem |
| `--mp-padding` / `--mp-gap` / `--mp-action-size` | `0.875rem` / `1rem` / `2.75rem` |
| `--mp-max-width` / `--mp-message-width` / `--mp-panel-width` | `48rem` / `24rem` / `32rem` |
| `--mp-rows-actions-align` | `center`: where a notification in `rows` puts its actions on their own line under the message: `start`, `center` or `end` (following the text direction) |
| `--mp-card-width` | `12.5rem`: a sidebar's notification card, at the least (it keeps the sidebar's width if that's wider) |
| `--mp-radius` | Half the one-line pill's height: the pill's corners. Smaller makes a rounded rectangle at any size (a sidebar, a toolbox); a pill closed to a circle, an electron and its orbitals stay round |
| `--mp-radius-panel` / `--mp-shadow` | `2.5rem` / a soft drop shadow |
| `--mp-focus-ring` | The keyboard focus ring's colour on the pill's actions, an electron and its orbitals: the text's colour by default. Drawn by the stylesheet even over an app's own global `:focus-visible` rule, which would draw it outside the item, where the pill hides it |
| `--mp-offset` / `--mp-z-index` | `1.5rem` from the viewport edges (plus safe areas) / `50` |
| `--mp-backdrop` / `--mp-backdrop-blur` | the overlay's backdrop: `rgb(20 20 20 / 0.4)` / no blur |
| `--mp-duration-enter` / `--mp-duration-change` / `--mp-duration-exit` | `500ms` / `250ms` / `300ms` |
| `--mp-duration-fade` | `150ms`: the content fades out before the pill shrinks, and in once it has grown |
| `--mp-duration-split` / `--mp-duration-join` | `--mp-duration-enter` / `--mp-duration-exit`: a sidebar's flag coming out of the sidebar and going back |
| `--mp-ease-split` | The split's curve. Unset: a flag, an electron and the page's actions follow the droplet's (drawn out slowly, then growing), orbitals bounce (`bouncy`). Or `bouncy`, `pop`, `smooth` or any CSS easing, for all of them. The join follows the droplet's backwards (orbitals: smooth) |
| `--mp-goo` | `12`: how sticky the split is, the blur behind the neck in px. `0`: a plain split, no neck |
| `--mp-electron-start` | `0.15`: the size a flag, an electron or the page's actions start at as they come out of the pill's edge, a droplet drawn out of it, growing to its size, then showing its content (and the same played backwards going back in). `1`: full size, hidden behind the pill's edge |
| `--mp-electron-gap` | `--mp-gap`: between the pill and its electrons (beta) |
| `--mp-progress-size` / `--mp-progress-width` | `3.375rem` / `3.5`: `PillProgress`'s ring, and its stroke |
| `--mp-scale-origin` | `center`: where the pill pops in from and scales out to (e.g. `bottom` to come out of the edge) |
| `--mp-align` | How a vertical pill lines up its items: `start`, `center` or `end` (following the text direction). By default, along the screen edge for a `left` or `right` pill, centred otherwise |

The pill fits small screens: sizes are in `rem`, fixed pills stay inside the viewport and its safe areas, and long panels scroll.

**Sidebars:** a `left` or `right` pill lines its items up along the screen edge, and on the right-hand side its labels open towards the middle of the screen, so the icons stay in line (mirrored in right-to-left pages). Set `--mp-align` to change the alignment.

**Shape and motion:** the pill animates its real size whenever its presence changes (a script measures it; with `unstyled` or reduced motion it doesn't). Its corners are half the one-line pill's height (`--mp-radius` makes them smaller), so a taller pill, such as a wrapped message, is a rounded rectangle; a panel's corners are `--mp-radius-panel`.

### Themes
A theme is the pill's material. `glass` (frosted glass) and `liquid` (clearer, thicker Liquid Glass) come in a second stylesheet, so plain pills don't load them. Import it once, before or after `styles.css`:

```tsx
import "magic-pill/styles.css";
import "magic-pill/themes.css";

<MagicPill theme="glass" />
```

Set these tokens like the others, on `:root`, on one pill, or anywhere in between. Booleans are `1` and `0`.

| Token | What it does | `glass` | `liquid` |
|---|---|---|---|
| `--mp-tint` | How much of the surface's colour stays, from 0 (clear) to 1 (solid) | `0.35` | `0.18` |
| `--mp-status-tint` | The least a `success` or `danger` pill keeps, so it still reads as one | `0.75` | `0.75` |
| `--mp-frost` | The blur of what's behind | `14px` | `3px` |
| `--mp-panel-frost` | The least blur behind an open panel (more text, more frosting); `0px` for none | `12px` | `12px` |
| `--mp-rays` | Ray casting: `0` turns refraction, the light and the tinting (vibrancy, adaptive) off | `1` | `1` |
| `--mp-light` | The strength of the light on the edges, 0 to 1 | `0.7` | `0.7` |
| `--mp-light-angle` / `--mp-light-color` | Where the light comes from, and its colour | `235deg` (top left) / `#fff` | same |
| `--mp-vibrancy` | How much the page's colours glow through (`1` is off) | `1.9` | `1.9` |
| `--mp-refraction` | With `<PillOptics>`: how much the edge bends what's behind, 0 to 1 | `0.16` | `0.55` |
| `--mp-edge` / `--mp-fringe` | With `<PillOptics>`: how wide that edge is, and how much it splits colours, 0 to 1 | `10px` / `0` | `22px` / `0.15` |
| `--mp-action-glass` | `1` makes the actions little lenses of the same glass: the light on their edges, and with `<PillOptics>`, their own refraction and frosting | `0` | `0` |
| `--mp-light-follow` | With `<PillOptics>`: `1` has the light follow the pointer | `0` | `0` |
| `--mp-adaptive` | With `<PillOptics>`: `1` tints the pill after the page behind it, and turns a neutral pill light over light pages | `0` | `0` |
| `--mp-adaptive-surface` / `--mp-adaptive-on-surface` | The colours of that light pill | `#f9f9f9` / `#141414` | same |
| `--mp-readable` | Keeps the text readable over any page: see below | `1` | `1` |

- **Readable by default:** a veil, worked out in CSS from the surface's colour and tint, keeps Magic Pill's colours at 4.5:1 or more over any page. `--mp-readable: 0` turns it off; the contrast is then yours to check, as it is for your own `--mp-action` colours.
- **Actions** are see-through on `glass` and `liquid`, solid on the others. Any action works on any theme:

```css
/* Solid actions on glass */
.my-pill { --mp-action: #f4c542; --mp-on-action: #141414; }

/* See-through actions on a plain pill, with less white on the status colours to keep 4.5:1 */
.my-pill { --mp-action: rgb(249 249 249 / 0.12); --mp-on-action: #f9f9f9; --mp-action-rim: rgb(249 249 249 / 0.2); }
.my-pill:is([data-variant="success"], [data-variant="danger"]) { --mp-action: rgb(249 249 249 / 0.06); }
```

- **Your own theme:** any other name. With colours only, `themes.css` isn't needed. With `--mp-tint` below 1, it's built on the same glass:

```css
[data-mp="pill"][data-theme="paper"] {
  --mp-tint: 0.8; --mp-frost: 24px; --mp-light: 0;
  --mp-surface: #fffaf0;
  --mp-on-neutral: #2b2118; /* --mp-on-surface would also darken the text of success and danger */
}
```

- **Refraction and adaptive tinting** need a script: render `<PillOptics />` once, anywhere, e.g. in your root layout. It has no props: each pill's tokens decide, and it costs nothing to the pills that don't use it.

```tsx
import { MagicPill, PillOptics } from "magic-pill";

<MagicPill theme="liquid" style={{ "--mp-adaptive": 1 } as React.CSSProperties} />
<PillOptics />
```

  - **Refraction** is drawn by Chromium browsers (Chrome, Edge, Arc, Dia…) that use the GPU. Safari and Firefox show the same glass without the bending. A Content Security Policy needs `img-src data:` for it.
  - **Adaptive** reads colours, gradients, images, videos and canvases behind the pill. It can't read `url()` backgrounds, pictures from other sites (without CORS), or elements that ignore the pointer. It writes `data-scheme="light"` or `"dark"` on the pill. Status pills keep their colours.
  - **Cost:** the graphics card does the work. With three Liquid Glass pills on a MacBook Pro (M2 Pro, 1440 × 900 at 2x), a frame takes about 1.1 ms, 1.4 ms with `--mp-action-glass: 1`. The colour fringe is most of it: with `--mp-fringe: 0`, 0.5 ms, glass actions included.
  - Glass actions aren't refracted in an open panel, nor with reduced motion (pills fade then, which hides the page from them).
  - The light doesn't follow a finger, nor anything with reduced motion.
- **Where the glass can't be drawn** (a browser without relative colours or `pow()` in CSS, less transparency, more contrast, forced colours), the pill has its plain look.

## Accessibility
- **Announcements:** each `<MagicPill>` has a polite live region that reads notifications out (or your `announce` text). A hidden pill leaves the accessibility tree.
- **Time to act:** the countdown pauses while a mouse hovers the pill, on keyboard focus, and while a panel is open. A tap doesn't pause it.
- **Panels and modals:** they take and give back the focus, and close on Escape. The overlay is a native modal `<dialog>`.
- **Accessible names:** every action has one (`label` is required), and icons are hidden from assistive technology.
- **Motion and contrast:** with `prefers-reduced-motion`, shape changes become short fades. In forced-colours mode, the shapes keep visible outlines. The glass [themes](#themes) keep text at 4.5:1 or more by default, and become solid when the system asks for less transparency or more contrast.

## Security
- **No HTML strings:** contents are React nodes and never parsed as HTML, so text from your users can't inject markup.
- **Safe links:** links only render relative, `http(s):`, `mailto:` and `tel:` URLs. Anything else, such as `javascript:`, renders without a link (with a warning in development). React 18 doesn't block those URLs by itself.

## TypeScript
Everything is typed, and every component's props are exported as `<Component>Props` (`MagicPillProps`, `PillProps`, `PillFormPanelProps`, `PillInputProps`…). The other main types are `NotifyOptions`, `NotifyInput`, `PillController`, `PillPresence`, `PillPlacement`, `PillVariant`, `PillTheme`, `NotificationLayout`, `NavItem`, `LinkComponent` and `SendHandler`. For the Electron (beta): `ElectronOptions`, `Orbital` and `PillActionItem`, and from `magic-pill/satellites`, `PillSatellites` and the host props' values (`ActionsStyle`, `ActionsSide`, `ElectronSide`…).

## Build your own
Maybe what I brought to the table wasn't enough but you like the idea behind it, that's why Magic Pill is under [MIT License](https://www.tldrlegal.com/license/mit-license), which means you can pretty much do whatever you want and build upon my own version of Magic Pill to bring it to new heights or just make it your own.

Here's how to proceed:
1. Clone the project:
```bash
git clone https://github.com/CedricTheveneau/Magic-Pill.git
```

2. Use the Node.js version from `.nvmrc` (Node 26) and install all dependencies:
```bash
nvm use
npm install
```

3. Check that everything works:
```bash
npm run typecheck   # TypeScript
npm test            # Vitest test suite
npm run build       # Builds dist/ with tsdown
npm run size        # What an app ships, against the size budget (after a build)
```

4. You're good to go! For easier development, we recommend creating a Next.js app and creating a symbolic link between the app and the package. Now, when you're making changes to the code in src/, the changes should be reflected in your Next.js app.
```bash
# Create a new Next.js app
npx create-next-app@latest my-app --typescript

# Link the package (from the Magic-Pill directory)
npm link

# Link to your app (from your app directory)
npm link magic-pill
```

## Troubleshooting / Contact
Found a bug or something unclear? Please [open an issue](https://github.com/CedricTheveneau/Magic-Pill/issues).
You can also send me emails anytime at [theveneaucedricpro@gmail.com](mailto:theveneaucedricpro@gmail.com), I'll try my best to help you out.

## License
Magic Pill is distributed under the [MIT License](https://www.tldrlegal.com/license/mit-license).

## What's next?
| Coming next | Done in 9.x |
|-----------|-----------|
| Smoother motion on every device, and a lighter, cleaner core | **Beta:** the Electron, its orbitals and the page's actions |
| Carousel indicator templates | A documentation site with live examples |
| More layouts for vertical pills | Themes: glass, Liquid Glass, your own |
| Performance presets for the glass | Forms and a calendar |
| Usage from a CDN | Notification layouts: rows, cards, flags |
| | Pills that share a spot line up instead of overlapping |
| | Animated morphing between contents, panels and placements, through the circle |
| | Any icon (any React content), actions with `onClick` or `href`, full documentation, tests |
