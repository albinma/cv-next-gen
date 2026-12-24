// The manifest of a sent/ folder (docs/SPEC.md section 9): what the Sent
// Documents were rendered from, and a SHA-256 hash of every other file in
// the folder. `pnpm app approve` writes it, `pnpm app list` checks the
// folder against it.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import type { SentManifest } from "../career-data/load.ts";
import { schemaErrors } from "../career-data/schema.ts";

/** The name of the manifest, in a sent/ folder. */
export const manifestFileName = "manifest.yaml";

/** The SHA-256 hash of a file, in hexadecimal. */
export function hashFile(file: string): string {
  return createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

/** The files of a folder but the manifest, sorted by name. */
function filesOf(folder: string): string[] {
  return fs
    .readdirSync(folder)
    .filter((name) => name !== manifestFileName)
    .sort();
}

/** The hash of every file in a folder but the manifest, by file name. */
export function hashFolder(folder: string): Record<string, string> {
  return Object.fromEntries(
    filesOf(folder).map((name) => [name, hashFile(path.join(folder, name))]),
  );
}

/**
 * Everything in a sent/ folder that its manifest does not account for,
 * one sentence each. Empty when the folder is what was approved.
 */
export function sentProblems(folder: string): string[] {
  let text: string;
  try {
    text = fs.readFileSync(path.join(folder, manifestFileName), "utf8");
  } catch {
    return [`${manifestFileName} is missing`];
  }
  let value: unknown;
  try {
    value = parse(text, { logLevel: "error" });
  } catch {
    return [`${manifestFileName} is not valid YAML`];
  }
  const errors = schemaErrors("sentManifest", value);
  if (errors.length > 0) {
    return errors.map((error) => `${manifestFileName}: ${error}`);
  }
  const { files } = value as SentManifest;
  const present = filesOf(folder);
  const problems: string[] = [];
  for (const [name, hash] of Object.entries(files)) {
    if (!present.includes(name)) {
      problems.push(`${name} is missing`);
    } else if (hashFile(path.join(folder, name)) !== hash) {
      problems.push(`${name} does not match its hash in the manifest`);
    }
  }
  for (const name of present) {
    if (!Object.hasOwn(files, name)) {
      problems.push(`${name} is not in the manifest`);
    }
  }
  return problems;
}
