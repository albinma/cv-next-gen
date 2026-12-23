// Everything the aggregate check runs, locally: `pnpm verify`.
//
// `pnpm verify <step>...` runs only the named steps. CI runs one job per
// step that way (.github/workflows/ci.yml), so the two can never run a
// different set.
//
// Each step is a pnpm command, started without a shell so that it runs the
// same on Windows, Linux and macOS. Every step runs, even after one fails,
// so one run reports everything that is wrong.

import { spawnSync } from "node:child_process";
import path from "node:path";
import process from "node:process";

export interface Step {
  name: string;
  /** The arguments given to pnpm. */
  pnpm: string[];
}

export const steps: Step[] = [
  { name: "lint", pnpm: ["run", "lint"] },
  { name: "format", pnpm: ["exec", "prettier", "--check", "."] },
  { name: "typecheck", pnpm: ["run", "typecheck"] },
  { name: "test", pnpm: ["run", "test"] },
  { name: "skills", pnpm: ["run", "skills:check"] },
  // Nothing under private/ is tracked. The other leak guard, the scan of
  // staged content, is local only and runs in the pre-commit hook.
  { name: "private", pnpm: ["run", "private:check"] },
  // Career Data against its JSON Schemas and its rules, the Generic Resume
  // Selection and the identifier ledger.
  { name: "career", pnpm: ["run", "career:check"] },
  // Every Case Study: the number check against the metrics of its own
  // Project, and the skeleton gate (sections, length, a diagram).
  { name: "case-studies", pnpm: ["run", "case-studies:check"] },
  // The Generic Resume render: determinism, stale snapshots, the page cap,
  // embedded fonts and the PDF metadata set.
  { name: "resume", pnpm: ["run", "resume:check"] },
  // The raw colour and size value lint on the styles of the site.
  { name: "values", pnpm: ["run", "values:check"] },
  // The site build and its gates: nothing inline, nothing from another
  // origin, the byte budgets, links, and the HTML itself.
  { name: "site", pnpm: ["run", "site:check"] },
  // The browser suite against local Wrangler, the browser in the pinned
  // container: axe, layout, the content security policy and the stale
  // screenshot check. It needs Docker.
  { name: "browser", pnpm: ["run", "test:browser"] },
  // The ruleset on main and the pull request creation policy, as GitHub
  // holds them, against checks/ruleset.json. It needs the network.
  { name: "settings", pnpm: ["run", "settings:check"] },
  // The workflow lint. shellcheck is not in the pinned toolchain, so arbitre
  // is told to leave it out: with it, the result would depend on the machine.
  { name: "arbitre", pnpm: ["exec", "arbitre", "--shellcheck="] },
  { name: "zizmor", pnpm: ["exec", "zizmor", ".github/workflows"] },
  // Every commit that is not on main. The pull request title is linted in CI
  // only: it does not exist locally.
  { name: "commits", pnpm: ["exec", "commitlint", "--from", "origin/main"] },
];

/** The steps with the given names, or every step when no name is given. */
export function selectSteps(all: Step[], names: string[]): Step[] {
  const known = all.map((step) => step.name);
  const unknown = names.filter((name) => !known.includes(name));
  if (unknown.length > 0) {
    throw new Error(
      `Unknown step: ${unknown.join(", ")}. The steps are: ${known.join(", ")}`,
    );
  }
  return names.length === 0
    ? all
    : all.filter((step) => names.includes(step.name));
}

/** Run every step and return the names of the ones that failed. */
export function runSteps(all: Step[], run: (step: Step) => boolean): string[] {
  return all.filter((step) => !run(step)).map((step) => step.name);
}

// pnpm sets npm_execpath to its own entry point when it runs a package
// script. That is a JavaScript file or a binary, depending on how pnpm was
// installed. Starting it directly avoids the pnpm.cmd shim, which Windows
// cannot start without a shell.
function pnpm(args: string[]): boolean {
  const entry = process.env.npm_execpath;
  if (entry === undefined) {
    throw new Error("Run this through pnpm: pnpm verify");
  }
  const isScript = [".js", ".cjs", ".mjs"].includes(path.extname(entry));
  const result = isScript
    ? spawnSync(process.execPath, [entry, ...args], { stdio: "inherit" })
    : spawnSync(entry, args, { stdio: "inherit" });
  return result.status === 0;
}

if (import.meta.main) {
  const selected = selectSteps(steps, process.argv.slice(2));
  const failed = runSteps(selected, (step) => {
    console.log(`\n> ${step.name}`);
    return pnpm(step.pnpm);
  });
  if (failed.length > 0) {
    console.error(`\nverify failed: ${failed.join(", ")}`);
    process.exit(1);
  }
  console.log("\nverify passed");
}
