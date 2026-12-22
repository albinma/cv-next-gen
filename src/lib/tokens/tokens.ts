// The token script: `pnpm tokens`. It turns the token file into what each
// renderer reads (docs/SPEC.md section 5): the JSON file the Typst
// templates read, and the custom properties the site's styles use.
//
// The outputs are committed, and a unit test fails when one no longer
// matches the token file.

import fs from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..", "..", "..");

/** The token file: DTCG JSON, the one source of token values. */
export const tokenFile = path.join(root, "src", "design", "tokens.json");

/** What the Typst templates read: the semantic tokens of the light theme. */
export const typstTokenFile = path.join(root, "src", "resume", "tokens.json");

/** What the site reads: the semantic tokens as custom properties. */
export const cssTokenFile = path.join(
  root,
  "src",
  "site",
  "styles",
  "tokens.css",
);

/** The semantic group only the Typst templates read. */
const typstOnly = "resume.";

/** The semantic group only the site reads. */
const siteOnly = "site.";

export type Mode = "light" | "dark";

interface TokenNode {
  [key: string]: unknown;
}

const isNode = (value: unknown): value is TokenNode =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The token at a dotted path such as raw.color.ink. */
function tokenAt(tokens: TokenNode, name: string): TokenNode {
  let node: unknown = tokens;
  for (const part of name.split(".")) {
    node = isNode(node) ? node[part] : undefined;
  }
  if (!isNode(node) || !("$value" in node)) {
    throw new Error(`There is no token "${name}"`);
  }
  return node;
}

/** A value with every {reference} followed to a raw value. */
function follow(tokens: TokenNode, value: unknown, seen: string[]): string {
  if (typeof value !== "string") {
    throw new Error(`A token value must be a string: ${seen.join(" > ")}`);
  }
  const reference = /^\{(.+)\}$/.exec(value)?.[1];
  if (reference === undefined) return value;
  if (seen.includes(reference)) {
    throw new Error(`Tokens refer to each other in a circle: ${reference}`);
  }
  return follow(tokens, tokenAt(tokens, reference).$value, [
    ...seen,
    reference,
  ]);
}

/**
 * Every semantic token in one mode, as a flat map from its dotted name
 * below "semantic" (color.text) to its raw value (#111111).
 */
export function resolveTokens(
  tokens: TokenNode,
  mode: Mode,
): Record<string, string> {
  const resolved: Record<string, string> = {};
  const walk = (node: TokenNode, names: string[]) => {
    if ("$value" in node) {
      const extensions = isNode(node.$extensions) ? node.$extensions : {};
      const modes = isNode(extensions.mode) ? extensions.mode : {};
      const value =
        mode === "light" ? node.$value : (modes[mode] ?? node.$value);
      resolved[names.join(".")] = follow(tokens, value, [names.join(".")]);
      return;
    }
    for (const [key, child] of Object.entries(node)) {
      if (!key.startsWith("$") && isNode(child)) walk(child, [...names, key]);
    }
  };
  if (!isNode(tokens.semantic)) {
    throw new Error('The token file has no "semantic" layer');
  }
  walk(tokens.semantic, []);
  return resolved;
}

/** The tokens whose name does not start with a prefix. */
function without(
  resolved: Record<string, string>,
  prefix: string,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(resolved).filter(([name]) => !name.startsWith(prefix)),
  );
}

function readTokens(): TokenNode {
  return JSON.parse(fs.readFileSync(tokenFile, "utf8")) as TokenNode;
}

/** The text the Typst token file must hold for the token file as it is. */
export function typstTokens(tokens: TokenNode = readTokens()): string {
  // The resume uses one light print theme.
  const resolved = without(resolveTokens(tokens, "light"), siteOnly);
  return JSON.stringify(resolved, null, 2) + "\n";
}

/** A token's custom property: color.text is --color-text. */
export function customProperty(name: string): string {
  return `--${name.replaceAll(".", "-")}`;
}

/**
 * The stylesheet the site reads: every semantic token as a custom property
 * in the light mode, and again in the dark mode where its value differs.
 * The dark values apply when the visitor's system asks for them.
 */
export function cssTokens(tokens: TokenNode = readTokens()): string {
  const light = without(resolveTokens(tokens, "light"), typstOnly);
  const dark = without(resolveTokens(tokens, "dark"), typstOnly);
  const lines = (values: [string, string][], indent: string) =>
    values.map(
      ([name, value]) => `${indent}${customProperty(name)}: ${value};`,
    );
  const changed = Object.entries(dark).filter(
    ([name, value]) => light[name] !== value,
  );
  return [
    "/* Generated from src/design/tokens.json by `pnpm tokens`. Never edit it by hand. */",
    ":root {",
    "  color-scheme: light dark;",
    ...lines(Object.entries(light), "  "),
    "}",
    "",
    "@media (prefers-color-scheme: dark) {",
    "  :root {",
    ...lines(changed, "    "),
    "  }",
    "}",
    "",
  ].join("\n");
}

if (import.meta.main) {
  fs.writeFileSync(typstTokenFile, typstTokens());
  console.log(`Wrote ${path.relative(root, typstTokenFile)}`);
  fs.mkdirSync(path.dirname(cssTokenFile), { recursive: true });
  fs.writeFileSync(cssTokenFile, cssTokens());
  console.log(`Wrote ${path.relative(root, cssTokenFile)}`);
}
