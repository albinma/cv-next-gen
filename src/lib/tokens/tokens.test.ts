import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { resolveTokens, typstTokenFile, typstTokens } from "./tokens.ts";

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

describe("src/resume/tokens.json", () => {
  it("matches the token file: run `pnpm tokens`", () => {
    expect(fs.readFileSync(typstTokenFile, "utf8")).toBe(typstTokens());
  });
});
