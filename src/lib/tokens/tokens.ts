// The token script: `pnpm tokens`. It turns the token file into what each
// renderer reads (docs/SPEC.md section 5). So far that is one output, the
// JSON file the Typst templates read. The site's custom properties join it
// with the site.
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

/** The text the Typst token file must hold for the token file as it is. */
export function typstTokens(): string {
  const tokens = JSON.parse(fs.readFileSync(tokenFile, "utf8")) as TokenNode;
  // The resume uses one light print theme.
  return JSON.stringify(resolveTokens(tokens, "light"), null, 2) + "\n";
}

if (import.meta.main) {
  fs.writeFileSync(typstTokenFile, typstTokens());
  console.log(`Wrote ${path.relative(root, typstTokenFile)}`);
}
