<!-- release notes for v9.4.0-next.5 -->
<!-- A first draft: edit it in the version PR before merging. Its text becomes the GitHub release's. HTML comments don't show. -->

**Magic Pill 9.4.0-next.5.** <!-- One line: what this release brings. --> Install it with `npm install magic-pill@next`; `latest` stays on 9.3.0.

### Fixed since 9.4.0-next.4
- A notification in rows whose message just fits on one line keeps it there: its body took the message's width rounded to the pixel, a hair short, and the message wrapped into two short lines in a box as wide as the one line (a sidebar's notification)
- A flag's goo has less to draw at every frame: the sidebar's shape under it is cut short around the flag, instead of the sidebar's full height that the filter could still run over, clipped or not (Safari)
- A sidebar's flag no longer wraps its text as it comes out: out of the sidebar as a circle, its message faded in squeezed to nothing, a word a line, before the flag opened to its width
- From a longer list of the page's actions to a shorter one (four to two), their pill shrinks over the ones leaving, then they go. They used to vanish at once, the pill shrinking after
- The page's actions no longer flicker as they go from one list to another (two actions to four, and back): for a frame, they sat by their other edge, as long as the size difference
- The goo between pills fades with them: orbitals fading into their electron (and an upload going back into its pill) drew their necks to each other at full strength, left over for a moment once they had gone
- An electron's orbitals close once, from where they are: closed while still coming out (the page scrolling, the pointer leaving), they used to jump to their spots first; asked to close again while closing (the pointer moving, a tap away), they started over and sprang back out each time
- Beside a pill at the bottom of the screen, the satellites are held by their bottom edge, as the pill is: Safari's toolbar moving the pill (scrolling, a new page coming) moves them with it at once. They stayed where they were, under the address bar, until the next pass, then caught up
- The page's actions switched into the pill go into it at their size, shrinking only as the droplet, and the pill then grows to hold them, the satellites that stay out waiting and then moving once (an electron no longer changes spot twice, planned from the pill before they had opened in it). Switched out, the pill folds them away in step with its slide, its far edge staying put, and they come out of it once it has settled: it used to slide over an electron beside it, and the electron moved twice
- Opening a panel next to the satellites: they go beside the panel, sliding along as it opens, or, when the room they take would cut it short (on a phone), into the pill, and the panel then takes that room, centred. They used to be placed beside the navbar under the panel, and the panel covered them
- The satellites slide along their side whenever they move in their row (the group gathering or spreading, the pill resizing, Safari's toolbar): they used to go down to a circle or a droplet and back past a few pixels, as if they were leaving
- A satellite going back into the pill (an electron on its own page, the page's actions hidden) goes into it where it is: the pill and the other satellites wait, and move once it's in. The pill used to open its label and slide at once, over it, and it shrank behind the pill
- A satellite coming out of a pill that's still changing size (its navbar folding its label for it, on a phone) waits for the pill to settle and comes out of its edge then, with the goo: it used to come out at once under the pill still long, and grow on its own once the pill had shrunk away
- A navbar's label opened by the pointer or the keyboard no longer covers the satellites: the electrons and the page's actions make room as it grows and come back as it closes, the group staying centred (with `labels="auto"` they were planned from the pill with its current page's label only, and it grew over them). They also keep their gap at rest: the pill with its label open measured its end padding twice, 7 px too far on each side

> Checked in Chromium. Safari, Firefox and phones haven't been tested with this version yet: please [report](https://github.com/CedricTheveneau/Magic-Pill/issues) what you see.

The full list of changes is in the [CHANGELOG](https://github.com/CedricTheveneau/Magic-Pill/blob/main/CHANGELOG.md), under Unreleased.
