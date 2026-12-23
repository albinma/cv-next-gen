// The Tailoring check: `pnpm app check <tailoring.md>`. It says, the same
// way every time, whether a Tailoring adds a claim that is not in Career
// Data: docs/SPEC.md section 8 and ADR 0006.
//
// It is the only gate of a Tailoring, and it is plain code. In CI it runs
// against the fake Career Data and the fake Tailorings of fixtures/, as
// unit tests. A real Tailoring is Private Material and never reaches CI.

import fs from "node:fs";
import path from "node:path";
import {
  CareerDataError,
  formatProblem,
  loadCareerData,
  type CareerData,
  type Problem,
} from "../../src/lib/career-data/load.ts";
import {
  readTailoring,
  type TailoringFile,
} from "../../src/lib/tailoring/read.ts";
import {
  addedQuantities,
  coverLetter,
  identifiers,
  metrics,
  names,
  positionOrder,
  selection,
  skills,
  summary,
  type Finding,
} from "./rules.ts";

/**
 * Everything a Tailoring adds that is not in Career Data, in a fixed order:
 * rule by rule, each in the order the file writes things. `today` is the
 * month a current Position runs to, written YYYY-MM. It is an input: the
 * check never reads the clock.
 */
export function checkTailoring(
  data: CareerData,
  file: TailoringFile,
  today: string,
): Finding[] {
  const { tailoring } = file;
  return [
    ...identifiers(data, tailoring),
    ...selection(data, tailoring),
    ...positionOrder(data, tailoring),
    ...metrics(data, tailoring),
    ...addedQuantities(data, tailoring),
    ...skills(data, tailoring),
    ...names(data, tailoring),
    ...summary(data, tailoring, today),
    ...coverLetter(data, file, today),
  ];
}

/** Everything wrong with a Tailoring file, read and checked. */
export function checkTailoringFile(
  file: string,
  data: CareerData,
  today: string,
): Problem[] {
  const { tailoring, problems } = readTailoring(file);
  if (tailoring === undefined) return problems;
  return checkTailoring(data, tailoring, today).map((finding) => ({
    ...finding,
    file,
  }));
}

export interface RunOptions {
  /** The Career Data folder. */
  career: string;
  /** The month a current Position runs to, written YYYY-MM. */
  month: string;
  print: (line: string) => void;
}

/**
 * The command. `args` is one path: a Tailoring file, or the folder that
 * holds a tailoring.md. Returns the exit code: 0 for a pass, 1 for a
 * Tailoring that fails, 2 for a call that is wrong.
 */
export function run(args: string[], options: RunOptions): number {
  const [given] = args;
  if (given === undefined || args.length !== 1) {
    options.print(
      "Usage: pnpm app check <tailoring.md, or the folder that holds it>",
    );
    return 2;
  }
  const isFolder = fs.statSync(given, { throwIfNoEntry: false })?.isDirectory();
  const file = isFolder ? path.join(given, "tailoring.md") : given;

  let data: CareerData;
  try {
    data = loadCareerData(options.career);
  } catch (error) {
    if (!(error instanceof CareerDataError)) throw error;
    options.print(error.message);
    return 1;
  }
  const problems = checkTailoringFile(file, data, options.month);
  if (problems.length === 0) {
    options.print("The Tailoring passes the check");
    return 0;
  }
  options.print("The Tailoring fails the check:");
  for (const problem of problems) options.print(formatProblem(problem));
  return 1;
}
