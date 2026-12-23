// The fixtures of this check: fake Career Data and fake Tailorings, and
// nothing real. fixtures/career/ is a small, valid Career Data folder.
// fixtures/clean/ holds the Tailorings that pass, and every other folder is
// named after a rule and holds Tailorings that fail it.

import path from "node:path";

export const fixtureFolder = path.join(import.meta.dirname, "fixtures");

/** The fake Career Data every fixture Tailoring is checked against. */
export const fixtureCareer = path.join(fixtureFolder, "career");

/**
 * The month every fixture is checked in. The check never reads the clock:
 * the month is an input, and here it is fixed.
 */
export const fixtureMonth = "2025-06";

/** A fixture Tailoring, named as `<folder>/<file>` without `.md`. */
export function fixtureFile(name: string): string {
  return path.join(fixtureFolder, ...`${name}.md`.split("/"));
}
