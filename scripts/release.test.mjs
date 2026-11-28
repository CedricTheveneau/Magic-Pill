// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  approveCommand,
  distTag,
  draftNotes,
  entries,
  finalNotes,
  isAfter,
  newEntries,
  nextVersion,
  stampChangelog,
  unreleasedSection,
} from "./release-lib.mjs";

describe("nextVersion", () => {
  it("counts pre-releases of the same kind up", () => {
    expect(nextVersion("9.4.0-next.2", "next")).toBe("9.4.0-next.3");
    expect(nextVersion("9.4.0-rc.1", "rc")).toBe("9.4.0-rc.2");
  });

  it("goes from next to the first release candidate", () => {
    expect(nextVersion("9.4.0-next.2", "rc")).toBe("9.4.0-rc.1");
  });

  it("finishes a pre-release as its stable version, whatever the bump", () => {
    expect(nextVersion("9.4.0-next.2", "stable", "major")).toBe("9.4.0");
    expect(nextVersion("9.4.0-rc.3", "stable")).toBe("9.4.0");
  });

  it("starts from a stable version with the bump (minor by default)", () => {
    expect(nextVersion("9.4.0", "next")).toBe("9.5.0-next.1");
    expect(nextVersion("9.4.0", "next", "major")).toBe("10.0.0-next.1");
    expect(nextVersion("9.4.0", "rc", "patch")).toBe("9.4.1-rc.1");
    expect(nextVersion("9.4.0", "stable", "patch")).toBe("9.4.1");
    expect(nextVersion("9.4.0", "stable", "minor")).toBe("9.5.0");
  });

  it("refuses to go back from a release candidate to next", () => {
    expect(() => nextVersion("9.4.0-rc.1", "next")).toThrow(/release candidate/);
  });

  it("takes a version set by hand, if it comes after", () => {
    expect(nextVersion("9.4.0-next.2", "next", "minor", "10.0.0-next.1")).toBe("10.0.0-next.1");
    expect(() => nextVersion("9.4.0-next.2", "next", "minor", "9.3.1")).toThrow(/doesn't come after/);
    expect(() => nextVersion("9.4.0-next.2", "next", "minor", "9.5.0-beta.1")).toThrow(/isn't a version/);
  });

  it("refuses unknown kinds, bumps and versions", () => {
    expect(() => nextVersion("9.4.0", "beta")).toThrow(/Unknown kind/);
    expect(() => nextVersion("9.4.0", "next", "huge")).toThrow(/Unknown bump/);
    expect(() => nextVersion("v9.4.0", "next")).toThrow(/isn't a version/);
  });
});

describe("isAfter and distTag", () => {
  it("orders next, rc and stable", () => {
    expect(isAfter("9.4.0-rc.1", "9.4.0-next.9")).toBe(true);
    expect(isAfter("9.4.0", "9.4.0-rc.2")).toBe(true);
    expect(isAfter("9.4.0-next.10", "9.4.0-next.9")).toBe(true);
    expect(isAfter("9.3.0", "9.4.0-next.1")).toBe(false);
    expect(isAfter("9.4.0", "9.4.0")).toBe(false);
  });

  it("puts every pre-release on next", () => {
    expect(distTag("9.4.0-next.3")).toBe("next");
    expect(distTag("9.4.0-rc.1")).toBe("next");
    expect(distTag("9.4.0")).toBe("latest");
  });
});

const CHANGELOG = `# Changelog

## [Unreleased]

### Added
- The Electron
- Orbitals, with a list:
  - a wheel;
  - labels.

### Fixed
- A stutter

## [9.3.0] - 2026-11-27
A token for the content's fade.

### Added
- \`--mp-duration-fade\`
`;

describe("the CHANGELOG", () => {
  it("reads the Unreleased section", () => {
    expect(unreleasedSection(CHANGELOG)).toBe(
      "### Added\n- The Electron\n- Orbitals, with a list:\n  - a wheel;\n  - labels.\n\n### Fixed\n- A stutter",
    );
    expect(unreleasedSection("# Changelog\n")).toBe("");
  });

  it("keeps an entry's indented lines with it", () => {
    expect(entries(unreleasedSection(CHANGELOG))).toEqual([
      { heading: "Added", entries: ["- The Electron", "- Orbitals, with a list:\n  - a wheel;\n  - labels."] },
      { heading: "Fixed", entries: ["- A stutter"] },
    ]);
  });

  it("finds what was added or reworded since an earlier Unreleased", () => {
    const before = "### Added\n- The Electron\n- Orbitals\n";
    expect(newEntries(unreleasedSection(CHANGELOG), before)).toEqual([
      { heading: "Added", entries: ["- Orbitals, with a list:\n  - a wheel;\n  - labels."] },
      { heading: "Fixed", entries: ["- A stutter"] },
    ]);
  });

  it("dates Unreleased for a stable version and opens a new one above it", () => {
    const stamped = stampChangelog(CHANGELOG, "9.4.0", "2026-11-29");
    expect(stamped).toContain("## [Unreleased]\n\n## [9.4.0] - 2026-11-29\n\n### Added\n- The Electron");
    expect(unreleasedSection(stamped)).toBe("");
    expect(() => stampChangelog(stamped, "9.4.0", "2026-11-29")).toThrow(/already has/);
    expect(() => stampChangelog("# Changelog\n", "9.4.0", "2026-11-29")).toThrow(/no "## \[Unreleased\]"/);
  });
});

describe("the release notes", () => {
  it("drafts a pre-release's notes with what came since the previous one", () => {
    const notes = draftNotes({
      version: "9.4.0-next.3",
      previous: "9.4.0-next.2",
      changelog: CHANGELOG,
      previousUnreleased: "### Added\n- The Electron\n",
      latest: "9.3.0",
    });
    expect(notes).toMatch(/^<!-- release notes for v9\.4\.0-next\.3 -->\n/);
    expect(notes).toContain("Install it with `npm install magic-pill@next`; `latest` stays on 9.3.0.");
    expect(notes).toContain("### Added since 9.4.0-next.2\n- Orbitals, with a list:");
    expect(notes).toContain("### Fixed since 9.4.0-next.2\n- A stutter");
    expect(notes).not.toContain("- The Electron");
    expect(notes).toContain("under Unreleased.");
  });

  it("drafts the first pre-release's and a stable version's notes with the whole section", () => {
    const first = draftNotes({ version: "9.5.0-next.1", previous: "9.4.0", changelog: CHANGELOG });
    expect(first).toContain("### Added\n- The Electron");
    const stable = draftNotes({ version: "9.4.0", previous: "9.4.0-rc.1", changelog: CHANGELOG, previousUnreleased: "x" });
    expect(stable).toContain("Update with `npm install magic-pill@latest`.");
    expect(stable).toContain("### Added\n- The Electron");
    expect(stable).toContain("### Fixed\n- A stutter");
  });

  it("asks for the changes when the CHANGELOG has nothing new", () => {
    const notes = draftNotes({
      version: "9.4.0-next.3",
      previous: "9.4.0-next.2",
      changelog: CHANGELOG,
      previousUnreleased: unreleasedSection(CHANGELOG),
    });
    expect(notes).toContain("nothing new for this release");
  });

  it("publishes the notes without their comments, and only for their version", () => {
    const draft = draftNotes({ version: "9.4.0-next.3", previous: "9.4.0-next.2", changelog: CHANGELOG });
    const published = finalNotes(draft, "9.4.0-next.3");
    expect(published).not.toContain("<!--");
    expect(published).toMatch(/^\*\*Magic Pill 9\.4\.0-next\.3\.\*\* Install it/);
    expect(published).toContain("- Orbitals, with a list:\n  - a wheel;");
    expect(published).not.toMatch(/\n{3,}/);
    expect(() => finalNotes(draft, "9.4.0-next.4")).toThrow(/are for v9\.4\.0-next\.3, not v9\.4\.0-next\.4/);
    expect(() => finalNotes("Hello", "9.4.0")).toThrow(/don't start with/);
  });
});

describe("approveCommand", () => {
  it("only approves a pre-release", () => {
    expect(approveCommand("abc", "9.4.0-rc.1", "9.4.0-next.2")).toBe("npm stage approve abc");
  });

  it("moves next to a stable version, unless next holds a later pre-release", () => {
    expect(approveCommand("abc", "9.4.0", "9.4.0-rc.2")).toBe(
      "npm stage approve abc && npm dist-tag add magic-pill@9.4.0 next",
    );
    expect(approveCommand("abc", "9.4.0", "")).toBe("npm stage approve abc && npm dist-tag add magic-pill@9.4.0 next");
    expect(approveCommand("abc", "9.4.1", "9.5.0-next.1")).toBe("npm stage approve abc");
  });
});
