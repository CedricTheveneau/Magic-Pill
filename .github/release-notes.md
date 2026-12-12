<!-- release notes for v9.4.2-next.1 -->
<!-- A first draft: edit it in the version PR before merging. Its text becomes the GitHub release's. HTML comments don't show. -->

**Magic Pill 9.4.2-next.1.** Three fixes seen while trying 9.4.1: electrons that pass behind each other going in, palettes set by a class that reach the electrons, and an iPhone's modal that morphs as it closes. Nothing to change in your code. Install it with `npm install magic-pill@next`; `latest` stays on 9.4.1.

### Fixed
- An electron going back into the pill passes behind the other electrons on its way, instead of over them (several electrons out, the one further away ended): every satellite is drawn at the same level, so the later one in the page went over. The page's actions, coming out or going in, do the same
- The tokens (`--mp-*`) set on `<MagicPill>` by a class (a palette, a smaller size) reach its electrons, its page's actions, their orbitals and a sidebar's flag, as those in its `style` already did: they're drawn beside the pill, not in it, and only took its `style`. They're now in an element with no box of its own, with the host's class and tokens: the rest of the class (its place, its size, its margins) has nothing to apply to there. A class's rules for what's deeper inside the pill (`.my-pill button`) now reach what's inside them too; its rules for the pill's children (`.my-pill > *`) don't
- A pill that settled after a change (its content changing size once it was measured: a navbar folding its labels, a message rewrapping, in Safari a frame later) morphs again on its next change, instead of jumping there at once. On an iPhone held upright, a modal closed jumped to its circle, then scaled out: the settling, once over, still counted as under way, and the next change started from the size the pill already had for it

> Checked in Chromium, each fix against the code before it, on the same session. The modal's fix is for Safari on an iPhone, where it showed: that's where it needs trying. Known and not fixed yet: upright on an iPhone, that modal reaches past its last button. Firefox hasn't been tested with this version: please [report](https://github.com/CedricTheveneau/Magic-Pill/issues) what you see.

The full list of changes is in the [CHANGELOG](https://github.com/CedricTheveneau/Magic-Pill/blob/main/CHANGELOG.md), under Unreleased.
