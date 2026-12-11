// Size budget: what an app ships when it uses Magic Pill (VISION.md §7, "Tiny but mighty").
//
// Each probe imports part of the built package (dist/), and is bundled the way
// an app's bundler would: tree-shaken, minified, with React left out (it's a
// peer dependency the app already has). The result is measured gzipped.
// Run `npm run build` first. Exits with 1 when a probe goes over its budget.
//
// The README's size badge reads .github/badges/size.json (a shields.io endpoint): the quick start's
// JavaScript and its stylesheet, gzipped, to the nearest kB. Exits with 1 too when that file no
// longer says what's measured; `--write-badge` writes it again.
//
// Usage: node scripts/size.mjs [--json] [--write-badge]
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "tsdown";

const KB = 1000;

// Budgets in gzipped bytes. Raise one only on purpose, and say why in the PR.
const PROBES = [
  {
    name: "MagicPill + pill()",
    description: "the quick start: the host, the store and the notification template",
    code: 'export { MagicPill, pill } from "ENTRY";',
    // Raised from 5.5 kB for the size animation (Pill/morph.ts): 6.36 kB,
    // then from 6.5 kB for the queue's swap animation: 7.47 kB,
    // then from 7.5 kB for placement changes and held messages: 7.82 kB,
    // then from 8 kB for the modal's entry and exit (Pill/modal.ts): 8.09 kB,
    // then from 8.25 kB for closeOnBackdropClick: 8.25 kB,
    // then from 8.5 kB for pills sharing a placement (Pill/zone.ts): 9.14 kB,
    // then from 9.25 kB for the themes (Pill/themed.ts): 9.24 kB, the focus lost with its content: 9.30 kB,
    // then from 9.4 kB for several panels and their slots: 9.48 kB,
    // then from 9.75 kB for scenes (Pill/scene.ts): 10.22 kB,
    // then from 10.5 kB for the exit played by script, which a restyle of the page can't cut short (iOS): 10.68 kB,
    // then from 11 kB for placement changes through the circle (Pill/travel.ts): 11.02 kB,
    // then from 11.5 kB for notifications in rows and the slides where a sidebar turns: 11.42 kB,
    // then from 12 kB for cards (11.57 kB) and a sidebar's flag, a second pill with its own steps and
    // pauses, and the navbar's matching to find its section (MagicPill/flag.ts, useChoreography.ts): 13.08 kB,
    // then from 13.5 kB for the goo, a flag's split and join (Pill/goo.ts: an overlay and its SVG filter,
    // the curves, the content's fade, the glass' blur kept off the sidebar), in place of the bridge: 15.16 kB,
    // then from 15.5 kB for the electrons' part of the store and the host (pill().electron(), the host's
    // satellites props and its warning without them; the rest is in magic-pill/satellites): 15.54 kB,
    // then from 15.75 kB for the page's actions' part (pill().setActions(), the host's props and the
    // actions inside the pill): 15.78 kB, 15.96 kB with the goo's overlay bounded to its two pills
    // raised for the size morph measuring where it's going on a copy and settling (#154),
    // then from 16.75 kB for the round 2 polish: a notification in rows fitting its message's longest
    // line, measured on a copy (PillNotification/RowsBody.tsx), a navbar checking its fold again only
    // when what it reads changed, and the goo bounded near a flag: 17.05 kB,
    // then from 17.25 kB for QA rounds 3 and 4: a panel giving the focus back before the pill measures
    // (A35), and a panel waiting, with the pill as it was, for the satellites going in for it: 17.37 kB,
    // then from 17.5 kB for holding the animations that fill, which Chromium forgets once
    // finished, out of reach of anything that would stop them (L33, utils/motion.ts): 17.60 kB
    budget: 17.75 * KB, // 4.89 kB at 9.0.0-next.0
  },
  {
    name: "Pill primitive",
    description: "a hand-written pill: Pill and its parts",
    code: 'export { Pill, PillIcon, PillDivider, PillMessage, PillActions, PillAction } from "ENTRY";',
    // Raised from 1.75 kB for the size animation (Pill/morph.ts): 2.76 kB,
    // then from 3 kB for placement changes and held messages: 3.31 kB,
    // then from 3.5 kB for the modal's entry and exit (Pill/modal.ts): 3.61 kB,
    // then from 3.75 kB for closeOnBackdropClick: 3.78 kB,
    // then from 4 kB for pills sharing a placement (Pill/zone.ts): 4.69 kB,
    // then from 4.75 kB for the themes (Pill/themed.ts): 4.80 kB,
    // then from 4.9 kB for several panels: 4.87 kB,
    // then from 5 kB for scenes (Pill/scene.ts, and the swap, which only the host had): 6.16 kB,
    // then from 6.5 kB for the exit played by script, which a restyle of the page can't cut short (iOS): 6.65 kB,
    // then from 7 kB for placement changes through the circle (Pill/travel.ts): 6.99 kB
    // raised for the size morph measuring where it's going on a copy and settling (#154),
    // then from 7.75 kB for holding the animations that fill (L33, the quick start's, above): 7.76 kB
    budget: 8 * KB, // 1.44 kB at 9.0.0-next.0
  },
  {
    name: "A form panel",
    description: "the quick start, with a form panel, a text field and a switch",
    code: 'export { MagicPill, pill, PillFormPanel, PillInput, PillSwitch } from "ENTRY";',
    // 12.17 kB, then 12.71 kB with the busy labels, 13.38 kB with scenes,
    // 13.88 kB with the exit played by script, 14.23 kB with placement changes through the circle,
    // 14.62 kB with notifications in rows, 16.33 kB with cards and the flag, 18.48 kB with the goo,
    // 18.88 kB with the electrons' part of the store and the host, 19.11 kB with the page's actions' part,
    // 19.33 kB with the goo's overlay bounded to its two pills, 19.50 kB with --mp-radius,
    // 19.51 kB with the modal taking the focus itself (no ring on its first button)
    // raised for the size morph measuring where it's going on a copy and settling (#154),
    // then from 20.25 kB for the round 2 polish (the quick start's, above) and a form in the pill
    // folding its button's label short of room (PillForm/room.ts): 20.69 kB,
    // then from 21 kB for QA rounds 3 and 4 (the quick start's, above, and a form being sent giving
    // its button's live label the room, B16): 21.06 kB,
    // then from 21.25 kB for holding the animations that fill (L33, the quick start's, above): 21.35 kB
    budget: 21.5 * KB,
  },
  {
    name: "Everything",
    description: "every export, icons included",
    code: 'export * from "ENTRY";',
    // Raised from 10 kB for the size animation (Pill/morph.ts): 10.61 kB,
    // then from 11 kB for the queue's swap animation: 11.74 kB,
    // then from 12 kB for placement changes and held messages: 12.09 kB,
    // then from 12.5 kB for the modal's entry and exit and closeOnBackdropClick: 12.54 kB,
    // then from 12.75 kB for pills sharing a placement (Pill/zone.ts): 13.42 kB,
    // then from 13.5 kB for the glass' optics (PillOptics/, only for apps that render it): 17.05 kB,
    // then from 17.25 kB for a navbar's narrow screens (PillNavbar/room.ts): 17.70 kB,
    // then from 18 kB for several panels and the navbar's other items: 18.02 kB,
    // then from 18.25 kB for the text fields (PillForm/, only for apps with forms): 20.40 kB,
    // then from 20.5 kB for the settings' fields: 22.01 kB,
    // then from 22.25 kB for codes, files and colours: 22.66 kB,
    // then from 22.75 kB for the form panel: 23.11 kB,
    // then from 23.25 kB for the busy labels: 23.57 kB,
    // then from 23.75 kB for scenes: 24.16 kB,
    // then from 24.5 kB for the calendar (PillDate, only for apps that use it): 29.35 kB,
    // then from 29.75 kB for the exit played by script and the fields' keyboard-only focus rings: 29.85 kB,
    // then from 30.25 kB for placement changes through the circle: 30.23 kB,
    // then from 30.75 kB for notifications in rows: 30.68 kB,
    // then from 31.25 kB for cards and the flag: 32.39 kB,
    // then from 32.75 kB for the goo: 34.74 kB,
    // then from 35 kB for the electrons' part of the store and the host, and PillProgress: 35.31 kB,
    // then from 35.5 kB for the navbar's labels at rest (folded while they have no room): 35.65 kB,
    // then from 36 kB for the goo's overlay bounded to its two pills: 36.03 kB,
    // then from 36.25 kB for the droplet (an electron's, the actions', a flag's: its curves, its content
    // showing once it's grown, the token still picking the curve): 36.25 kB
    // raised for the size morph measuring where it's going on a copy and settling (#154),
    // then from 37 kB for the round 2 polish (above, and the satellites' below): 37.69 kB, 37.73 kB
    // with #159-#161 merged,
    // then from 38 kB for QA rounds 3 and 4 (above, and the satellites' below): 38.10 kB,
    // then from 38.25 kB for holding the animations that fill (L33, the quick start's, above): 38.37 kB
    budget: 38.5 * KB, // 9.07 kB at 9.0.0-next.0
  },
  {
    name: "With the satellites",
    description: "the quick start, with the electrons (magic-pill/satellites, beta)",
    code: 'export { MagicPill, pill } from "ENTRY"; export { satellites } from "SATELLITES";',
    // 18.16 kB with the electrons (the layer, the layout, PillProgress): 2.62 kB more than the quick start,
    // 18.49 kB with the navbar's folded width, to know whether an electron fits next to it,
    // 21.71 kB with the orbitals (their arc around obstacles, the long press, sliding to one,
    // hovering, the keyboard's menu, their labels),
    // 22.75 kB with the wheel (turning with the mouse wheel, a drag and the keys, snapping, peeking where clear),
    // 23.62 kB with the page's actions (usePillActions, their pill, their side and orientation),
    // 24.37 kB with tucking in while the host travels, going back in and out to change sides, and
    // the actions growing away from the pill,
    // 27.03 kB with the orbitals bulging out of their electron's centre and back (playOrbit), the
    // actions' wheel (turning, snapping, fading, cut at the divider inside the pill), a row of their
    // own beside the pill, nearestToPill, deciding again once a resize settles, the actions sliding
    // with the group, waiting for the host to grow back, and the orbitals' label as a pill,
    // 27.86 kB with electrons and actions budding like the orbitals, the necks of two passing each
    // other (playNecks), the actions going into the pill and out of it with the goo,
    // 28.56 kB with the actions turning through a circle, keeping clear of the other pills on the
    // screen (avoidPills: the other side, turned, fewer), and following the placement the host is shown at,
    // 29.49 kB with a wheel of orbitals saying there are more past its ends (orbitalsMore: the end ones
    // faded, dots, or a count that turns the wheel),
    // 30.46 kB with the host keeping its room and spot through a trip (planned open, on copies), the
    // droplet out of the pill and back, the satellites collapsing to move with the group, and their
    // new spots through the pill when the screen changes,
    // 30.87 kB with satellites joining behind the pill, the ending electron tucking in with a
    // notification, rows told from the host's edge, and the page's actions resizing where they are,
    // 31.25 kB with planning from the host open or folded, the host's tokens, and the actions in the
    // pill leaving the navbar its room,
    // then from 32.75 kB for the page's actions switching into the pill and out of it, each side
    // waiting for the other (satellites/handoff.ts), and opening and folding away in it: 32.42 kB,
    // then 34 kB: 32.41 kB with the round 2 polish (the wheel's track for a finger, droplets waiting for a host
    // sliding against their way out, the trip's open host measured once per placement, the quick
    // start's above); 33.63 kB with #159-#161 merged (the fold as an electron comes out, the actions in
    // and out of the pill with the goo, the orbitals following their electron),
    // then 34.75 kB for one order of moves (QA round 2, PR 1): 34.05 kB with the satellites waiting for
    // the host to settle before they come out of it, from its planned edge,
    // then 35.50 kB for the polish of QA round 2 (PR 6): 34.22 kB with the actions gone from a list
    // drawn where they were while their pill shrinks over them; with room for the other fixes of the
    // round (#166-#168): 35.30 kB with all four merged,
    // then 36.25 kB for QA round 3's fixes: 36.09 kB with a droplet going into the pill's own box
    // (A37), the electron and the actions going in at once, at their size (A38, B14), a waiting
    // droplet hidden and redirected from where it's drawn (A33), the far end sliding once as the
    // actions open in the pill (A34), the actions resizing in the pill for another list (B13), the
    // turned actions sliding from their circle (A39), and a panel's opening held while they go in (A36),
    // then 36.50 kB for QA round 4: 36.26 kB with the panel waiting in the host (the quick start's,
    // above) instead of the hold and replay of its morph, a row of actions above or below the pill
    // resizing from the end lined up with it, and the row in the pill keeping its drawn length,
    // then 36.75 kB for the actions going into the host as a circle and coming out as one (round 4,
    // C1, satellites/circle.ts): 36.59 kB,
    // then 37 kB for the same leaving the page and for a panel, the circle at the pill's level and the
    // droplet going in from it, and coming out to it (the user, after round 4): 36.80 kB,
    // then 37.25 kB for round 5's fixes: 37.07 kB with the actions closing to a circle as they change
    // sides, folding away from one side of the pill before they open on the other, and the satellites
    // planned beside the host as it will be once its morph is over (a panel closing),
    // then 37.5 kB for holding the animations that fill (L33, the quick start's, above): 37.33 kB,
    // then 37.75 kB for 9.4.2's fixes: an electron going in under the others (#197), the host's class
    // and tokens around its satellites (#198), a pill morphing again once it has settled: 37.50 kB
    budget: 37.75 * KB,
  },
];
const STYLESHEETS = [
  {
    name: "styles.css",
    description: "the stylesheet",
    // Raised from 2.5 kB for pills sharing a placement: 2.51 kB,
    // then from 2.6 kB for the actions' rim and current page colours: 2.59 kB, the backdrop's blur: 2.62 kB,
    // the variants' text and action colours: 2.71 kB,
    // then from 2.75 kB for a navbar's narrow screens and colours that change together: 2.90 kB,
    // then from 3 kB for the panel's slots: 3.09 kB,
    // a vertical pill's circle: 3.10 kB, notifications in rows: 3.20 kB,
    // then from 3.5 kB for the electron (its link, its value) and PillProgress's ring: 3.66 kB,
    // then from 3.75 kB for the orbitals and their label: 3.92 kB,
    // then from 4 kB for the actions' wheel, the orbitals' label as a pill, and a sidebar's navbar
    // scrolling with its ends fading: 4.33 kB, a horizontal navbar scrolling too: 4.37 kB
    // then from 4.5 kB for the measuring copy and its marked actions (#154), with the focus rings (#152) to come
    budget: 4.75 * KB, // 2.15 kB at 9.0.0-next.1 (3.89 kB with its comments, as shipped)
  },
  {
    name: "themes.css",
    description: "the glass themes, only for apps that import it",
    // Raised from 2.25 kB for the mask of the panels' text and the glass actions: 2.43 kB,
    // then from 2.6 kB for the glass of lists and calendars: 2.54 kB
    budget: 2.75 * KB,
  },
  {
    name: "forms.css",
    description: "the fields, only for apps that import it",
    // 4.99 kB, then 5.49 kB for the looks of every field, lists and calendars, 5.71 kB with their glass
    budget: 6 * KB,
  },
  {
    name: "calendar.css",
    description: "the calendar, only for apps that import it",
    // 2.17 kB
    budget: 2.5 * KB,
  },
];

const root = resolve(import.meta.dirname, "..");
const entry = join(root, "dist", "index.mjs");
const satellitesEntry = join(root, "dist", "satellites.mjs");
const gzip = (buffer) => gzipSync(buffer, { level: 9 }).length;

async function measureProbe(probe, workDir, index) {
  const input = join(workDir, `probe-${index}.mjs`);
  const outDir = join(workDir, `out-${index}`);
  writeFileSync(
    input,
    probe.code.replace("ENTRY", entry.replaceAll("\\", "/")).replace("SATELLITES", satellitesEntry.replaceAll("\\", "/")),
  );
  await build({
    config: false,
    entry: { probe: input },
    outDir,
    format: "esm",
    platform: "browser",
    minify: true,
    dts: false,
    sourcemap: false,
    external: [/^react($|\/)/, /^react-dom($|\/)/],
    logLevel: "silent",
  });
  const code = Buffer.concat(
    readdirSync(outDir)
      .filter((file) => /\.m?js$/.test(file))
      .map((file) => readFileSync(join(outDir, file))),
  );
  return { name: probe.name, description: probe.description, raw: code.length, rawLabel: "minified", gzip: gzip(code), budget: probe.budget };
}

const workDir = mkdtempSync(join(tmpdir(), "magic-pill-size-"));
try {
  const results = [];
  for (const [index, probe] of PROBES.entries()) {
    results.push(await measureProbe(probe, workDir, index));
  }
  // An app's bundler strips the whitespace and what's left of the comments,
  // like it minifies the JavaScript, so that's what's measured
  for (const { name, description, budget } of STYLESHEETS) {
    const css = readFileSync(join(root, "dist", name), "utf8");
    const minified = Buffer.from(css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim());
    results.push({ name, description, raw: minified.length, rawLabel: "minified", gzip: gzip(minified), budget });
  }

  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(results, null, 2));
  } else {
    const format = (bytes) => `${(bytes / KB).toFixed(2)} kB`;
    console.log("Size of what an app ships (gzipped, React excluded):\n");
    for (const result of results) {
      const status = result.gzip <= result.budget ? "ok  " : "OVER";
      console.log(
        `${status} ${result.name.padEnd(20)} ${format(result.gzip).padStart(9)} / ${format(result.budget).padStart(9)}   (${format(result.raw)} ${result.rawLabel}: ${result.description})`,
      );
    }
  }

  // The README's badge: what an app ships for the quick start (its JavaScript and styles.css)
  const badgeFile = join(root, ".github", "badges", "size.json");
  const quickStart = results.filter((result) => result.name === PROBES[0].name || result.name === "styles.css");
  const shipped = Math.round(quickStart.reduce((sum, result) => sum + result.gzip, 0) / KB);
  const badge = `${JSON.stringify({ schemaVersion: 1, label: "quick start, gzipped", message: `${shipped} kB`, color: "blue" }, null, 2)}\n`;
  if (process.argv.includes("--write-badge")) {
    writeFileSync(badgeFile, badge);
    console.log(`\nThe size badge says ${shipped} kB (.github/badges/size.json).`);
  } else if (!existsSync(badgeFile) || readFileSync(badgeFile, "utf8") !== badge) {
    console.error(`\nThe size badge is out of date: the quick start ships ${shipped} kB now. Run \`npm run size -- --write-badge\` and commit .github/badges/size.json.`);
    process.exitCode = 1;
  }

  const over = results.filter((result) => result.gzip > result.budget);
  if (over.length > 0) {
    console.error(`\nOver budget: ${over.map((result) => result.name).join(", ")}. See scripts/size.mjs.`);
    process.exitCode = 1;
  }
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
