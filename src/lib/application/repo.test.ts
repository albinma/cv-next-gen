// What approval asks git, against a repo made for the test.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { gitRepo } from "./repo.ts";

const work = fs.mkdtempSync(path.join(os.tmpdir(), "app-repo-"));
afterAll(() => fs.rmSync(work, { recursive: true, force: true }));

function git(...args: string[]): string {
  const result = spawnSync(
    "git",
    [
      "-c",
      "user.name=Test",
      "-c",
      "user.email=test@example.com",
      "-c",
      "commit.gpgsign=false",
      "-c",
      "core.hooksPath=",
      ...args,
    ],
    { cwd: work, encoding: "utf8" },
  );
  if (result.status !== 0) throw new Error(result.stderr);
  return result.stdout.trim();
}

function commit(file: string, content: string = file): string {
  fs.writeFileSync(path.join(work, file), content);
  git("add", file);
  git("commit", "--quiet", "--message", `add ${file}`);
  return git("rev-parse", "HEAD");
}

describe("the repo, as approval sees it", () => {
  git("init", "--quiet");
  const first = commit(".gitignore", "private/\n");
  git("update-ref", "refs/remotes/origin/main", first);
  const repo = gitRepo(work);

  it("is clean and merged on a commit of origin/main", () => {
    expect(repo.changed()).toEqual([]);
    expect(repo.merged()).toBe(true);
    expect(repo.commit()).toBe(first);
  });

  it("does not count what git ignores", () => {
    fs.mkdirSync(path.join(work, "private"));
    fs.writeFileSync(path.join(work, "private", "contact.yaml"), "a: b\n");
    expect(repo.changed()).toEqual([]);
  });

  it("counts a changed file and a file that is not tracked", () => {
    fs.writeFileSync(path.join(work, ".gitignore"), "private/\nout/\n");
    fs.writeFileSync(path.join(work, "new.yaml"), "a: b\n");
    expect(repo.changed().sort()).toEqual([".gitignore", "new.yaml"]);
    git("checkout", "--quiet", "--", ".gitignore");
    fs.rmSync(path.join(work, "new.yaml"));
  });

  it("is not merged on a commit origin/main does not have", () => {
    const second = commit("second.txt");
    expect(repo.merged()).toBe(false);
    expect(repo.commit()).toBe(second);
    git("update-ref", "refs/remotes/origin/main", second);
    expect(repo.merged()).toBe(true);
  });

  it("is merged on a commit behind origin/main", () => {
    git("checkout", "--quiet", "--detach", first);
    expect(repo.merged()).toBe(true);
  });
});
