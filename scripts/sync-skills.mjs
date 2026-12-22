// Keep the skill folders in step. The rules are in docs/agents/skills.md.
//
// .agents/skills/ is the source. Claude Code reads only .claude/skills/, so
// that folder is a generated copy and is never edited by hand.
//
// Usage:
//   node scripts/sync-skills.mjs            copy .agents/skills/ to .claude/skills/
//   node scripts/sync-skills.mjs --check    fail if the copy differs, or if a
//                                           CLAUDE.md or GEMINI.md is committed
//   node scripts/sync-skills.mjs --update   fetch the vendored skills at the
//                                           version in UPSTREAM.json, then copy
//
// Node built-ins and git only, so it runs the same on Windows, Linux and macOS.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, ".agents", "skills");
const copy = path.join(root, ".claude", "skills");
const upstreamFile = path.join(source, "UPSTREAM.json");
const licenceFile = path.join(source, "UPSTREAM-LICENSE");

// Either file makes its agent stop reading AGENTS.md.
const forbidden = new Set(["CLAUDE.md", "GEMINI.md"]);

function git(args, cwd = root) {
  return execFileSync("git", args, { cwd, encoding: "utf8" });
}

// Every file under dir, as sorted paths relative to dir with forward slashes.
function listFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path
        .relative(dir, path.join(entry.parentPath, entry.name))
        .split(path.sep)
        .join("/"),
    )
    .sort();
}

function mirror() {
  fs.rmSync(copy, { recursive: true, force: true });
  fs.cpSync(source, copy, { recursive: true });
  console.log(`Copied ${listFiles(source).length} files to .claude/skills/`);
}

function check() {
  const problems = [];
  const want = listFiles(source);
  const have = listFiles(copy);

  for (const file of want) {
    if (!have.includes(file)) {
      problems.push(`.claude/skills/${file} is missing`);
    } else if (
      !fs
        .readFileSync(path.join(source, file))
        .equals(fs.readFileSync(path.join(copy, file)))
    ) {
      problems.push(
        `.claude/skills/${file} differs from .agents/skills/${file}`,
      );
    }
  }
  for (const file of have) {
    if (!want.includes(file)) {
      problems.push(`.claude/skills/${file} has no source in .agents/skills/`);
    }
  }

  for (const file of git(["ls-files", "-z"]).split("\0")) {
    if (forbidden.has(path.posix.basename(file))) {
      problems.push(
        `${file} is committed: it stops its agent reading AGENTS.md`,
      );
    }
  }

  if (problems.length > 0) {
    for (const problem of problems) console.error(`  - ${problem}`);
    console.error("Fix a copy with: node scripts/sync-skills.mjs");
    console.error("See docs/agents/skills.md for the rules.");
    process.exit(1);
  }
  console.log(`.claude/skills/ matches .agents/skills/ (${want.length} files)`);
}

// The folder of one skill in an upstream checkout, wherever upstream files it.
function findUpstreamSkill(checkout, name) {
  const matches = listFiles(path.join(checkout, "skills")).filter((file) => {
    const parts = file.split("/");
    return (
      parts.at(-1) === "SKILL.md" &&
      parts.at(-2) === name &&
      !parts.includes("deprecated")
    );
  });
  if (matches.length !== 1) {
    throw new Error(
      `expected one upstream skill named ${name}, found ${matches.length}`,
    );
  }
  return path.join(checkout, "skills", path.dirname(matches[0]));
}

function update() {
  const upstream = JSON.parse(fs.readFileSync(upstreamFile, "utf8"));
  const checkout = fs.mkdtempSync(path.join(os.tmpdir(), "upstream-skills-"));
  try {
    git(
      [
        "-c",
        "advice.detachedHead=false",
        "clone",
        "--quiet",
        "--depth",
        "1",
        "--branch",
        `v${upstream.version}`,
        upstream.repository,
        checkout,
      ],
      root,
    );
    for (const name of upstream.skills) {
      const from = findUpstreamSkill(checkout, name);
      const to = path.join(source, name);
      fs.rmSync(to, { recursive: true, force: true });
      fs.cpSync(from, to, { recursive: true });
    }
    fs.copyFileSync(path.join(checkout, "LICENSE"), licenceFile);
    upstream.commit = git(["rev-parse", "HEAD"], checkout).trim();
    fs.writeFileSync(upstreamFile, `${JSON.stringify(upstream, null, 2)}\n`);
  } finally {
    fs.rmSync(checkout, { recursive: true, force: true });
  }
  console.log(
    `Vendored ${upstream.skills.length} skills at v${upstream.version} (${upstream.commit})`,
  );
  mirror();
}

const mode = process.argv[2];
if (
  process.argv.length > 3 ||
  ![undefined, "--check", "--update"].includes(mode)
) {
  console.error("usage: node scripts/sync-skills.mjs [--check | --update]");
  process.exit(2);
}
if (mode === "--check") check();
else if (mode === "--update") update();
else mirror();
