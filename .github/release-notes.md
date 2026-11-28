<!-- release notes for v9.4.0-next.3 -->
<!-- Edit it in the version PR before merging. Its text becomes the GitHub release's. HTML comments don't show. -->

**Magic Pill 9.4.0-next.3.** The Electron's satellites now move with the pill: they come out of it as a droplet, tuck in while it changes placement and come out at its new place, close down to move when the group rearranges, and keep clear of the other pills on the screen. Install it with `npm install magic-pill@next`; `latest` stays on 9.3.0.

### Added since 9.4.0-next.2
- **Beta:** `avoidPills` on `<MagicPill>` (`true` by default): the satellites keep clear of the other pills on the screen. Over one (on a phone, the docs' sidebar), the page's actions go to the other side of the pill, then turn across, then (with `actionsWheel`) show fewer; when none of these is clear, the layout that covers them least
- **Beta:** `orbitalsMore` on `<MagicPill>`: how a wheel of orbitals says there are more past its ends. `"peek"` (the default, as before: the next one peeks out faintly where there's room), `"dots"` (small dots by the end orbital, one per orbital past it, up to three) or `"count"` (a small pill with how many, which turns the wheel a page that way when pressed)

### Changed since 9.4.0-next.2
- An electron, the page's actions and a sidebar's flag come out of the pill (or the sidebar's edge) as a droplet, as the design drew it: drawn out small on the goo's neck (following the pill as it slides to make room), growing to their size as they come free, then showing their content; going back in, the same played backwards. `--mp-electron-start` is now `0.15` (a droplet); `--mp-ease-split`, when set, still picks the curve
- An electron's orbitals come out from behind it and go back in behind it, instead of over what it shows

### Fixed since 9.4.0-next.2
**A pill changing placement, with electrons or actions out**
- It goes there through the circle in one movement, from and to any placement: it used to jump across the screen as it closed (to or from the top and bottom, the start and end placements, between the bottom and a side), laid out for its new placement while still at its old one. Next to another pill of the same side, it no longer flashes aside as it sets off
- It keeps the room and the spot it has with them through the trip, at its new placement: it opens there at its size, and they come out with nothing else moving. It used to slide to the centre as it closed, open wide, then shrink and slide as they came out (and, at a -start or -end placement, travel without its shift and jump by it at the end)
- Its electrons and actions tuck in while it travels and come out at its new place; one that changes side or row goes back into the pill and out again, instead of sliding across it or jumping; the page's actions turning (across or back) close to a circle at the pill's level, turn, and open again the other way, as the pill does
- A navbar's current label no longer folds while the pill is a circle on its way: the pill opened at its new place with the label folded, and grew by it with a jump once open

**The group gathering again** (an electron coming or going, the actions changing)
- The satellites no longer slide across whole: the page's actions close to a circle where they are, move, and open at their new spot; an electron goes down to a droplet, moves, and grows back (a nudge of a few pixels still slides)
- An electron (or the page's actions) going back into the pill goes to the pill's end where it now is, instead of where it was when it set off: it ended inside the pill, over its last item, with a doubled shadow at its end

**The screen changing** (a phone turned)
- Satellites with a new side or row (keeping clear of another pill, or for lack of room) go there through the pill once it has settled, instead of jumping there as it resized; and a phone turned back upright no longer leaves the pill squeezed by the room its satellites had taken in landscape

> Checked in Chromium. Safari, Firefox and phones haven't been tested with this version yet: please [report](https://github.com/CedricTheveneau/Magic-Pill/issues) what you see.

The full list of changes is in the [CHANGELOG](https://github.com/CedricTheveneau/Magic-Pill/blob/main/CHANGELOG.md), under Unreleased.
