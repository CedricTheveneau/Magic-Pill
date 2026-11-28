// The release pipeline's logic, kept apart from the command line (scripts/release.mjs)
// so it can be tested (scripts/release.test.mjs). No dependencies, no network, no files:
// every function takes text and returns text.
//
// Versions follow the project's pre-release names: X.Y.Z-next.N while a version is
// being built, X.Y.Z-rc.N once it's feature-complete, then X.Y.Z.

const VERSION = /^(\d+)\.(\d+)\.(\d+)(?:-(next|rc)\.(\d+))?$/;

export const KINDS = ["next", "rc", "stable"];
export const BUMPS = ["patch", "minor", "major"];

/** Splits "9.4.0-next.2" into its numbers and its pre-release; throws on any other shape. */
export function parseVersion(version) {
  const match = VERSION.exec(version);
  if (!match) {
    throw new Error(`"${version}" isn't a version this pipeline knows (X.Y.Z, X.Y.Z-next.N or X.Y.Z-rc.N)`);
  }
  const [, major, minor, patch, pre, number] = match;
  return {
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch),
    pre: pre ?? null,
    number: pre ? Number(number) : null,
  };
}

/** True when `a` comes after `b` (pre-releases come before their stable version, next before rc). */
export function isAfter(a, b) {
  const x = parseVersion(a);
  const y = parseVersion(b);
  for (const part of ["major", "minor", "patch"]) {
    if (x[part] !== y[part]) return x[part] > y[part];
  }
  const rank = (v) => (v.pre === null ? 2 : v.pre === "rc" ? 1 : 0);
  if (rank(x) !== rank(y)) return rank(x) > rank(y);
  return (x.number ?? 0) > (y.number ?? 0);
}

function bumped({ major, minor, patch }, bump) {
  if (bump === "major") return `${major + 1}.0.0`;
  if (bump === "minor") return `${major}.${minor + 1}.0`;
  if (bump === "patch") return `${major}.${minor}.${patch + 1}`;
  throw new Error(`Unknown bump "${bump}" (${BUMPS.join(", ")})`);
}

/**
 * The version after `current` for a release of `kind`:
 * - next: X.Y.Z-next.N → next.N+1; from a stable version, the bumped version's next.1.
 * - rc: next.N → X.Y.Z-rc.1; rc.N → rc.N+1; from a stable version, the bumped version's rc.1.
 * - stable: a pre-release → its X.Y.Z; a stable version → the bumped one.
 * `bump` (patch, minor, major) only counts when starting from a stable version.
 * `override` sets the version outright (e.g. 10.0.0-next.1 while 9.4 is in beta).
 */
export function nextVersion(current, kind, bump = "minor", override = "") {
  const from = parseVersion(current);
  if (override) {
    parseVersion(override);
    if (!isAfter(override, current)) {
      throw new Error(`${override} doesn't come after the current version, ${current}`);
    }
    return override;
  }
  const base = `${from.major}.${from.minor}.${from.patch}`;
  if (kind === "next") {
    if (from.pre === "rc") {
      throw new Error(
        `${current} is already a release candidate: another next would go back. Release another rc, or set the version yourself`,
      );
    }
    return from.pre === "next" ? `${base}-next.${from.number + 1}` : `${bumped(from, bump)}-next.1`;
  }
  if (kind === "rc") {
    if (from.pre === "rc") return `${base}-rc.${from.number + 1}`;
    return from.pre === "next" ? `${base}-rc.1` : `${bumped(from, bump)}-rc.1`;
  }
  if (kind === "stable") {
    return from.pre ? base : bumped(from, bump);
  }
  throw new Error(`Unknown kind "${kind}" (${KINDS.join(", ")})`);
}

export const isPrerelease = (version) => parseVersion(version).pre !== null;

/** The npm dist-tag a version goes to: pre-releases (next and rc) on `next`, the others on `latest`. */
export const distTag = (version) => (isPrerelease(version) ? "next" : "latest");

const UNRELEASED = "## [Unreleased]";

/** The text of the CHANGELOG's Unreleased section (without its heading), or "" when there's none. */
export function unreleasedSection(changelog) {
  const start = changelog.indexOf(UNRELEASED);
  if (start === -1) return "";
  const body = changelog.slice(start + UNRELEASED.length);
  const end = body.search(/^## /m);
  return (end === -1 ? body : body.slice(0, end)).trim();
}

/**
 * The CHANGELOG with the Unreleased section turned into the stable `version`'s, dated `date`
 * (YYYY-MM-DD), and a new, empty Unreleased above it. Pre-releases keep Unreleased as it is.
 */
export function stampChangelog(changelog, version, date) {
  if (!changelog.includes(UNRELEASED)) {
    throw new Error("The CHANGELOG has no \"## [Unreleased]\" section");
  }
  if (changelog.includes(`## [${version}]`)) {
    throw new Error(`The CHANGELOG already has a section for ${version}`);
  }
  return changelog.replace(UNRELEASED, `${UNRELEASED}\n\n## [${version}] - ${date}`);
}

/**
 * The `### Heading` groups of a section, each with its entries. An entry is a "- " line
 * and the indented lines under it, kept as written.
 */
export function entries(section) {
  const groups = [];
  let group = null;
  for (const line of section.split("\n")) {
    if (line.startsWith("### ")) {
      group = { heading: line.slice(4).trim(), entries: [] };
      groups.push(group);
    } else if (group && line.startsWith("- ")) {
      group.entries.push(line);
    } else if (group && group.entries.length > 0 && /^\s+\S/.test(line)) {
      group.entries[group.entries.length - 1] += `\n${line}`;
    }
  }
  return groups.filter((g) => g.entries.length > 0);
}

/** The entries of `now` that `before` didn't have (new, or reworded), group by group. */
export function newEntries(now, before) {
  const seen = new Set(entries(before).flatMap((g) => g.entries));
  return entries(now)
    .map((g) => ({ heading: g.heading, entries: g.entries.filter((e) => !seen.has(e)) }))
    .filter((g) => g.entries.length > 0);
}

const REPO = "https://github.com/CedricTheveneau/Magic-Pill";
export const NOTES_MARKER = (version) => `<!-- release notes for v${version} -->`;

/**
 * The first draft of a release's notes, in the style of the previous releases: a line to write,
 * how to install it, the CHANGELOG's entries (for a pre-release that follows another one, only
 * those added since), what was tested, and where the full list is.
 * `previous` is the version before this one; `previousUnreleased` the Unreleased section as it
 * was at its tag ("" when unknown); `latest` the version on npm's `latest` tag.
 */
export function draftNotes({ version, previous, changelog, previousUnreleased = "", latest = "" }) {
  const pre = isPrerelease(version);
  const unreleased = unreleasedSection(changelog);
  const sincePrevious = pre && isPrerelease(previous) && previousUnreleased !== "";
  const groups = sincePrevious ? newEntries(unreleased, previousUnreleased) : entries(unreleased);
  const install = pre
    ? `Install it with \`npm install magic-pill@next\`${latest ? `; \`latest\` stays on ${latest}` : ""}.`
    : "Update with `npm install magic-pill@latest`.";
  const lines = [
    NOTES_MARKER(version),
    "<!-- A first draft: edit it in the version PR before merging. Its text becomes the GitHub release's. HTML comments don't show. -->",
    "",
    `**Magic Pill ${version}.** <!-- One line: what this release brings. --> ${install}`,
    "",
  ];
  if (groups.length === 0) {
    lines.push("<!-- The CHANGELOG has nothing new for this release: say what changed. -->", "");
  }
  for (const group of groups) {
    lines.push(`### ${group.heading}${sincePrevious ? ` since ${previous}` : ""}`, ...group.entries, "");
  }
  lines.push(
    "> Checked in Chromium. Safari, Firefox and phones haven't been tested with this version yet: please [report](" +
      `${REPO}/issues) what you see.`,
    "",
    pre
      ? `The full list of changes is in the [CHANGELOG](${REPO}/blob/main/CHANGELOG.md), under Unreleased.`
      : `The full list of changes is in the [CHANGELOG](${REPO}/blob/main/CHANGELOG.md), and the [README](${REPO}#readme) is the reference.`,
  );
  return `${lines.join("\n")}\n`;
}

/**
 * The notes to publish for `version`, from the notes file: checks they were written for it,
 * and leaves out the HTML comments (the marker and the hints).
 */
export function finalNotes(text, version) {
  if (!text.startsWith(NOTES_MARKER(version))) {
    const found = /^<!-- release notes for v(\S+) -->/.exec(text);
    throw new Error(
      found
        ? `The release notes are for v${found[1]}, not v${version}`
        : `The release notes don't start with "${NOTES_MARKER(version)}"`,
    );
  }
  const published = text
    .replace(/<!--[\s\S]*?-->/g, "")
    // The spaces a comment leaves between two words (not an indent, which nests a list)
    .replace(/(\S)[ \t]{2,}/g, "$1 ")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return `${published}\n`;
}

/**
 * The command the maintainer runs to publish a staged version. A stable release also moves
 * `next` to it, unless `next` holds a pre-release of a later version (npm can't make a tag
 * follow another, and CI's credential can only stage).
 */
export function approveCommand(stageId, version, next) {
  const command = `npm stage approve ${stageId}`;
  if (isPrerelease(version)) return command;
  const nextIsLater = next && VERSION.test(next) && isAfter(next, version);
  return nextIsLater ? command : `${command} && npm dist-tag add magic-pill@${version} next`;
}
