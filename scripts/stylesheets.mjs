// The stylesheets as the package ships them: src/'s, without their comments.
//
// The comments explain why a rule is there, to whoever works on it: they stay in src/. An app's
// bundler drops them anyway, so in the package they only make the install heavier. Nothing else
// changes: the same rules in the same order, readable, so one can still be looked up in node_modules.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const STYLESHEETS = ["styles.css", "themes.css", "forms.css", "calendar.css"];

const REPOSITORY = "https://github.com/CedricTheveneau/Magic-Pill";

// A string can hold what looks like a comment: it's matched first, and kept
const STRING_OR_COMMENT = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\/\*[\s\S]*?\*\//g;

export function withoutComments(css) {
  return css
    .replace(STRING_OR_COMMENT, (match) => (match.startsWith("/*") ? "" : match))
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\{\n\n/g, "{\n")
    .trimStart();
}

/** Writes the stylesheets into the build, each one saying where this version's commented source is. */
export function shipStylesheets(srcDir, outDir, version) {
  for (const name of STYLESHEETS) {
    const css = readFileSync(join(srcDir, name), "utf8");
    writeFileSync(join(outDir, name), `/* With its comments: ${REPOSITORY}/blob/v${version}/src/${name} */\n\n${withoutComments(css)}`);
  }
}
