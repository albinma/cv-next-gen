// Career Data against its JSON Schemas and its rules: `pnpm career:check`.
// It runs inside the aggregate check (docs/SPEC.md section 14).
//
// It reads data/career/, data/generic-resume.yaml and data/identifiers.yaml,
// and compares the ledger with the one on main.

import { spawnSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { parse } from "yaml";
import {
  dataFolder,
  formatProblem,
  readCareerData,
  readYaml,
  type GenericResumeSelection,
  type IdentifierLedger,
  type Problem,
} from "../../src/lib/career-data/load.ts";
import { schemaErrors } from "../../src/lib/career-data/schema.ts";
import {
  dateRanges,
  inFile,
  ledgerAgrees,
  metricsVerbatim,
  permanence,
  references,
  selectionEligibility,
  selectionOrder,
  uniqueIdentifiers,
} from "./rules.ts";

/** The ledger, as a path below the repo root the way git writes it. */
const ledgerPath = "data/identifiers.yaml";

/**
 * Everything wrong with a data folder: its Career Data, its Generic Resume
 * Selection and its identifier ledger. `mainLedger` is the text of the
 * ledger on main, or undefined when main has none.
 */
export function checkDataFolder(
  folder: string,
  mainLedger: string | undefined,
): Problem[] {
  const career = path.join(folder, "career");
  const selectionFile = path.join(folder, "generic-resume.yaml");
  const ledgerFile = path.join(folder, "identifiers.yaml");

  const { data, problems } = readCareerData(career);
  const selection = readYaml<GenericResumeSelection>(
    selectionFile,
    "genericResume",
    problems,
  );
  const ledger = readYaml<IdentifierLedger>(
    ledgerFile,
    "identifiers",
    problems,
  );

  if (ledger !== undefined) {
    problems.push(...inFile(ledgerFile, permanence(ledger, parseMain())));
  }
  // The rules need Career Data that loaded.
  if (data === undefined) return problems;

  problems.push(
    ...inFile(career, [
      ...uniqueIdentifiers(data),
      ...references(data),
      ...dateRanges(data),
      ...metricsVerbatim(data),
    ]),
  );
  if (ledger !== undefined) {
    problems.push(...inFile(ledgerFile, ledgerAgrees(data, ledger)));
  }
  if (selection !== undefined) {
    problems.push(
      ...inFile(selectionFile, [
        ...selectionEligibility(data, selection),
        ...selectionOrder(data, selection),
      ]),
    );
  }
  return problems;

  function parseMain(): IdentifierLedger | undefined {
    if (mainLedger === undefined) return undefined;
    const value: unknown = parse(mainLedger, { logLevel: "error" });
    const errors = schemaErrors("identifiers", value);
    if (errors.length > 0) {
      throw new Error(`The ledger on main is not valid: ${errors.join("; ")}`);
    }
    return value as IdentifierLedger;
  }
}

function git(args: string[]): { ok: boolean; out: string } {
  const result = spawnSync("git", args, { encoding: "utf8" });
  return { ok: result.status === 0, out: result.stdout.trim() };
}

/**
 * The text of the ledger where this branch left main, or undefined when
 * main had none there. Throws when main cannot be found: permanence that is
 * not compared with anything would pass quietly.
 */
export function ledgerOnMain(): string | undefined {
  const base = git(["merge-base", "HEAD", "origin/main"]);
  if (!base.ok) {
    throw new Error(
      "Cannot find where this branch left origin/main. Fetch it, with its history: git fetch origin main",
    );
  }
  const listed = git(["ls-tree", "--name-only", base.out, "--", ledgerPath]);
  if (!listed.ok) throw new Error(`Cannot read ${base.out} from git`);
  if (listed.out === "") return undefined;
  const shown = spawnSync("git", ["show", `${base.out}:${ledgerPath}`], {
    encoding: "utf8",
  });
  if (shown.status !== 0) throw new Error(`Cannot read ${ledgerPath} on main`);
  return shown.stdout;
}

if (import.meta.main) {
  const root = path.join(dataFolder, "..");
  process.chdir(root);
  const problems = checkDataFolder(
    path.relative(root, dataFolder),
    ledgerOnMain(),
  );
  if (problems.length > 0) {
    console.error("Career Data is not valid:");
    for (const problem of problems) console.error(formatProblem(problem));
    process.exit(1);
  }
  console.log("Career Data is valid");
}
