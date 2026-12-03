<!-- release notes for v9.4.0-rc.1 -->
<!-- A first draft: edit it in the version PR before merging. Its text becomes the GitHub release's. HTML comments don't show. -->

**Magic Pill 9.4.0-rc.1, the release candidate for 9.4.** Nothing more is planned for 9.4: this is it, unless testing finds a problem. Since next.5, the fixes from the third round of testing on an iPhone and a Mac: the electrons and the page's actions go into the pill itself, at their size, from where they are, and the pill moves once around them; a panel opens and closes in one motion around the electrons; a form in the pill gives its button's live label the room while it's sent. Install it with `npm install magic-pill@next`; `latest` stays on 9.3.0.

### Fixed since 9.4.0-next.5
**The satellites go into the pill and out of it**
- A satellite going into the pill (or coming out of it) does so inside the pill: the page's actions standing upright beside it went in level with their own middle, above the pill, by the electron, and came out there too
- **Beta:** leaving a page, its actions go into the pill at once, with the electrons, at their size until they're in: they stood still while an electron went in, turned into a circle in one frame, and only then went in
- **Beta:** a satellite told to go back in while it's still coming out goes in from where it's drawn: the page's actions, switched into the pill as they came out, went in as a dot off to the side of the pill, showing where they had waited
- **Beta:** the page's actions opening in the pill: the pill re-centres in step with them, so its far end (and an electron beside it) moves once, by the difference. Its slide ran ahead of its growth: its far end went 25 px in, then back
- **Beta:** the page's actions in the pill resize their row for another list (two, then four), the pill and the satellites following, and a shorter list shrinks over the ones leaving before they go, as their own pill does: it changed in one frame
- **Beta:** the page's actions going to the other side of the pill with another list go into the pill at the size they had, and come out on the other side at their new size: they took the new size at once where they were, over the pill
- **Beta:** the page's actions turning from a column to a row slide to their spot from the circle they closed to: once a circle, they went back up to the column's top and slid down again

**Panels**
- **Beta:** a panel opening with no room for the electrons beside it waits for them to go into the pill, then opens to its full length in one motion: it opened part way as they went in, then widened again once they were in
- A panel closing gives the focus back to its trigger before the pill measures the size it closes to, so it closes in one motion with the label the focus opens: it closed without it, then grew again as the label opened (an electron beside it went in, then out again)

**Forms**
- A form in the pill itself, short of room, gives its submit button's live label ("Adding you…") the room while it's sent, and the field takes it back once it's done or refused, in one resize each way: the label was folded and cut, then squeezed as it opened

> Checked in Chromium. These fixes come from testing in Safari on an iPhone and a Mac, and this candidate goes through that testing again; Firefox hasn't been tested. Please [report](https://github.com/CedricTheveneau/Magic-Pill/issues) what you see.

The full list of changes is in the [CHANGELOG](https://github.com/CedricTheveneau/Magic-Pill/blob/main/CHANGELOG.md), under Unreleased.
