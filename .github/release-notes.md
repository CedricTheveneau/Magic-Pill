<!-- release notes for v9.4.3-next.1 -->
<!-- A first draft: edit it in the version PR before merging. Its text becomes the GitHub release's. HTML comments don't show. -->

**Magic Pill 9.4.3-next.1.** A lighter goo: the same pills, motion and necks, for less drawing at each frame, most of all on a crowded screen. Nothing to change in your code. Install it with `npm install magic-pill@next`; `latest` stays on 9.4.2.

### Changed
- The goo between a pill and its satellites does less work at each frame, with nothing changing on screen: its blur is set only when it changes (it holds still most of the way, and each change redraws the filter), and each pill's box and look are read once, before anything is drawn. In Chromium, 10 to 15% fewer paints while it runs
- The goo draws only around the pills a neck can reach: on a crowded screen, a satellite moving far from the others no longer makes the filter run over the space between them, nor over pills far from any neck. In Chromium, on a crowded phone screen, about 30% less time spent drawing the goo while it runs (up to half when the pill changes placement or the phone turns). The pills, their motion and their necks are drawn as before; the antialiased edge of a pill far from any neck is no longer shaded a little by the goo under it while the goo plays

> Checked in Chromium and in WebKit (Safari's engine, on a Mac), and on an iPhone: on a crowded screen, WebKit drops about a quarter fewer frames when the pill changes placement, and about half as many as a panel opens. Firefox hasn't been tested with this version yet: please [report](https://github.com/CedricTheveneau/Magic-Pill/issues) what you see.

The full list of changes is in the [CHANGELOG](https://github.com/CedricTheveneau/Magic-Pill/blob/main/CHANGELOG.md), under Unreleased.
