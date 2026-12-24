// The list: `pnpm app list` (docs/SPEC.md section 9).
//
// It reads every Application folder and prints a table, newest first. It
// validates every record against the schema and hashes every sent/ folder
// against its manifest. It reports, stores nothing and never repairs.

import fs from "node:fs";
import path from "node:path";
import { sentProblems } from "./manifest.ts";
import {
  applicationFiles,
  applicationsFolderName,
  daysBetween,
  isDate,
  readRecord,
} from "./record.ts";

export interface ListRunOptions {
  /** The folder of Private Material: private/ of this repo. */
  privateFolder: string;
  /** Today, written YYYY-MM-DD: what "days since" counts up to. */
  today: string;
  print: (line: string) => void;
}

const header = ["Company", "Role", "Status", "Applied", "Days since"];

/** Rows as lines, each column as wide as its widest cell. */
function table(rows: string[][]): string[] {
  const widths = header.map((_, column) =>
    Math.max(...rows.map((row) => (row[column] ?? "").length)),
  );
  return rows.map((row) =>
    row
      .map((cell, column) => cell.padEnd(widths[column] ?? 0))
      .join("  ")
      .trimEnd(),
  );
}

/**
 * The command. It takes no argument. Returns the exit code: 0 when every
 * record is valid and every sent/ folder matches its manifest, 1 when
 * anything is flagged, 2 when the call is wrong.
 */
export function run(args: string[], options: ListRunOptions): number {
  const { print } = options;
  if (args.length > 0) {
    print("Usage: pnpm app list. It takes no argument");
    return 2;
  }
  const root = path.join(options.privateFolder, applicationsFolderName);
  const names = fs.existsSync(root)
    ? fs
        .readdirSync(root, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        // The name starts with the day the folder was created.
        .sort()
        .reverse()
    : [];
  if (names.length === 0) {
    print(`No Applications under ${root}`);
    return 0;
  }

  const rows: string[][] = [];
  const flagged: string[] = [];
  for (const name of names) {
    const folder = path.join(root, name);
    const flag = (message: string) => flagged.push(`  ${name}: ${message}`);

    const { record, problems } = readRecord(folder);
    for (const problem of problems) {
      flag(`${applicationFiles.record}: ${problem.message}`);
    }
    if (record === undefined) {
      rows.push([name, "", "not valid", "", ""]);
    } else {
      const { applied } = record;
      // The schema holds the shape of the date, not the calendar.
      const known = applied !== undefined && isDate(applied);
      if (applied !== undefined && !known) {
        flag(`${applicationFiles.record}: applied is not a date`);
      }
      rows.push([
        record.company,
        record.role,
        record.status,
        applied ?? "",
        known ? String(daysBetween(applied, options.today)) : "",
      ]);
    }

    const sent = path.join(folder, applicationFiles.sent);
    if (fs.existsSync(sent)) {
      for (const problem of sentProblems(sent)) {
        flag(`${applicationFiles.sent}/${problem}`);
      }
    }
  }

  for (const line of table([header, ...rows])) print(line);
  if (flagged.length === 0) return 0;
  print("");
  print("Flagged, and left as found:");
  for (const line of flagged) print(line);
  return 1;
}
