import fs from "node:fs";
import { describe, expect, it } from "vitest";
import {
  cssTokenFile,
  cssTokens,
  resolveTokens,
  typstTokenFile,
  typstTokens,
} from "./tokens.ts";

const tokens = {
  raw: {
    color: { ink: { $value: "#111111" }, paper: { $value: "#ffffff" } },
    size: { $type: "dimension", "10": { $value: "10pt" } },
  },
  semantic: {
    color: {
      text: {
        $value: "{raw.color.ink}",
        $extensions: { mode: { dark: "{raw.color.paper}" } },
      },
    },
    resume: { "size-body": { $value: "{raw.size.10}" } },
  },
};

describe("resolveTokens", () => {
  it("gives every semantic token its raw value, by dotted name", () => {
    expect(resolveTokens(tokens, "light")).toEqual({
      "color.text": "#111111",
      "resume.size-body": "10pt",
    });
  });

  it("uses the dark value where a token has one", () => {
    expect(resolveTokens(tokens, "dark")).toEqual({
      "color.text": "#ffffff",
      "resume.size-body": "10pt",
    });
  });

  it("follows a reference through another semantic token", () => {
    const chained = {
      ...tokens,
      semantic: {
        ...tokens.semantic,
        link: { $value: "{semantic.color.text}" },
      },
    };
    expect(resolveTokens(chained, "light").link).toBe("#111111");
  });

  it("refuses a reference to a token that does not exist", () => {
    const broken = { semantic: { text: { $value: "{raw.color.gone}" } } };
    expect(() => resolveTokens(broken, "light")).toThrow("raw.color.gone");
  });

  it("refuses tokens that refer to each other in a circle", () => {
    const circle = {
      semantic: {
        a: { $value: "{semantic.b}" },
        b: { $value: "{semantic.a}" },
      },
    };
    expect(() => resolveTokens(circle, "light")).toThrow("circle");
  });
});

const split = {
  ...tokens,
  semantic: {
    ...tokens.semantic,
    site: { "size-body": { $value: "1rem" } },
  },
};

describe("typstTokens", () => {
  it("leaves out the tokens only the site reads", () => {
    expect(JSON.parse(typstTokens(split))).toEqual({
      "color.text": "#111111",
      "resume.size-body": "10pt",
    });
  });
});

describe("cssTokens", () => {
  it("writes each token as a custom property, without the resume's", () => {
    const css = cssTokens(split);
    expect(css).toContain("  --color-text: #111111;\n");
    expect(css).toContain("  --site-size-body: 1rem;\n");
    expect(css).not.toContain("resume");
  });

  it("repeats in the dark mode only the tokens whose value differs", () => {
    const dark = cssTokens(split).split("@media (prefers-color-scheme: dark)");
    expect(dark[1]).toContain("    --color-text: #ffffff;\n");
    expect(dark[1]).not.toContain("--site-size-body");
  });
});

describe("src/site/styles/tokens.css", () => {
  it("matches the token file: run `pnpm tokens`", () => {
    expect(fs.readFileSync(cssTokenFile, "utf8")).toBe(cssTokens());
  });
});

describe("src/resume/tokens.json", () => {
  it("matches the token file: run `pnpm tokens`", () => {
    expect(fs.readFileSync(typstTokenFile, "utf8")).toBe(typstTokens());
  });
});
