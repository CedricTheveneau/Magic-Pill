<!-- release notes for v9.4.0-rc.3 -->

**Magic Pill 9.4.0-rc.3, the third release candidate for 9.4.** Since rc.2, the three nitpicks from the fifth round of testing on an iPhone and a Mac. The page's actions changing sides now go in as a circle, and in the pill they fold away before they open on the other side. Closing a panel, the satellites come out of the pill once. Install it with `npm install magic-pill@next`; `latest` stays on 9.3.0.

### Fixed since 9.4.0-rc.2
**The page's actions changing sides**
- **Beta:** going to the other side of the pill (their side changed, or another list), the page's actions close to a circle at the pill's level first, then go in, as everywhere else: they shrank as a pill, at their own proportions
- **Beta:** in the pill, moving to its other side (`actionsSide`), they fold away where they are, the pill shrinking with them, then open on the other side: they vanished at once, then opened there

**Panels**
- **Beta:** a panel closing: the satellites come out of the pill once, at their spot beside it as it will be. Placed beside the closing panel's height, they came out of its top edge, went back into the pill, and came out again

> Checked in Chromium, frame by frame. The panel's fix was checked on an iPhone too; the rest goes through testing in Safari on an iPhone and a Mac with this candidate. Firefox hasn't been tested. Please [report](https://github.com/CedricTheveneau/Magic-Pill/issues) what you see.

The full list of changes is in the [CHANGELOG](https://github.com/CedricTheveneau/Magic-Pill/blob/main/CHANGELOG.md), under Unreleased.
