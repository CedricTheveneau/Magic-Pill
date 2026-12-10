import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STYLESHEETS, withoutComments } from "./stylesheets.mjs";

describe("withoutComments", () => {
  it("drops the comments and the lines they leave empty", () => {
    const css = "/* Header */\n\na {\n  /* Why,\n     on two lines */\n\n  color: red; /* After */\n}\n";

    expect(withoutComments(css)).toBe("a {\n  color: red;\n}\n");
  });

  it("keeps what looks like a comment in a string", () => {
    const css = `a::before { content: "/* kept */"; }\nb::before { content: '\\'/* kept */'; }\n`;

    expect(withoutComments(css)).toBe(css);
  });

  it.each(STYLESHEETS)("leaves every rule of %s as it is", (name) => {
    const css = readFileSync(`src/${name}`, "utf8");
    const rules = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim();

    const shipped = withoutComments(css);

    expect(shipped).not.toContain("/*");
    expect(rules(shipped)).toBe(rules(css));
  });
});
