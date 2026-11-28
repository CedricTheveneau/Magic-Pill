<!-- release notes for v9.4.0-next.3 -->
<!-- A first draft: edit it in the version PR before merging. Its text becomes the GitHub release's. HTML comments don't show. -->

**Magic Pill 9.4.0-next.3.** <!-- One line: what this release brings. --> Install it with `npm install magic-pill@next`; `latest` stays on 9.3.0.

### Added since 9.4.0-next.2
- **Beta:** `avoidPills` on `<MagicPill>` (`true` by default): the satellites keep clear of the other pills on the screen. Over one (on a phone, the docs' sidebar), the page's actions go to the other side of the pill, then turn across, then (with `actionsWheel`) show fewer; when none of these is clear, the layout that covers them least
- **Beta:** `orbitalsMore` on `<MagicPill>`: how a wheel of orbitals says there are more past its ends. `"peek"` (the default, as before: the next one peeks out faintly where there's room), `"dots"` (small dots by the end orbital, one per orbital past it, up to three) or `"count"` (a small pill with how many, which turns the wheel a page that way when pressed)

### Fixed since 9.4.0-next.2
- When the host changes placement or turns, its electrons and actions tuck in while it travels and come out at its new place; one that changes side or row goes back into the pill and out again, instead of sliding across it or jumping; the page's actions turning (across or back) close to a circle at the pill's level, turn, and open again the other way, as the pill does when it changes placement
- When the group gathers again (an electron coming or going, the actions changing), the satellites no longer slide across whole: the page's actions close to a circle where they are, move, and open at their new spot; an electron goes down to a droplet, moves, and grows back (a nudge of a few pixels still slides)
- An electron and the page's actions come out of the pill as a droplet, as the design drew it: drawn out small on the goo's neck (following the pill as it slides to make room), growing to their size as they come free, then showing their content; going back in, the same played backwards. so does a sidebar's flag. `--mp-electron-start` is now `0.15` (a droplet); `--mp-ease-split`, when set, still picks the curve
- An electron's orbitals come out from behind it and go back in behind it, instead of over what it shows
- When the screen changes (a phone turned), satellites with a new side or row (keeping clear of another pill, or for lack of room) go there through the pill once it has settled, instead of jumping there as it resized; and a phone turned back upright no longer leaves the pill squeezed by the room its satellites had taken in landscape
- With electrons or actions out, a pill changing placement keeps the room and the spot it has with them through the trip, at its new placement: it opens there at its size, and they come out with nothing else moving. It used to slide to the centre as it closed, open wide, then shrink and slide as they came out (and, at a -start or -end placement, travel without its shift and jump by it at the end)
- A navbar's current label no longer folds while the pill is a circle on its way to another placement: the pill opened at its new place with the label folded, and grew by it with a jump once open
- An electron (or the page's actions) going back into the pill as the group gathers again goes to the pill's end where it now is, instead of where it was when it set off: it ended inside the pill, over its last item, with a doubled shadow at its end
- With electrons or actions out, a pill changing placement goes there through the circle in one movement, from and to any placement: it used to jump across the screen as it closed (to or from the top and bottom, the start and end placements, between the bottom and a side), laid out for its new placement while still at its old one. Next to another pill of the same side, it no longer flashes aside as it sets off

> Checked in Chromium. Safari, Firefox and phones haven't been tested with this version yet: please [report](https://github.com/CedricTheveneau/Magic-Pill/issues) what you see.

The full list of changes is in the [CHANGELOG](https://github.com/CedricTheveneau/Magic-Pill/blob/main/CHANGELOG.md), under Unreleased.
