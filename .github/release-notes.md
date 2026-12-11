<!-- release notes for v9.4.1 -->
<!-- A first draft: edit it in the version PR before merging. Its text becomes the GitHub release's. HTML comments don't show. -->

**Magic Pill 9.4.1.** The same pill and the same motion, on refactored code: smaller modules, each with one job, compared frame by frame with 9.4.0's. Also a lighter install, and two fixes to the satellites. Nothing to change in your code. Update with `npm install magic-pill@latest`.

### Changed
- The library's code, refactored with nothing changing on screen: the satellites, the goo, the morph and the host in small modules, each with one job, and what they repeated written once. With the satellites, an app has 8% less JavaScript to parse (2% with the quick start); compressed, it stays within 0.3 kB of 9.4.0's, the fix for satellites coming out small (below) included
- The forms and the calendar, refactored the same way: the fields share the code around their native control, the calendar is split into its grid, its time and its views, and what the stylesheets repeated is written once
- A lighter install: the package is 263 kB to download instead of 313 kB. The comments of its JavaScript and its stylesheets stay in the repository (each stylesheet links to its commented source), and so does this changelog. What apps ship doesn't change, and editors still show the documentation on hover

### Fixed
- An electron pressed, slid off, then pressed again no longer opens its orbitals early: the first press's timer was still running, and opened them after 0.2 s instead of the long press's 0.45 s
- In Chromium, a satellite that went into the host could come out again still small and faded: the animation that left it tucked in could be garbage-collected once finished, its end still drawn but out of reach of what stops it. The library now keeps hold of the animations that keep their end

> Checked in Chromium, and tried by hand on a Mac and an iPhone. Seen there, already in 9.4.0, and next to be fixed (9.4.2):
> - an electron going back into the pill can pass in front of another one;
> - tokens (`--mp-*`) set on `<MagicPill>` through a class don't reach its electrons: set them in its `style`, which they get, or on a parent element;
> - on an iPhone, a modal closed by a tap outside jumps to a circle instead of morphing.
>
> Firefox hasn't been tested with this version yet: please [report](https://github.com/CedricTheveneau/Magic-Pill/issues) what you see.

The full list of changes is in the [CHANGELOG](https://github.com/CedricTheveneau/Magic-Pill/blob/main/CHANGELOG.md), and the [README](https://github.com/CedricTheveneau/Magic-Pill#readme) is the reference.
