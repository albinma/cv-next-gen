// What `pnpm app approve` asks git about the repo (docs/SPEC.md section
// 9). Sent Documents only claim what is in merged Career Data, and the
// commit their manifest records cannot disappear with a deleted branch.

import { spawnSync } from "node:child_process";

/** The state of the repo an approval depends on. */
export interface Repo {
  /** The paths git reports as changed or untracked. Ignored paths, private/ among them, never count. */
  changed: () => string[];
  /** Whether HEAD is an ancestor of origin/main. */
  merged: () => boolean;
  /** The commit name of HEAD. */
  commit: () => string;
}

function git(cwd: string, args: string[]) {
  // No shell: `git` resolves to git.exe on Windows by itself.
  const result = spawnSync("git", args, { cwd, encoding: "utf8" });
  if (result.error !== undefined) {
    throw new Error(`Cannot run git (${result.error.message})`);
  }
  return result;
}

/** The repo that holds a folder, as git sees it. */
export function gitRepo(cwd: string): Repo {
  const output = (args: string[]): string => {
    const result = git(cwd, args);
    if (result.status !== 0) {
      throw new Error(`git ${args.join(" ")} failed:\n${result.stderr.trim()}`);
    }
    return result.stdout;
  };
  return {
    changed: () =>
      output(["status", "--porcelain"])
        .split("\n")
        .filter((line) => line !== "")
        .map((line) => line.slice(3)),
    merged: () =>
      git(cwd, ["merge-base", "--is-ancestor", "HEAD", "origin/main"])
        .status === 0,
    commit: () => output(["rev-parse", "HEAD"]).trim(),
  };
}
