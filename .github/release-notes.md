<!-- release notes for v9.4.0-rc.3 -->
<!-- A first draft: edit it in the version PR before merging. Its text becomes the GitHub release's. HTML comments don't show. -->

**Magic Pill 9.4.0-rc.3.** <!-- One line: what this release brings. --> Install it with `npm install magic-pill@next`; `latest` stays on 9.3.0.

### Fixed since 9.4.0-rc.2
- **Beta:** leaving a page, its actions keep their size as they close to a circle and go into the pill: they turned into a circle in one frame first
- **Beta:** the page's actions going to the other side of the pill (their side changed, or another list) close to a circle at the pill's level first, then go in, as everywhere else: they shrank as a pill, at their own proportions
- **Beta:** the page's actions in the pill, moving to its other side (`actionsSide`), fold away where they are, the pill shrinking with them, then open on the other side: they vanished at once, then opened there
- **Beta:** a panel closing: the satellites come out of the pill once, at their spot beside it as it will be. Planned beside the closing panel's height, they came out of its top edge, went back into the pill, and came out again

> Checked in Chromium. Safari, Firefox and phones haven't been tested with this version yet: please [report](https://github.com/CedricTheveneau/Magic-Pill/issues) what you see.

The full list of changes is in the [CHANGELOG](https://github.com/CedricTheveneau/Magic-Pill/blob/main/CHANGELOG.md), under Unreleased.
