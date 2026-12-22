// Fails when staged content holds a value from the contact file. The
// pre-commit hook runs it (docs/SPEC.md section 7).
//
// Local only: the contact file exists on the owner's machine and nowhere
// else, so CI never runs this. Without a contact file there is nothing to
// look for and the scan passes. That is the case in every agent worktree.
//
// It reads each staged file whole, as staged, and prints the file and the
// key of the value it found. It never prints the value.

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import {
  contactFile,
  contactValues,
  findLeaks,
  git,
  lines,
  type ContactValue,
} from "./guards.ts";

function readContactValues(): ContactValue[] {
  const root = git(["rev-parse", "--show-toplevel"]).trim();
  const file = path.join(root, ...contactFile);
  if (!fs.existsSync(file)) return [];
  return contactValues(fs.readFileSync(file, "utf8"));
}

function scan(values: ContactValue[]): string[] {
  // Every staged change except a deletion, which has no staged content.
  // Naming the kinds to scan instead would let a kind that is left out,
  // such as a type change, through unread.
  const staged = lines(
    git([
      "diff",
      "--cached",
      "--name-only",
      "-z",
      "--no-renames",
      "--diff-filter=d",
    ]),
  );
  const found: string[] = [];
  for (const file of staged) {
    // The name counts too. NUL bytes are dropped so that a value in a
    // UTF-16 file is still seen.
    const content = git(["cat-file", "blob", `:${file}`]).replaceAll("\0", "");
    const keys = findLeaks(`${file}\n${content}`, values);
    if (keys.length > 0) found.push(`  ${file}: ${keys.join(", ")}`);
  }
  return found;
}

try {
  const values = readContactValues();
  const found = values.length === 0 ? [] : scan(values);
  if (found.length > 0) {
    console.error(
      "Staged content holds Private Contact Details. Each file below holds the contact file's value for the keys named:",
    );
    for (const line of found) console.error(line);
    process.exit(1);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
