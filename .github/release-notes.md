<!-- release notes for v9.4.0-rc.2 -->

**Magic Pill 9.4.0-rc.2, the second release candidate for 9.4.** Since rc.1, the fixes from the fourth round of testing on an iPhone and a Mac: the page's actions go into the pill as a circle and come out as one, a panel waits for the satellites with the pill as it was, and another list of actions resizes their row smoothly. Install it with `npm install magic-pill@next`; `latest` stays on 9.3.0.

### Fixed since 9.4.0-rc.1
**The page's actions going into the pill and out of it**
- **Beta:** the page's actions close to a circle where they stand, then go in as one: switched into the pill, left behind by a page change, or going in for a panel that has no room for them beside it. They went in as a small pill, at their own proportions. On a page change the pill now waits for them before it takes the next page's shape (in rc.1 they went in at once, with the electrons), and a panel waits for them before it opens
- **Beta:** the circle is at the pill's level: a column of actions beside a bottom pill closes down to it and goes in from there, instead of closing in its middle, above the pill
- **Beta:** switched out of the pill, or back on their page, they come out as a circle, open to their pill, then their content shows

**Another list of actions**
- **Beta:** the page's actions in a row of their own above or below the pill (`actionsSide="beside"`) resize for another list from the end lined up with the pill: their new size jumped in at once
- **Beta:** the page's actions in the pill, cut short by their wheel, no longer grow for a moment the first time another list comes: their row resized from the length it had before the wheel cut it, then shrank back

**Panels**
- **Beta:** a panel opening while the electrons go into the pill for it (no room for them beside it) waits for them with the pill as it was, then opens as it always does: it showed its panel in the small pill while they went in

> Checked in Chromium. These fixes come from testing in Safari on an iPhone and a Mac, and this candidate goes through that testing again; Firefox hasn't been tested. Please [report](https://github.com/CedricTheveneau/Magic-Pill/issues) what you see.

The full list of changes is in the [CHANGELOG](https://github.com/CedricTheveneau/Magic-Pill/blob/main/CHANGELOG.md), under Unreleased.
