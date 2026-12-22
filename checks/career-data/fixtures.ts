// The fixtures of this check. fixtures/base/ is a small, valid data folder.
// Every other fixture is a folder of files laid over a copy of it, so each
// one holds only what it changes.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const fixtureFolder = path.join(import.meta.dirname, "fixtures");

/** The text of the base fixture's ledger, standing in for the one on main. */
export const baseLedger = fs.readFileSync(
  path.join(fixtureFolder, "base", "identifiers.yaml"),
  "utf8",
);

/**
 * A data folder made of the base fixture with a fixture laid over it, in a
 * new temporary folder. `name` is the fixture as path parts below
 * fixtures/, for example ["schema", "unknown-field"].
 */
export function composeFixture(name: string[]): string {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "career-data-"));
  fs.cpSync(path.join(fixtureFolder, "base"), folder, { recursive: true });
  fs.cpSync(path.join(fixtureFolder, ...name), folder, { recursive: true });
  return folder;
}
