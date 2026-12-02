<!-- release notes for v9.4.0-next.4 -->
<!-- A first draft: edit it in the version PR before merging. Its text becomes the GitHub release's. HTML comments don't show. -->

**Magic Pill 9.4.0-next.4.** The fixes from the second round of testing on an iPhone and a Mac: the Electron stays steady on a phone as the page scrolls, the phone turns and the navbar folds its labels; the page's actions go into the pill and out of it with the goo; and placement changes and a sidebar's flag do far less work at every frame. Install it with `npm install magic-pill@next`; `latest` stays on 9.3.0.

### Added since 9.4.0-next.3
- `--mp-focus-ring`: the keyboard focus ring's colour on the pill's actions, electrons and orbitals
- `--mp-rows-actions-align`: where a notification in rows (`layout="rows"`) puts its actions under the message: `start`, `center` (the default) or `end`, following the text direction
- `--mp-radius`: the pill's corners (half the one-line pill's height by default). Smaller gives a rounded rectangle at any size, a sidebar or a toolbox included; a pill closed to a circle, an electron and its orbitals stay round

### Fixed since 9.4.0-next.3
**The Electron on a phone**
- A navbar with `labels="auto"` and satellites could fold and unfold its label every frame, the satellites moving back and forth with it until a phone's page crashed (two electrons and four actions with a wheel, next to the docs' sidebar): they now plan from the host open, if they fit beside it so, or folded, never from the length it has as the label moves
- Scrolling on a phone no longer sends the electrons back into the pill and out again: Safari's toolbar shrinking moves the pill and every satellite's row with it, which was taken for a new spot
- An electron's orbitals follow it while they're out: when it moves with the pill (on a phone, Safari's toolbar folding as the page scrolls; the group re-centring), they stayed where they had opened, apart from it, and went back in towards where it had been. They move with it at every frame, on the same arc, their opening or closing going on
- Turning a phone sideways, the satellites come out of the host in one go: they came out as the host slid to its new spot, followed it one way, then went back the other way to theirs (the electron 642 → 491 → 675 px). Out of a host that slides against their way out, they now wait for it to get there, then come out of its edge
- An electron coming out next to a navbar that folds its label for it (`labels="auto"`, on a phone) stays in the pill's row again, the label folding as the electron grows out of it: the pill used to jump shorter before the electron was there (its room capped it before the label had folded), and since the satellites plan from the pill open or folded, an electron that would fit beside the folded pill went above it instead
- The satellites re-plan sooner once the window stops changing size: they waited 200 ms after its last change, a pause you could feel once you let go; now 120 ms, still after a drag (one change per frame)
- A wheel of orbitals turns from anywhere on its track on a phone: a finger had to land on an orbital (44 px) to turn it, and a swipe starting between two of them closed them, or scrolled the page. A finger now turns it from anywhere on the arc, between the orbitals and a little outside them, and neither the track nor the orbitals scroll the page; a tap on the track, off the orbitals, still closes them. With a mouse, nothing changes
- With `avoidPills`, an electron's orbitals also keep clear of the other pills on the screen, as the electrons and the actions do: on a phone, the timer's orbitals no longer open over the docs' sidebar

**The page's actions**
- Switching the page's actions into the pill (`actionsStyle`) no longer shows them twice: their own pill goes back into the host as when they hide, then they open in the pill. Out of it, they fold away in the pill before their own pill comes out of it, from the pill's edge (it showed at full size at once). In the pill, they open out of nothing as they come and fold away before they go, the pill following its content: it used to jump to its new length at once, and the navbar takes their room back as they fold away
- The page's actions in the pill, with their wheel, leave the navbar its room first: they show what fits next to it with its label open (or, when not even one does, next to it folded), the rest in their wheel. A navbar now folds its label when what's beside it in the pill leaves it no room, instead of being squeezed
- Another list of page actions resizes their pill where it is, sliding with the host as the group re-centres: it used to close to a circle, open with the new list, then close again to follow the host. A column of actions next to a bottom pill grows up from the pill's level, instead of jumping up and growing down; actions that turn for a new list close to a circle from where they were, not off to one side over the host

**Electrons coming out and going back in**
- An electron and the page's actions come out from behind the pill and go back in behind it: they were drawn over it, so an electron's face (its ring, its time) showed on top of the pill as it joined. Their orbitals stay under them, and the goo's necks under them all. An electron's face fades once as it goes back in, instead of fading, showing again and fading a second time
- An electron that ends as a notification comes (an upload that ends with "Your file is uploaded") goes back into the pill's centre with the others as the pill closes, instead of shrinking on its own next to it as if it popped
- An electron, its orbitals and the page's actions take the tokens set in the host's `style`: the adaptive glass, the light following the pointer, the readability veil and the rest applied to the main pill only (they're pills of their own beside it, so they didn't inherit them)

**Less work at every frame**
- Placement changes run lighter: as the pill closed and opened, a navbar that folds by itself and the satellites laid out up to three hidden copies of it at every frame, for answers that don't change while it morphs (125 copies per change in the demo, now 27). The navbar checks again only when something it depends on changed (the pill's markup, the screen's size, the page's root, fonts loading); the satellites measure the host's open size once per placement and screen size on its way
- A sidebar's flag comes out with lighter goo: its overlay covered the whole sidebar (as tall as the screen) and its filter worked on four times that, at every frame, slow on a phone. It now covers the flag and the part of the sidebar a neck can reach (about nine times fewer pixels filtered), and every goo filter works on its overlay, not twice its width and height

**Panels, forms, notifications and focus**
- A pill closing its panel goes to its size in one motion when its navbar folds its labels for the room it has: it shrank, then jumped as the labels folded. The navbar decides as the pill's presence changes, and the pill measures where it's going as it ends up (on a copy with no transitions); if its content still changes size meanwhile (a label opening under the pointer), it gets there smoothly instead of jumping
- A form in the pill itself keeps its field usable on a phone: its submit button's label took the room, and the field was squeezed to a few letters (an e-mail subscription, 60 px on a 393 px screen, nothing at all in a narrow card). Short of room, the button folds its label to its icon, still its name; the field gets it back (184 px). Not while the pill is still growing (out of a circle)
- A notification in rows (`layout="rows"`) is as wide as what it shows: a wrapped message kept its box as wide as a message can be (`--mp-message-width`), so the pill looked too wide for it, with a gap after its lines. The message fits its longest line, measured on a copy of the pill as it ends up. The actions under it are centred in the pill, instead of lining up with the text; `--mp-rows-actions-align` (`start`, `center` or `end`) lines them up elsewhere
- A modal no longer shows a focus ring on its first button as it opens after a click or a tap ("Delete", in a question about deleting): the dialog itself takes the focus, as a panel does, and the first Tab reaches the button, with its ring
- An electron shows its keyboard focus ring in apps with their own global `:focus-visible` rule: the app's ring was drawn outside it, in its colour, and the pill hid it. The rings on the pill's actions, electrons and orbitals now stay the library's, and `--mp-focus-ring` sets their colour
- The calendar's and `PillDate`'s labels start with a capital in languages that write days and months in lowercase: "Jeudi 24 décembre 2026", "Décembre 2026", "Déc." (was all lowercase in French)

### Changed since 9.4.0-next.3
- **Beta:** `actionsWheel` is on by default for the page's actions in the pill (`actionsStyle="inside"`): short of room, they show what fits next to the navbar and turn the rest in their wheel; `false` shows them all. Still off by default for a pill of their own

> Checked in Chromium. These fixes come from testing in Safari on an iPhone and a Mac, and this version goes through that testing again; Firefox hasn't been tested. Please [report](https://github.com/CedricTheveneau/Magic-Pill/issues) what you see.

The full list of changes is in the [CHANGELOG](https://github.com/CedricTheveneau/Magic-Pill/blob/main/CHANGELOG.md), under Unreleased.
