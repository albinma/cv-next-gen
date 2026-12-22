import { describe, expect, it } from "vitest";
import { astroFindings, cssFindings, rawValue } from "./check.ts";

describe("rawValue", () => {
  it.each([
    ["#111111", "#111111"],
    ["var(--site-border) solid #ccc", "#ccc"],
    ["rgb(0 0 0 / 50%)", "rgb()"],
    ["oklch(60% 0.1 200)", "oklch()"],
    ["1px solid red", "red"],
    ["16px", "16px"],
    ["0 auto 1.5rem", "1.5rem"],
    ["calc(100% - 2em)", "2em"],
    ["-.5rem", "-.5rem"],
    ["10pt", "10pt"],
    ["100vh", "100vh"],
  ])("finds the raw value in %s", (value, found) => {
    expect(rawValue(value)).toBe(found);
  });

  it.each([
    "var(--color-text)",
    "var(--site-gap-line) var(--site-pad-page)",
    "0 auto",
    "100%",
    "repeat(2, 1fr)",
    "1.5",
    "700",
    "inherit",
    "currentColor",
    "transparent",
    "var(--font-body), sans-serif",
    "url(/fonts/red-16px.woff2)",
    "none !important",
    "var(--site-border) solid var(--color-rule)",
  ])("allows %s", (value) => {
    expect(rawValue(value)).toBeUndefined();
  });
});

describe("cssFindings", () => {
  it("names the property and the line", () => {
    expect(
      cssFindings(
        "a {\n  color: var(--color-text);\n  margin: 4px;\n}",
        "a.css",
      ),
    ).toEqual([
      {
        file: "a.css",
        line: 3,
        message: "margin holds the raw value 4px. Use a token",
      },
    ]);
  });

  it("allows a size in the condition of a media query", () => {
    expect(
      cssFindings(
        "@media (min-width: 48rem) { a { display: block; } }",
        "a.css",
      ),
    ).toEqual([]);
  });

  it("still reads the declarations inside a media query", () => {
    expect(
      cssFindings("@media (min-width: 48rem) { a { top: 2px } }", "a.css"),
    ).toHaveLength(1);
  });

  it("ignores a comment, and an identifier in a selector", () => {
    expect(
      cssFindings(
        "/* was 4px, #fff */\n#red a:hover { color: inherit; }",
        "a.css",
      ),
    ).toEqual([]);
  });

  it("refuses a raw value given to a custom property", () => {
    expect(cssFindings(":root { --gap: 4px; }", "a.css")).toHaveLength(1);
  });
});

describe("astroFindings", () => {
  it("reads only the style blocks, with the line of the file", () => {
    const source = [
      "---",
      'const width = "4px";',
      "---",
      "<p>16px of #111111 text</p>",
      "<style>",
      "  p {",
      "    color: #111111;",
      "  }",
      "</style>",
    ].join("\n");
    expect(astroFindings(source, "P.astro")).toEqual([
      {
        file: "P.astro",
        line: 7,
        message: "color holds the raw value #111111. Use a token",
      },
    ]);
  });
});
