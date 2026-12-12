# Changelog

## [Unreleased]

### Changed
- The goo between a pill and its satellites does less work at each frame, with nothing changing on screen: its blur is set only when it changes (it holds still most of the way, and each change redraws the filter), and each pill's box and look are read once, before anything is drawn. In Chromium, 10 to 15% fewer paints while it runs
- The goo draws only around the pills a neck can reach: on a crowded screen, a satellite moving far from the others no longer makes the filter run over the space between them, nor over pills far from any neck. In Chromium, on a crowded phone screen, about 30% less time spent drawing the goo while it runs (up to half when the pill changes placement or the phone turns). The pills, their motion and their necks are drawn as before; the antialiased edge of a pill far from any neck is no longer shaded a little by the goo under it while the goo plays

## [9.4.2] - 2026-12-12
Three fixes seen while trying 9.4.1: electrons that pass behind each other going in, palettes set by a class that reach the electrons, and an iPhone's modal that morphs as it closes. Nothing to change in your code.

### Fixed
- An electron going back into the pill passes behind the other electrons on its way, instead of over them (several electrons out, the one further away ended): every satellite is drawn at the same level, so the later one in the page went over. The page's actions, coming out or going in, do the same
- The tokens (`--mp-*`) set on `<MagicPill>` by a class (a palette, a smaller size) reach its electrons, its page's actions, their orbitals and a sidebar's flag, as those in its `style` already did: they're drawn beside the pill, not in it, and only took its `style`. They're now in an element with no box of its own, with the host's class and tokens: the rest of the class (its place, its size, its margins) has nothing to apply to there. A class's rules for what's deeper inside the pill (`.my-pill button`) now reach what's inside them too; its rules for the pill's children (`.my-pill > *`) don't
- A pill that settled after a change (its content changing size once it was measured: a navbar folding its labels, a message rewrapping, in Safari a frame later) morphs again on its next change, instead of jumping there at once. On an iPhone held upright, a modal closed jumped to its circle, then scaled out: the settling, once over, still counted as under way, and the next change started from the size the pill already had for it

## [9.4.1] - 2026-12-11
The same pill and the same motion, on refactored code. Also a lighter install, and two fixes to the satellites. Nothing to change in your code.

### Changed
- The library's code, refactored with nothing changing on screen: the satellites, the goo, the morph and the host in small modules, each with one job, and what they repeated written once. With the satellites, an app has 8% less JavaScript to parse (2% with the quick start); compressed, it stays within 0.3 kB of 9.4.0's, the fix for satellites coming out small (below) included
- The forms and the calendar, refactored the same way: the fields share the code around their native control, the calendar is split into its grid, its time and its views, and what the stylesheets repeated is written once
- A lighter install: the package is 263 kB to download instead of 313 kB. The comments of its JavaScript and its stylesheets stay in the repository (each stylesheet links to its commented source), and so does this changelog. What apps ship doesn't change, and editors still show the documentation on hover

### Fixed
- An electron pressed, slid off, then pressed again no longer opens its orbitals early: the first press's timer was still running, and opened them after 0.2 s instead of the long press's 0.45 s
- In Chromium, a satellite that went into the host could come out again still small and faded: the animation that left it tucked in could be garbage-collected once finished, its end still drawn but out of reach of what stops it. The library now keeps hold of the animations that keep their end

## [9.4.0] - 2026-12-05
The Electron, in beta (`magic-pill/satellites`): electrons, their orbitals and the page's actions around the pill. Also a navbar that folds its label when the pill has no room for it, `--mp-radius`, `PillProgress`, and a sidebar's flag that comes out as a droplet. Nothing to change in your code.

### Added
- `--mp-focus-ring`: the keyboard focus ring's colour on the pill's actions, electrons and orbitals
- `--mp-radius`: the pill's corners (half the one-line pill's height by default). Smaller gives a rounded rectangle at any size, a sidebar or a toolbox included; a pill closed to a circle, an electron and its orbitals stay round
- `--mp-rows-actions-align`: where a notification in rows (`layout="rows"`) puts its actions under the message: `start`, `center` (the default) or `end`, following the text direction
- **Beta:** the Electron, in an optional entry, `magic-pill/satellites`: a small round pill that splits out of the host to keep a background activity in reach. `pill().electron()`, `updateElectron()` and `endElectron()`; on `<MagicPill>`, `satellites`, `pathname`, `electronSide`, `electronLine`, `keepElectronsOut`, `electronEnding` and `arrange`. It's tucked into the pill on the page that started it and while a notification has the pill, a tap goes back to that page, and the pill and its electrons stay centred as a group
- **Beta:** an electron's orbitals, its quick actions fanned out around it (`orbitals` on `pill().electron()`): opened by a long press (slide to one and release to run it), hovering with a mouse, or a tap (`orbitalsOpenOn`, with a first orbital going back), and the keyboard as a menu. On an arc away from the screen's edge, clear of the pill and the other electrons; when they don't all fit, a wheel that turns with the mouse wheel, a drag along it or the arrow keys, and stays open until a tap away. `orbitalLabels`, `orbitalsStayOpen`, `backLabel`, and the tokens `--mp-orbital-size`, `--mp-orbital-distance`, `--mp-orbital-spread`, `--mp-orbital-stagger`, `--mp-hover-delay` and `--mp-long-press`
- **Beta:** the page's actions, the design's wide atom: `usePillActions()` (from `magic-pill/satellites`) and `pill().setActions()` set one or more actions for the current page, next to the pill. `actionsStyle` (`"detached"`, a pill of their own that comes out of the host with the goo, or `"inside"`, after a divider), `actionsSide` (`"start"`, `"end"` or `"beside"`), `actionsOrientation` (`"auto"`, turning across when room runs out, `"horizontal"`, `"vertical"`) and `actionsLabel` on `<MagicPill>`
- **Beta:** `actionsWheel` on `<MagicPill>`: short of room, the page's actions show what fits and the others turn in, like the orbitals' wheel (a mouse wheel, a drag, a swipe or the arrow keys, each one snapping into place, the ends that hide some fading out), instead of turning across; in the pill, the cut starts right at the divider. And `nearestToPill` (`"actions"`, the default, or `"electrons"`): which are nearer the pill on a side they share
- **Beta:** `avoidPills` on `<MagicPill>` (`true` by default): the satellites keep clear of the other pills on the screen. Over one (on a phone, the docs' sidebar), the page's actions go to the other side of the pill, then turn across, then (with `actionsWheel`) show fewer; when none of these is clear, the layout that covers them least
- **Beta:** `orbitalsMore` on `<MagicPill>`: how a wheel of orbitals says there are more past its ends. `"peek"` (the default, as before: the next one peeks out faintly where there's room), `"dots"` (small dots by the end orbital, one per orbital past it, up to three) or `"count"` (a small pill with how many, which turns the wheel a page that way when pressed)
- `labels` on `<PillNavbar>`: which labels show at rest. `"auto"` (the default) shows the current page's while the pill has room for it and folds it when it doesn't, `"current"` always shows it, `"closed"` shows none. An electron stays in the pill's row when the navbar can fold to make room, and only goes above it when it still doesn't fit
- `PillProgress`: a progress ring around a value or an icon, in the text colour (`--mp-progress-size`, `--mp-progress-width`)
- The split's tokens, for a sidebar's flag: `--mp-duration-split` and `--mp-duration-join` (the enter and exit durations by default), `--mp-ease-split` (`bouncy`, the default, `pop`, `smooth` or any CSS easing), `--mp-goo` (`12`; `0` for no neck) and `--mp-electron-start` (`0.15`, a droplet)

### Fixed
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
- An electron coming out next to a navbar that folds its label for it (`labels="auto"`, on a phone) stays in the pill's row again, the label folding as the electron grows out of it: the pill used to jump shorter before the electron was there (its room capped it before the label had folded), and since the satellites plan from the pill open or folded, an electron that would fit beside the folded pill went above it instead
- Switching the page's actions into the pill (`actionsStyle`) no longer shows them twice: their own pill goes back into the host as when they hide, then they open in the pill. Out of it, they fold away in the pill before their own pill comes out of it, from the pill's edge (it showed at full size at once). In the pill, they open out of nothing as they come and fold away before they go, the pill following its content: it used to jump to its new length at once, and the navbar takes their room back as they fold away
- An electron's orbitals follow it while they're out: when it moves with the pill (on a phone, Safari's toolbar folding as the page scrolls; the group re-centring), they stayed where they had opened, apart from it, and went back in towards where it had been. They move with it at every frame, on the same arc, their opening or closing going on
- Placement changes run lighter: as the pill closed and opened, a navbar that folds by itself and the satellites laid out up to three hidden copies of it at every frame, for answers that don't change while it morphs (125 copies per change in the demo, now 27). The navbar checks again only when something it depends on changed (the pill's markup, the screen's size, the page's root, fonts loading); the satellites measure the host's open size once per placement and screen size on its way
- Turning a phone sideways, the satellites come out of the host in one go: they came out as the host slid to its new spot, followed it one way, then went back the other way to theirs (the electron 642 → 491 → 675 px). Out of a host that slides against their way out, they now wait for it to get there, then come out of its edge
- The satellites re-plan sooner once the window stops changing size: they waited 200 ms after its last change, a pause you could feel once you let go; now 120 ms, still after a drag (one change per frame)
- A sidebar's flag comes out with lighter goo: its overlay covered the whole sidebar (as tall as the screen) and its filter worked on four times that, at every frame, slow on a phone. It now covers the flag and the part of the sidebar a neck can reach (about nine times fewer pixels filtered), and every goo filter works on its overlay, not twice its width and height
- A wheel of orbitals turns from anywhere on its track on a phone: a finger had to land on an orbital (44 px) to turn it, and a swipe starting between two of them closed them, or scrolled the page. A finger now turns it from anywhere on the arc, between the orbitals and a little outside them, and neither the track nor the orbitals scroll the page; a tap on the track, off the orbitals, still closes them. With a mouse, nothing changes
- A form in the pill itself keeps its field usable on a phone: its submit button's label took the room, and the field was squeezed to a few letters (an e-mail subscription, 60 px on a 393 px screen, nothing at all in a narrow card). Short of room, the button folds its label to its icon, still its name; the field gets it back (184 px). Not while the pill is still growing (out of a circle)
- A notification in rows (`layout="rows"`) is as wide as what it shows: a wrapped message kept its box as wide as a message can be (`--mp-message-width`), so the pill looked too wide for it, with a gap after its lines. The message fits its longest line, measured on a copy of the pill as it ends up. The actions under it are centred in the pill, instead of lining up with the text; `--mp-rows-actions-align` (`start`, `center` or `end`) lines them up elsewhere
- The calendar's and `PillDate`'s labels start with a capital in languages that write days and months in lowercase: "Jeudi 24 décembre 2026", "Décembre 2026", "Déc." (was all lowercase in French)
- A modal no longer shows a focus ring on its first button as it opens after a click or a tap ("Delete", in a question about deleting): the dialog itself takes the focus, as a panel does, and the first Tab reaches the button, with its ring
- The page's actions in the pill, with their wheel, leave the navbar its room first: they show what fits next to it with its label open (or, when not even one does, next to it folded), the rest in their wheel. A navbar now folds its label when what's beside it in the pill leaves it no room, instead of being squeezed
- An electron, its orbitals and the page's actions take the tokens set in the host's `style`: the adaptive glass, the light following the pointer, the readability veil and the rest applied to the main pill only (they're pills of their own beside it, so they didn't inherit them)
- A navbar with `labels="auto"` and satellites could fold and unfold its label every frame, the satellites moving back and forth with it until a phone's page crashed (two electrons and four actions with a wheel, next to the docs' sidebar): they now plan from the host open, if they fit beside it so, or folded, never from the length it has as the label moves
- Another list of page actions resizes their pill where it is, sliding with the host as the group re-centres: it used to close to a circle, open with the new list, then close again to follow the host. A column of actions next to a bottom pill grows up from the pill's level, instead of jumping up and growing down; actions that turn for a new list close to a circle from where they were, not off to one side over the host
- Scrolling on a phone no longer sends the electrons back into the pill and out again: Safari's toolbar shrinking moves the pill and every satellite's row with it, which was taken for a new spot
- An electron that ends as a notification comes (an upload that ends with "Your file is uploaded") goes back into the pill's centre with the others as the pill closes, instead of shrinking on its own next to it as if it popped
- An electron and the page's actions come out from behind the pill and go back in behind it: they were drawn over it, so an electron's face (its ring, its time) showed on top of the pill as it joined. Their orbitals stay under them, and the goo's necks under them all. An electron's face fades once as it goes back in, instead of fading, showing again and fading a second time
- An electron shows its keyboard focus ring in apps with their own global `:focus-visible` rule: the app's ring was drawn outside it, in its colour, and the pill hid it. The rings on the pill's actions, electrons and orbitals now stay the library's, and `--mp-focus-ring` sets their colour
- A pill closing its panel goes to its size in one motion when its navbar folds its labels for the room it has: it shrank, then jumped as the labels folded. The navbar decides as the pill's presence changes, and the pill measures where it's going as it ends up (on a copy with no transitions); if its content still changes size meanwhile (a label opening under the pointer), it gets there smoothly instead of jumping
- Opening an electron's orbitals no longer stutters: each orbital's goo ran an SVG filter over the whole screen; it now only covers the two pills it joins (60 frames a second where it fell to about 30, with frames of up to 180 ms)
- Two electrons given an empty `id` are two electrons, instead of one flickering between them
- The page's actions grow away from the pill when an action's label opens on hover, instead of over it
- When the host changes placement or turns, its electrons and actions tuck in while it travels and come out at its new place; one that changes side or row goes back into the pill and out again, instead of sliding across it or jumping; the page's actions turning (across or back) close to a circle at the pill's level, turn, and open again the other way, as the pill does when it changes placement
- An electron's orbitals bulge out of its centre one after the other and fold back into it, quicker than they came and in the other order, as the design drew them. Next to another electron, two of them used to slide sideways into each other above it, merge and vanish; the electron's shadow flickered as they opened, and on the glass themes they switched colour at the end. On their way back, they're out of reach (a pointer over them can't hold them); when their electron ends from one of them, they're in at once; on their way out, one under the pointer doesn't light up
- With the orbitals open (they stay open after an action), a press on the electron slides onto one at once, instead of waiting for a long press again: it only worked once until a tap away
- For a notification, the electrons and the actions go into the pill with it, once their content has faded, instead of staying out while it closes and then chasing it; back from the notification, they come out once the pill has grown back, not out of a half-grown pill
- Beside the pill, the actions and the electrons make a row of their own, clear of each other and kept on the screen (on a phone, four actions covered the second electron and could run off the screen); automatic actions turn across there when the row is too long, and a row that still doesn't fit wraps into a further one
- The actions slide with the group (gathered to spread, another satellite coming or going), instead of jumping; and whether they turn across is decided again once a resize settles, not only after a render
- An orbital's label is a small pill of the electron's look (its theme and colours), instead of always light on dark
- A navbar too long for its pill scrolls inside it, instead of its last items being cut off: a sidebar's, and a horizontal one once its labels have folded; where the browser has scroll-driven animations, the ends that hide some fade out
- An electron and the page's actions come out of the pill and go back into it as the orbitals do, drawing themselves the whole way: on the glass themes they no longer switch colour at the end; changing sides, they no longer flicker between going in and coming out. For a notification, they go into the pill's centre as it closes to a circle
- The actions go into the pill and come out of it with the goo when `actionsStyle` changes, instead of disappearing; turned while they were in, they come out turned, instead of at their old shape first. Two satellites passing each other (`nearestToPill` changed) melt together as they meet
- An electron's orbitals keep clear of the page's actions, as they do of the other electrons
- With `avoidPills`, an electron's orbitals also keep clear of the other pills on the screen, as the electrons and the actions do: on a phone, the timer's orbitals no longer open over the docs' sidebar
- When the group gathers again (an electron coming or going, the actions changing), the satellites no longer slide across whole: the page's actions close to a circle where they are, move, and open at their new spot; an electron goes down to a droplet, moves, and grows back (a nudge of a few pixels still slides)
- An electron and the page's actions come out of the pill as a droplet, as the design drew it: drawn out small on the goo's neck (following the pill as it slides to make room), growing to their size as they come free, then showing their content; going back in, the same played backwards. A sidebar's flag does the same, out of the sidebar's edge. `--mp-electron-start` is now `0.15` (a droplet); `--mp-ease-split`, when set, still picks the curve
- An electron's orbitals come out from behind it and go back in behind it, instead of over what it shows
- When the screen changes (a phone turned), satellites with a new side or row (keeping clear of another pill, or for lack of room) go there through the pill once it has settled, instead of jumping there as it resized; and a phone turned back upright no longer leaves the pill squeezed by the room its satellites had taken in landscape
- With electrons or actions out, a pill changing placement keeps the room and the spot it has with them through the trip, at its new placement: it opens there at its size, and they come out with nothing else moving. It used to slide to the centre as it closed, open wide, then shrink and slide as they came out (and, at a -start or -end placement, travel without its shift and jump by it at the end)
- A navbar's current label no longer folds while the pill is a circle on its way to another placement: the pill opened at its new place with the label folded, and grew by it with a jump once open
- An electron (or the page's actions) going back into the pill as the group gathers again goes to the pill's end where it now is, instead of where it was when it set off: it ended inside the pill, over its last item, with a doubled shadow at its end
- With electrons or actions out, a pill changing placement goes there through the circle in one movement, from and to any placement: it used to jump across the screen as it closed (to or from the top and bottom, the start and end placements, between the bottom and a side), laid out for its new placement while still at its old one. Next to another pill of the same side, it no longer flashes aside as it sets off
- A satellite going into the pill (or coming out of it) does so inside the pill: the page's actions standing upright beside it went in level with their own middle, above the pill, by the electron, and came out there too
- **Beta:** leaving a page, its actions keep their size as they close to a circle and go into the pill: they turned into a circle in one frame first
- **Beta:** a satellite told to go back in while it's still coming out goes in from where it's drawn: the page's actions, switched into the pill as they came out, went in as a dot off to the side of the pill, showing where they had waited
- **Beta:** the page's actions opening in the pill: the pill re-centres in step with them, so its far end (and an electron beside it) moves once, by the difference. Its slide ran ahead of its growth: its far end went 25 px in, then back
- **Beta:** the page's actions in the pill resize their row for another list (two, then four), the pill and the satellites following, and a shorter list shrinks over the ones leaving before they go, as their own pill does: it changed in one frame
- **Beta:** the page's actions going to the other side of the pill with another list go into the pill at the size they had, and come out on the other side at their new size: they took the new size at once where they were, over the pill
- **Beta:** the page's actions turning from a column to a row slide to their spot from the circle they closed to: once a circle, they went back up to the column's top and slid down again
- **Beta:** a panel opening with no room for the electrons beside it waits for them to go into the pill, then opens to its full length in one motion: it opened part way as they went in, then widened again once they were in
- A panel closing gives the focus back to its trigger before the pill measures the size it closes to, so it closes in one motion with the label the focus opens: it closed without it, then grew again as the label opened (an electron beside it went in, then out again)
- A form in the pill itself, short of room, gives its submit button's live label ("Adding you…") the room while it's sent, and the field takes it back once it's done or refused, in one resize each way: the label was folded and cut, then squeezed as it opened
- **Beta:** a panel opening while the electrons go into the pill for it (no room for them beside it) waits for them with the pill as it was, then opens as it always does: it showed its panel in the small pill while they went in
- **Beta:** the page's actions in a row of their own above or below the pill (`actionsSide="beside"`) resize for another list from the end lined up with the pill: their new size jumped in at once
- **Beta:** the page's actions in the pill, cut short by their wheel, no longer grow for a moment the first time another list comes: their row resized from the length it had before the wheel cut it, then shrank back
- **Beta:** the page's actions switched into the pill, left behind by a page change, or going in for a panel that has no room for them beside it, close to a circle where they stand, then go in as one (the pill waits for them before it takes the next page's shape, and the panel before it opens); switched out, or back on their page, they come out as a circle and open to their pill, then their content shows. The circle is at the pill's level: a column of actions beside a bottom pill closes down to it and goes in from there. They went in as a small pill, at their own proportions
- **Beta:** the page's actions going to the other side of the pill (their side changed, or another list) close to a circle at the pill's level first, then go in, as everywhere else: they shrank as a pill, at their own proportions
- **Beta:** the page's actions in the pill, moving to its other side (`actionsSide`), fold away where they are, the pill shrinking with them, then open on the other side: they vanished at once, then opened there
- **Beta:** a panel closing: the satellites come out of the pill once, at their spot beside it as it will be. Planned beside the closing panel's height, they came out of its top edge, went back into the pill, and came out again

### Changed
- **Beta:** `actionsWheel` is on by default for the page's actions in the pill (`actionsStyle="inside"`): short of room, they show what fits next to the navbar and turn the rest in their wheel; `false` shows them all. Still off by default for a pill of their own
- A navbar whose current page's label has no room folds it (`labels="auto"`, the new default), instead of the pill cutting its last items off. `labels="current"` keeps the old behaviour
- A sidebar's flag comes out of the sidebar's edge as a droplet, with goo: a neck forms between them, stretches and snaps, on a bouncy curve, and it goes back into the sidebar the same way. It no longer pops in at its spot with a short bridge, nor scales in and out. With reduced motion it still fades. On the glass themes, its blur waits until it's clear of the sidebar

## [9.3.0] - 2026-11-27
A token for the content's fade, the built-in icons deprecated, and two fixes. Nothing to change in your code: the icons still work as before, and leaving them can wait until the next major version.

### Added
- `--mp-duration-fade` (`150ms`): how long the content takes to fade out before the pill shrinks, and in once it has grown, like the other duration tokens

### Deprecated
- The twelve built-in icons (`ArrowIcon`, `BoxIcon`, `CheckIcon`, `CloseIcon`, `CouponIcon`, `DocumentIcon`, `HelpIcon`, `InfoIcon`, `MailIcon`, `PhoneIcon`, `PlusIcon`, `UndoIcon`) and `IconProps`: bring your own icons, any React content fits an icon slot (README, "Icons"). They still work, unchanged, and go in the next major version. The defaults the library draws itself stay

### Fixed
- React 18 no longer warns about `useLayoutEffect` when the pills render on the server (L31)
- An `<img>` in an icon slot (a notification's, an action's, a field's) is sized like an `<svg>`, 1em square, instead of its file's own size

## [9.2.0] - 2026-11-26
Placement changes through the circle, and new layouts for notifications: in rows on any host, and as cards or flags in a sidebar. One default changes: a pill whose placement changes now closes to a circle, travels, and opens at its new place; `moveThroughCircle={false}` keeps the old travel at full size. Nothing else to change in your code.

### Added
- `moveThroughCircle` on `<Pill>` and `<MagicPill>` (default `true`), see Changed
- Notifications in rows: `notificationLayout="rows"` on `<MagicPill>`, `layout: "rows"` on a notification (it wins over the host's), or `layout="rows"` on `<PillNotification>`. The actions go under the message when they need the room (the message wraps, or there's an action and a panel's trigger), lined up with it; one action beside a short message stays on its line. On every host. A sidebar slides to and from a notification in rows with `swap="always"`, turning as it goes
- Notifications as cards, in a sidebar: `notificationLayout="card"` or `layout: "card"`. A column of the sidebar's width, at least `--mp-card-width` (`12.5rem`): the icon on top, the divider across, the message centred, the actions full width with their labels. The sidebar stays vertical, through the circle, or sliding with `swap="always"`. A horizontal host shows it in one row
- A sidebar's flag: `notificationLayout="flag"` or `layout: "flag"`, on a `left` or `right` host with a base layer. The sidebar stays, usable, and the notification comes out of its edge as a pill of its own (`data-layout="flag"`), next to the navbar item it's about (`at`, its `href`) or in the middle. It pauses while pointed at or focused, slides to the next one and moves to its section, and opens its panel beside the sidebar. Its motion, a pop out of the sidebar with a short bridge while they part, will follow the Electron's once it's designed. Elsewhere, a flag shows in the pill itself
- Navbar links carry `data-href`, their item's `href` as given (the rendered one may carry the app's base path)

### Changed
- A pill whose placement (or orientation) changes goes there through the circle: it closes to a circle where it is, the circle travels, and it opens at its new place, instead of travelling at full size while its content is laid out for the new place. Nothing jumps, even from the bottom of the screen to a side, where it turns vertical inside the circle. `moveThroughCircle={false}` travels at full size as before; with reduced motion it still changes place at once
- A sidebar host (`placement="left"` or `"right"`) shows its notifications as horizontal pills, like any other host: it turns horizontal while it's a circle, and back once they're gone. Between its base layer and a notification, it goes through the circle even with `swap="always"`, unless the notification is in rows or a card

### Fixed
- A vertical pill at rest is a circle: it kept the width of its hidden content (an oval as wide as the sidebar's labels)
- A pill that hides plays its whole exit on iOS: when the page scrolled and Safari's toolbar folded away at the same time, the viewport's change restyled the page and cut the exit's transitions short, so the pill vanished at once. The exit (the content fading, the scale and the visibility) is now played by script on top of the stylesheet, with the same timings; a pill asked back mid-way grows back from where it was, as before
- Form fields draw their focus ring for the keyboard only: browsers matched `:focus-visible` on text fields, lists, steppers and code fields even after a click or a tap. A field focused with a pointer now gets `data-pointer-focus`, and `forms.css` leaves it without a ring (the caret shows where typing goes). Tabbing to a field still draws it. An app's own global `:focus-visible` outline no longer shows on the bare controls either (text fields, the stepper's value, a list's options): browsers drew it after a click, and with the keyboard it doubled the field's ring

## [9.1.1] - 2026-11-26
A fix for Next.js apps. Nothing to change in your code.

### Fixed
- `magic-pill/forms.css` builds with Next.js's Turbopack (and anything else that uses Lightning CSS): 9.1.0 failed the whole build with "Invalid pseudo class after pseudo element". The open list's rule now reads `select:open::picker(select)`, with the same effect, and a test keeps every stylesheet clear of it

## [9.1.0] - 2026-11-25
Themes (frosted glass, Liquid Glass, yours), forms and a calendar, scenes, and pills that make room for each other. Nothing to change in your code: forms, themes and the calendar are optional, each with its own stylesheet.

### Added
- Pills with the same fixed placement make room for each other instead of overlapping: the first one set up keeps its spot, the next ones line up after it (below it at the top of the screen, above it at the bottom, further in from the edge on the sides), and take its place when it hides or unmounts. An open panel covers the others. On by default, for `<MagicPill>` hosts too; `ladder={false}` leaves a pill out
- Themes: the `theme` prop on `<Pill>` and `<MagicPill>`, written to `data-theme`. `glass` and `liquid` come in an optional stylesheet, `magic-pill/themes.css`; any other name is yours to style, on the same glass if you like
  - Set through tokens: `--mp-tint`, `--mp-status-tint`, `--mp-frost`, `--mp-panel-frost`, `--mp-rays`, `--mp-light`, `--mp-light-angle`, `--mp-light-color`, `--mp-vibrancy`, `--mp-readable`
  - Text stays readable whatever the page shows behind the pill, with no script: a veil worked out from the pill's own colour. `--mp-readable: 0` opts out
  - `<PillOptics />`, rendered once, for what CSS can't do: refraction (`--mp-refraction`, `--mp-edge`, `--mp-fringe`; Chromium only), a light that follows the pointer (`--mp-light-follow`), and adaptive tinting, which takes the colours of the page behind the pill and turns it light over light pages (`--mp-adaptive`, `--mp-adaptive-surface`, `--mp-adaptive-on-surface`)
  - `--mp-action-glass: 1` makes the actions of the same glass as the pill: the light on their edges and, with `<PillOptics>`, their own refraction and frosting
  - Solid when the system asks for less transparency, more contrast or forced colours, and where the browser can't draw it
- The modal's backdrop: `--mp-backdrop-blur` blurs the page behind it, and `backdrop="glow"` (with `magic-pill/themes.css`) adds two soft lights drifting over it (`--mp-glow-1`, `--mp-glow-2`, `--mp-glow-duration`), still with reduced motion. Any other `backdrop` is written to `data-backdrop`, for one of your own
- `--mp-action-rim`, `--mp-action-current` and `--mp-on-action-current`: an outline for the actions, and the current page's own colours. Together with `--mp-action`, they make actions solid or see-through on any theme
- Text and action colours for each variant: `--mp-on-neutral`, `--mp-on-success`, `--mp-on-danger` (the text), `--mp-neutral-action`, `--mp-success-action`, `--mp-danger-action` (the actions) and `--mp-on-neutral-action`, `--mp-on-success-action`, `--mp-on-danger-action` (the actions' text), on every theme. They default to `--mp-on-surface`, `--mp-action` and `--mp-on-action`, so nothing changes without them
- Panels: `titleAction`, an action at the end of the title's row, and `footer`, actions before the close button, which is then an outline. In notifications' `panel` too. Tokens: `--mp-accent`, `--mp-on-accent`, `--mp-close`, `--mp-on-close`, `--mp-close-rim`
- Several panels in one pill: a `name` on `<PillPanel>`, the same `panel` on `<PillPanelTrigger>`, and `openPanel(name?)` and `closePanel()` from `usePill()`
- Navbar items that are actions (`{ onClick, label }`) or that open a panel (`{ panel, label }`), next to links. `NavItem` is now one of `NavLinkItem`, `NavActionItem` and `NavPanelItem`
- Scenes: `scene` on `<Pill>`, or on `<MagicPill>` for its base layer, names what it shows. When it changes, the pill goes from one content to the other through the circle, or sliding (`sceneChange="slide"`; `swap="always"` on the host), instead of jumping
- Forms, in an optional `magic-pill/forms.css`: fields on native controls, with no dependency, for panels and for the pill itself. The browser's validation shows under them, and the pill stays above the on-screen keyboard
  - `PillForm` (`look`: solid, soft or outline, for every kind of field, open lists and calendars included, which are of the same glass as the pill on the glass themes; `layout`; `errors`; `disabled`; `busy`), `PillInput` (12 types, icons, suffixes, suggestions), `PillTextarea`, `PillSelect`, and `PillField` for a control of yours
  - Tokens that follow the actions by default: `--mp-field`, `--mp-on-field`, `--mp-field-rim`, `--mp-field-size`, `--mp-field-radius`, `--mp-field-gap`, `--mp-field-scheme`, `--mp-placeholder`, `--mp-label-font`, `--mp-label-style`, `--mp-label-weight`, `--mp-error`, `--mp-list`, `--mp-on-list`, `--mp-picker`
  - `PillSlider`, `PillSwitch`, `PillCheckbox`, `PillChoices` (a list, one bar where the choice slides, chips; one or several), `PillStepper` and `PillFields`. Tokens: `--mp-track`, `--mp-track-size`, `--mp-thumb`
  - `PillCode` (a one-time code), `PillFile` and `PillColor`
  - `PillDate`, with an optional `magic-pill/calendar.css`: a calendar in the pill's language for dates, months, weeks, times, and dates and times, in a popover or `inline`, with the native inputs' values, in the reader's language and with the keyboard
  - `PillFormPanel`: a panel that is a form. It sends, waits, closes, or says what went wrong
  - `PillSubmit`, the action that sends a form and says so meanwhile: `busyLabel`, one label or several that follow one another, also on `PillFormPanel`. `onSend` on `PillForm` gets the data, waits, and says what went wrong
  - A form of the base layer that's being filled in isn't replaced by a notification, which waits for its panel to close

### Changed
- A pill's open panel sits one level above the other pills (`--mp-z-index` + 1) until it has closed
- A panel's close button shows its icon, and its label on hover and focus, like the other actions. `closeExpanded`, on `<PillPanel>` or in a notification's `panel`, always shows it
- Colours change together: the text's and the actions' now fade like the pill's
- TypeScript: `NavItem` is a union now, so an `interface` can't extend it: extend `NavLinkItem` instead
- Size, measured and checked in CI: the quick start (`MagicPill` + `pill()`) adds about 10.2 kB of gzipped JavaScript and 3.1 kB of gzipped CSS to an app; a hand-written `Pill` with its parts, about 6.2 kB of JavaScript. A form panel adds about 3.2 kB to the quick start, and the calendar about 5 kB, only for apps that use them

### Fixed
- A notification triggered with the keyboard from inside the pill (an action of the base layer, for instance) never timed out: the pill thought it still had the focus
- A panel's footer changed colour at once when the variant changed, ahead of the pill
- An action with no icon had more space after its label than before it
- A scrolled panel's text showed again under its close button
- A navbar too wide for its pill (a narrow screen, a long label) pushed its last items out of it: the open label folds while another item is pointed at or focused with the keyboard, and a label that still has no room ends with an ellipsis

## [9.0.0] - 2026-11-23
9.0.0 is the first stable release of Magic Pill; earlier versions are deprecated (upgrading from 8.x: [MIGRATING.md](./MIGRATING.md)). It's a breaking release with a new API, but most apps get shorter.

### Added
- The pill primitive: `Pill` with its parts `PillIcon`, `PillDivider`, `PillMessage`, `PillActions`, `PillAction`, `PillPanel` and `PillPanelTrigger`, plus the `usePill()` hook to write your own templates
  - Presence levels (`hidden`, `rest`, `compact`, `expanded`, `panel`), controlled or not
  - Placements: `inline`, fixed at an edge or corner, or `overlay` (a native modal `<dialog>`)
  - Horizontal or vertical orientation, and `neutral`, `success`, `danger` or custom variants
  - Stateless parts and `PillAction` can be rendered by React Server Components without becoming client code
  - The pill animates its real size, width and height together: a message that wraps to several lines, a panel opening or closing, a sidebar's labels unfolding. Its corners stay right at every frame: half the one-line pill's height, so a taller pill is a rounded rectangle, up to `--mp-radius-panel` for a panel
  - Vertical pills line their items up along the screen edge they sit on (`left` or `right`), and a right-hand sidebar opens its labels towards the middle of the screen, so the icons stay in line; mirrored in right-to-left pages. The `--mp-align` token (`start`, `center`, `end`) changes the alignment; an inline vertical pill stays centred
  - When its `placement` changes, the pill travels to its new place from where it was, resizing on the way (e.g. into a sidebar), instead of jumping there: handy for a pill that follows the scroll, or a guided tour
  - The overlay pops in and scales out like any other pill, and its backdrop fades in and out, in every browser. The dialog closes once its exit has played; its actions stop responding at once. With reduced motion, it all fades briefly
  - `closeOnBackdropClick` closes the overlay (or its panel first, like Escape) with a click outside it. Off by default
  - The panel grows out of the pill (upwards from a bottom pill, sideways from a sidebar) and closes back into it. Its content fades in as it grows, behind an edge that fades out as the panel settles, instead of appearing all at once
- Link actions take a `linkComponent` (e.g. Next's `Link`) and only render relative, `http(s):`, `mailto:` and `tel:` URLs. Any other scheme, such as `javascript:`, renders no link
- Templates built from those parts:
  - `PillNotification`: icon, message, an action (`onClick` or `href`) and an optional expandable panel. Every content is a React node, so nothing is parsed as HTML any more
  - `PillNavbar`: a `<nav>` of icon links for any router (`pathname`, `linkComponent`). Items match whole path segments (in linear time, whatever the URL), the longest match wins, and the active link gets `aria-current="page"`
- `<MagicPill>` and `pill(name)`: mount the host once, then call `pill().notify({...})` from anywhere, including outside React. This replaces the 8.x Context, Provider and Initializer (about 135 lines of user code)
  - Notifications queue first in, first out, take the pill over, then hand it back to the host's **base layer** (its children, e.g. a `PillNavbar`), so navbar and notifications are no longer exclusive
  - `update(id, patch)`, `dismiss(id?)`, `clear()`, and `notify()` with an existing `id` to update in place
  - `duration` per notification or on the host (`Infinity` keeps it). The countdown pauses while a mouse or pen hovers the pill, on keyboard focus, with an open panel and in a hidden browser tab. A tap doesn't pause it
  - Action clicks dismiss the notification unless the handler calls `event.preventDefault()`; `onDismiss(id, reason)` reports `timeout`, `action`, `dismissed` or `cleared`
  - `render` for your own template, which keeps the queue, timing and animation
  - `expanded: true` on a notification's action (or its panel trigger) keeps its label open, not only on hover and focus, so phones show it too
  - Several named hosts per page (`<MagicPill name="sidebar">`), and `idle="rest"` for a discreet resting circle
  - Shape changes: the next notification in the queue replaces the current one in one movement, without closing the pill: the current one slides out through the top while the pill resizes, and the next one comes in from the bottom (the other way round for a pill at the top of the screen). Other changes (the navbar and a notification) collapse to a circle, swap the content there and grow back: the content fades out before the pill shrinks, and in once it has grown, so text never rewraps or gets cut off along the way. `swap="always"` slides between the base layer and notifications too, so it all feels like one pill; `swap="never"` uses the circle everywhere. With reduced motion, the pill fades instead
  - Announcements go through a separate live region, so a hidden pill can leave the accessibility tree
  - On the server, `pill()` does nothing (it warns in development), so requests never share notifications
- `usePillQueue(name)`: the queue as a hook, to build your own host
- Twelve icons as components (`ArrowIcon`, `BoxIcon`, `CheckIcon`, `CloseIcon`, `CouponIcon`, `DocumentIcon`, `HelpIcon`, `InfoIcon`, `MailIcon`, `PhoneIcon`, `PlusIcon`, `UndoIcon`): drawn in `currentColor`, decorative by default
- A new stylesheet, `magic-pill/styles.css`:
  - every rule sits in a `magic-pill` cascade layer and targets `data-mp` attributes, so your own CSS overrides it without `!important` and no class names collide;
  - global resets on links and buttons, such as `a { color: inherit }` or `button { background: none }`, leave the actions alone: their look lives on an inner `[data-mp="action-body"]`;
  - it loads no fonts (it uses your page's fonts unless you set `--mp-font-text`/`--mp-font-accent`);
  - it's sized in `rem`, fits phone screens and safe areas, and supports reduced motion and forced colours;
  - labels open on hover only on devices that can hover, so a tapped action doesn't stay open on touchscreens;
  - the pill pops in and scales out from its centre; `--mp-scale-origin` changes that (e.g. `bottom` to come out of the edge a bottom pill sits on)
- A migration guide from 8.x, [MIGRATING.md](./MIGRATING.md), shipped in the package
- The README is rewritten for v9: quick start, notifications, the host and its base layer, the primitive, React Server Components, styling and tokens, accessibility and security

### Changed
- The published JavaScript is readable (not minified) and has no source maps: your bundler minifies it, so it doesn't change what your app ships. The package is about 253 kB unpacked (201 kB for 8.1.0, minified and with source maps)
- The danger colour is darker (`#c2303e` instead of `#fc5d6a`), so the light text on it meets WCAG AA contrast
- Size, measured and checked in CI: the quick start (`MagicPill` + `pill()`) adds about 8.25 kB of gzipped JavaScript and 2.45 kB of gzipped CSS to an app (both minified, as your bundler does); a hand-written `Pill` with its parts, about 3.8 kB of JavaScript, most of it the size animation

### Removed
- The 8.x API: the `pillData` prop and `mode`, the types (`MagicPillType`, `Mode`, `NotificationIcon`, `CTAIcon`, `MagicPillNotification*`, `MagicPillNavbar*`), the 15 handlers (`updateMode` … `handleActiveNavItem`), `Icons`, `CTAIcons`, `getIconComponent` and `defaultPillData`
- The 8.x stylesheet: its `.magicPill`/`.CTA`/… classes, the `--mp__*` variables and the Google Fonts `@import`. The `magic-pill/magicpill.css` and `magic-pill/dist/magicpill.css` paths now serve the new stylesheet
- Raw HTML content: `info.content` was injected with `dangerouslySetInnerHTML`. Contents are React nodes now

## [8.1.0] - 2026-11-19
A maintenance release: bug fixes, accessibility, a modern build and an up-to-date toolchain. Imports, props and the documented stylesheet path are unchanged.

### Added
- Accessibility: screen readers announce notifications (the pill is a polite live region, with `role="status"` in notification mode)
- Accessibility: the auto-hide also pauses while the pill holds keyboard focus, not only on hover
- Accessibility: with `prefers-reduced-motion: reduce`, the entry and exit animations become short fades without the overshoot, and size transitions are instant
- Accessibility: the info toggle exposes `aria-expanded` and `aria-controls`
- An `exports` map: `magic-pill`, the stylesheet at the existing `magic-pill/dist/magicpill.css` and at `magic-pill/magicpill.css`, and `magic-pill/package.json`
- `"sideEffects": ["*.css"]`, so bundlers can tree-shake the JavaScript while keeping the stylesheet
- README: requirements, an accessibility section, and a note on the Google Fonts `@import`, which Next.js 16's default bundler (Turbopack) drops

### Changed
- `react` and `react-dom` (>= 18) are now the only peer dependencies. `next` and `typescript` were never needed at runtime, and listing them caused peer warnings in plain React apps
- The ESM build is now `dist/index.mjs`, with its own typings (`dist/index.d.mts`), instead of `dist/index.esm.js`, so Node.js never mistakes it for CommonJS. `module` points to it, and the CommonJS build stays at `dist/index.js`
- Because of the `exports` map, files inside the package can no longer be imported directly (e.g. `magic-pill/dist/index.js`), apart from the stylesheet

### Fixed
- A notification shows up again when its content changes (message, icon, CTA or info panel). Before, only a change of `mode` replayed it, so every notification after the first one stayed hidden
- The pill no longer hides itself while hovered when the pointer arrived during the entry animation, or was already on the navbar when a notification replaced it
- Switching from a notification to the navbar during the entry animation no longer makes the navbar hide itself 7.5 s later, and no timer keeps running after `MagicPill` unmounts
- `MagicPill` can be rendered directly from a React Server Component (Next.js App Router): each component keeps its `"use client"` directive, which the old build stripped
- The missing `info` CTA icon: it was a valid `CTAIcon` value but rendered nothing
- Icon components (`Icons`, `CTAIcons`) now accept SVG props (`className`, `aria-*`, `width`…) and pass them to the `<svg>`
- The shipped `dist/magicpill.css` is always the real stylesheet, copied as-is from the source
- README: the setup guide's code samples (wrong import path, a check that could never fire, an unused element), the CDN snippets that couldn't work (there's no UMD build), the contact address and several typos

### Security
- Releases are built and uploaded by GitHub Actions with npm Trusted Publishing, with a provenance attestation, instead of a long-lived access token. They're staged on npm and only go live once a maintainer approves them with 2FA (staged publishing)
- The development dependency tree has no known advisories any more (`npm audit`: 16 advisories, including 1 critical, down to 0), and CI fails on new high or critical ones
- README: a warning that `info.content` is rendered as raw HTML and must never contain user input, and that links from users should be restricted to `http(s)` or relative URLs

### Maintenance
- Build: tsdown replaces Rollup 2 and Babel, with TypeScript 6.0 and the automatic JSX runtime
- Tests: a Vitest test suite, run in CI and before every publish
- CI: typecheck, test and build on Node 22, 24 and 26 for every pull request. The publish workflow runs on Node 26, builds once, typechecks and tests first, and has a dry-run trigger. GitHub Actions are pinned to commit SHAs
- Dependabot version updates for the library, the demo and the GitHub Actions, and an `.nvmrc` (Node 26) for contributors
- Demo app tooling upgraded to Next.js 16, React 19 and ESLint 9. It still showcases v7
- Housekeeping: changelog dates fixed and entries backfilled, the demo app no longer ignored by the root `.gitignore`, a typo in the publish workflow's name, unused repository secrets removed, and the unused `cdn` field removed from `package.json`

## [8.0.3] - 2025-06-28
### Changed
- Added prefix to Magic Pill's CSS variables to prevent conflicts with generic variable names
- Updated `README.md` with fixes to file setup instructions

### Fixed
- Changed `handleActiveNavItem` handler behavior to be less restrictive - anchors now count as active navbar items

## [8.0.2] - 2025-06-26
### Fixed
- Fixed type export issue

## [8.0.1] - 2025-06-26
### Added
- Added `*.tsbuildinfo` to `.gitignore`

### Changed
- Minor improvements to typing with better TypeScript interfaces
- Reduced package size by removing unnecessary files and reworking all the handlers
- Updated the "How to use" section of the `README.md` file to better reflect real usage of the package with Context API and added comprehensive documentation for icons and handlers

### Fixed
- Fixed the behavior of the entry and exit animations of Magic Pill
- Improved navbar mode's semantic HTML structure for better accessibility
- Enhanced navbar's active state behavior and link transitions

## [8.0.0] - 2025-06-24
### Added
- Complete TypeScript rewrite with comprehensive type definitions
- New Navbar mode for Magic Pill with full TypeScript support
- Improved component architecture with separate Notification and Navbar components
- Enhanced type safety with discriminated unions for different modes
- New strongly-typed icon system
- Added TypeScript build configuration with proper source maps
- Added proper TypeScript development tools and dependencies
- Added comprehensive JSDoc comments for better IDE support

### Changed
- Migrated entire codebase to TypeScript
- Updated build system to handle TypeScript files
- Improved code organization with feature-based directory structure
- Enhanced type definitions for better developer experience
- Updated documentation to reflect TypeScript support
- Refactored component props for better type inference
- Updated all examples in documentation to use TypeScript

### Fixed
- Improved type safety across the entire codebase
- Better handling of optional properties with proper TypeScript nullability
- More consistent prop types and interfaces
- Fixed potential type-related runtime errors
- Improved type checking for icon variants

### Breaking Changes
- Removed deprecated JavaScript files
- Updated minimum TypeScript version requirement to 5.0
- Changed some prop types to be more strict
- Removed support for untyped icon strings

## [7.1.3] - 2024-11-17
### Changed
- Updated the "Disclaimer" and "What's next ?" sections of the README file

### Added
- Added a box-shadow to Magic Pill

### Fixed
- Fixed a layout shift when going from collapsed info to expanded info
- Added a min-width to Magic Pill when info is expanded to keep it looking good

## [7.1.1] -> [7.1.2] - 2024-11-17
### Fixed
- Fixed the default style of CTA with a link. It no longer is underlined and blue

## [7.1.0] - 2024-11-17
### Fixed
- Reworked the way the conditional CTA and button rendering works

## [7.0.1] - 2024-11-16
### Fixed
- Removed defaultProps, as it will no longer be supported in future versions of React

## [7.0.0] - 2024-11-16
### Fixed
- Fixed version compatibility issues with NextJS / React

## [6.1.28] - 2024-11-16
### Fixed
- Fixed a wrong display condition for info panel

## [6.1.27] - 2024-11-16
### Fixed
- Fixed the issue with stuttering exit animation 

## [6.1.26] - 2024-11-15
### Fixed
- Backtracked to V6.1.20 after various fails. V6.1.20 was the closest to actually being usable 

## [6.1.22] -> [6.1.25] - 2024-11-15
### Fixed
- Refined a bit more the logic regarding classes applied to Magic Pill upon animations to prevent buggy visuals (still in progress)

## [6.1.21] - 2024-11-15
### Fixed
- Refined a bit more the logic regarding entry and exit animations to prevent buggy visuals (still in progress)

## [6.1.20] - 2024-11-15
### Fixed
- Implemented a more refined logic to prevent animation on hover and resume it on mouse leave (still in progress)
- Simplified the info div animation and removed the ::after pseudo-element
- Added a new animation for the CTA : when the info div is expanded, the button moves to the center of Magic Pill

## [6.1.19] - 2024-11-15
### Fixed
- Added the import of useRef, which I forgot in the previous release

## [6.1.18] - 2024-11-15
### Fixed
- Reworked the logic regarding animation pausing on hover (still a work in progress)

## [6.1.17] - 2024-11-15
### Added
- Added logic to prevent exit animation when the mouse enters Magic Pill. Once the mouse leaves, a five seconds timer starts, if the mouse hasn't entered, it triggers the exit animation, if it enters again, the timer is reset to five seconds.
- Added a LICENSE file
- Added a NOTICE file
- LICENSE and NOTICE files will be added to the package

### Changed
- README file

## [6.1.16] - 2024-11-15
### Fixed
- Fixed various display issues
- Improved layout breaks
- Started fixing info pop-up display issues
- Fixed z-index issues

## [6.1.15] - 2024-11-15
### Fixed
- Fixed an issue regarding the useEffect which could create errors leading to crashes because of bad syntax. It's now fixed and the component should render correctly without causing crashes

## [6.1.14] - 2024-11-15
### Added
- Added a default props, so that Magic Pill displays a friendly default message if there is an issue with the given props

### Fixed
- Fixed a display issue when Magic Pill was active
- Fixed a display issue regarding closing button when you have information added and simplified the logic related to it
- Fixed the way Magic Pill was rendered on useEffect
- Fixed some specificity issues in CSS by wrapping Magic Pill inside html and body to raise its style priority
- Changed the name of the "entry" keyframes to "magicPillEntry" to avoid any issue, considering "entry" is a popular term for keyframes

## [6.1.13] - 2024-11-15
### Fixed
- Fixed the definition of CSS variables which conflicted with the project's global stylesheet, now everything only extends to the scope of the Magic Pill

## [6.1.12] - 2024-11-15
### Fixed
- Fixed a wrong import line in the README file

### Removed
- Removed preferred theme based light/dark mode as it was conflicting with the rest of the project's stylesheet

## [6.1.11] - 2024-11-15
### Added
- Added preferred theme based light/dark mode

### Fixed
- Fixed a display issue regarding CTA labels

## [6.1.10] - 2024-11-15
### Added
- Added the changelog file to the package

### Fixed
- Fixed issues with useStates and reworked the timing of the exit of Magic Pill
