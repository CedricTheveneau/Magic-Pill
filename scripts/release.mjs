// The release pipeline's commands (the logic is in scripts/release-lib.mjs).
// The workflows run them (.github/workflows/prepare-release.yml and publish.yml);
// they work the same on a laptop, from the repo's root.
//
//   node scripts/release.mjs prepare --kind next|rc|stable [--bump patch|minor|major] [--version X.Y.Z] [--latest X.Y.Z]
//     Bumps package.json and the lockfile, dates the CHANGELOG's Unreleased section for a
//     stable version, and drafts the release notes in .github/release-notes.md.
//     Prints the new version. `--latest` is the version on npm's `latest` tag, for the notes.
//   node scripts/release.mjs notes --out <file>
//     Writes the notes to publish for package.json's version (checked, comments left out).
//   node scripts/release.mjs dist-tag
//     Prints the npm dist-tag for package.json's version: next or latest.
//   node scripts/release.mjs approve --stage-id <id> [--next X.Y.Z]
//     Prints the command that publishes the staged version (`--next`: npm's `next` tag now).
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import {
  approveCommand,
  BUMPS,
  distTag,
  draftNotes,
  finalNotes,
  isPrerelease,
  KINDS,
  nextVersion,
  stampChangelog,
  unreleasedSection,
} from "./release-lib.mjs";

const NOTES = ".github/release-notes.md";
const CHANGELOG = "CHANGELOG.md";

const packageVersion = () => JSON.parse(readFileSync("package.json", "utf8")).version;

/** A file at a git tag, or "" when the tag (or the file) isn't there. */
function atTag(tag, file) {
  try {
    return execFileSync("git", ["show", `${tag}:${file}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return "";
  }
}

function prepare({ kind, bump, version: override, latest }) {
  if (!KINDS.includes(kind)) throw new Error(`--kind must be one of ${KINDS.join(", ")}`);
  if (!BUMPS.includes(bump)) throw new Error(`--bump must be one of ${BUMPS.join(", ")}`);

  const previous = packageVersion();
  const version = nextVersion(previous, kind, bump, override);
  const changelog = readFileSync(CHANGELOG, "utf8");

  writeFileSync(
    NOTES,
    draftNotes({
      version,
      previous,
      changelog,
      // What the previous pre-release already listed, so the notes only give what came since
      previousUnreleased: unreleasedSection(atTag(`v${previous}`, CHANGELOG)),
      latest,
    }),
  );
  if (!isPrerelease(version)) {
    const today = new Date().toISOString().slice(0, 10);
    writeFileSync(CHANGELOG, stampChangelog(changelog, version, today));
  }
  // package.json and the lockfile; no git tag (the release makes it) and no scripts
  execFileSync("npm", ["version", version, "--no-git-tag-version", "--ignore-scripts"], { stdio: "ignore" });
  return version;
}

const [command, ...rest] = process.argv.slice(2);
const { values } = parseArgs({
  args: rest,
  options: {
    kind: { type: "string" },
    bump: { type: "string", default: "minor" },
    version: { type: "string", default: "" },
    latest: { type: "string", default: "" },
    out: { type: "string" },
    "stage-id": { type: "string" },
    next: { type: "string", default: "" },
  },
});

try {
  if (command === "prepare") {
    console.log(prepare(values));
  } else if (command === "notes") {
    if (!values.out) throw new Error("notes needs --out <file>");
    if (!existsSync(NOTES)) {
      throw new Error(`No ${NOTES}: the version PR has it (Actions → Prepare a release, or \`release.mjs prepare\`)`);
    }
    writeFileSync(values.out, finalNotes(readFileSync(NOTES, "utf8"), packageVersion()));
  } else if (command === "dist-tag") {
    console.log(distTag(packageVersion()));
  } else if (command === "approve") {
    if (!values["stage-id"]) throw new Error("approve needs --stage-id <id>");
    console.log(approveCommand(values["stage-id"], packageVersion(), values.next));
  } else {
    throw new Error(`Unknown command "${command ?? ""}": prepare, notes, dist-tag or approve`);
  }
} catch (error) {
  console.error(`release: ${error.message}`);
  process.exit(1);
}
