// Fails when any path under private/ is tracked. The pre-commit hook and CI
// both run it (docs/SPEC.md section 7): `pnpm private:check`.
//
// A staged path is in the index, so the hook sees it before it is committed.

import process from "node:process";
import { git, lines, privatePaths } from "./guards.ts";

const tracked = privatePaths(lines(git(["ls-files", "-z"])));

if (tracked.length > 0) {
  console.error(
    "Private Material is tracked. Nothing under private/ may be committed:",
  );
  for (const file of tracked) console.error(`  ${file}`);
  console.error("Take each one out of the index: git rm --cached <path>");
  process.exit(1);
}
