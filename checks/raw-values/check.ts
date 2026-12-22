// The raw value lint: `pnpm values:check`. A component never holds a raw
// colour or size value: every colour, size and space is a token (docs/SPEC.md
// section 5, ADR 0004). It reads the styles of the site, which are the
// style blocks of the Astro files and the stylesheets, and fails on:
//
//   a colour   #111111, rgb(...), hsl(...), oklch(...), a colour name
//   a size     any number with a length unit: 1px, 0.5rem, 2em, 10pt
//
// Allowed: 0, a percentage, a fraction (1fr), a number with no unit, and
// the condition of a media or container query, where a custom property
// cannot be used. The generated token stylesheet is the one file exempt.

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { root } from "../../src/lib/resume/render.ts";
import { cssTokenFile } from "../../src/lib/tokens/tokens.ts";

export interface Finding {
  file: string;
  line: number;
  message: string;
}

const colourFunctions =
  /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(/i;

const hexColour = /#[0-9a-f]{3,8}\b/i;

// The colour names a hand is likely to type. Not the whole list of 148.
const colourNames =
  /(?<![\w-])(black|white|red|green|blue|yellow|orange|purple|pink|gray|grey|silver|maroon|navy|teal|olive|lime|aqua|fuchsia|brown|cyan|magenta|gold|beige|ivory|tan|violet|indigo|crimson|salmon|coral|khaki|orchid|plum|tomato|turquoise|lavender)(?![\w-])/i;

const lengthUnits =
  "px|rem|em|pt|pc|cm|mm|in|ch|ex|cap|ic|lh|rlh|vw|vh|vi|vb|vmin|vmax|[sld]v[whib]|[sld]vmin|[sld]vmax|cq[whib]|cqmin|cqmax|q";

const size = new RegExp(
  `(?<![\\w.#-])-?(\\d*\\.)?\\d+(${lengthUnits})(?![\\w-])`,
  "i",
);

/** The raw value in a declaration's value, if there is one. */
export function rawValue(value: string): string | undefined {
  // What sits inside var(...) is a name, and inside url(...) an address.
  const bare = value
    .replace(/var\(\s*--[\w-]+/gi, "var(")
    .replace(/url\([^)]*\)/gi, "url()");
  return (
    hexColour.exec(bare)?.[0] ??
    colourFunctions.exec(bare)?.[0].replace("(", "()") ??
    colourNames.exec(bare)?.[0] ??
    size.exec(bare)?.[0]
  );
}

/** The same text with every character but the line breaks blanked. */
const blank = (text: string) => text.replace(/[^\n]/g, " ");

/** The raw values in one stylesheet's text. Lines count from `firstLine`. */
export function cssFindings(
  css: string,
  file: string,
  firstLine = 1,
): Finding[] {
  const findings: Finding[] = [];
  const clean = css
    .replace(/\/\*[\s\S]*?\*\//g, blank)
    // The condition of an at-rule cannot hold a custom property.
    .replace(/@[\w-]+[^{;]*/g, blank);
  const declaration = /([\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g;
  for (const match of clean.matchAll(declaration)) {
    const [, property = "", value = ""] = match;
    const found = rawValue(value);
    if (found === undefined) continue;
    findings.push({
      file,
      line: firstLine + clean.slice(0, match.index).split("\n").length - 1,
      message: `${property} holds the raw value ${found}. Use a token`,
    });
  }
  return findings;
}

/** The raw values in the style blocks of one Astro file. */
export function astroFindings(source: string, file: string): Finding[] {
  const findings: Finding[] = [];
  for (const match of source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
    const before = source.slice(0, match.index + match[0].indexOf(">") + 1);
    findings.push(
      ...cssFindings(match[1] ?? "", file, before.split("\n").length),
    );
  }
  return findings;
}

/** The raw values in every style of the site. */
export function checkStyles(folder: string, exempt: string[]): Finding[] {
  return fs
    .readdirSync(folder, { recursive: true, encoding: "utf8" })
    .sort()
    .flatMap((name) => {
      const file = path.join(folder, name);
      if (exempt.includes(file)) return [];
      const shown = path.relative(root, file);
      if (name.endsWith(".astro")) {
        return astroFindings(fs.readFileSync(file, "utf8"), shown);
      }
      if (name.endsWith(".css")) {
        return cssFindings(fs.readFileSync(file, "utf8"), shown);
      }
      return [];
    });
}

if (import.meta.main) {
  const findings = checkStyles(path.join(root, "src", "site"), [cssTokenFile]);
  if (findings.length > 0) {
    console.error("The styles of the site hold raw values:");
    for (const finding of findings) {
      console.error(`  ${finding.file}:${finding.line}: ${finding.message}`);
    }
    process.exit(1);
  }
  console.log("The styles of the site hold no raw value");
}
