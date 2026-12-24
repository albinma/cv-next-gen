// The Application and Tailoring commands: `pnpm app <command>`
// (docs/SPEC.md section 12). Each command is a function from its arguments
// to an exit code, added to the list below.

import process from "node:process";
import readline from "node:readline/promises";
import { run as check } from "../../../checks/tailoring/check.ts";
import { siteUrl } from "../../site/config.ts";
import { run as approve } from "../application/approve.ts";
import { run as list } from "../application/list.ts";
import { run as scaffold } from "../application/new.ts";
import { gitRepo } from "../application/repo.ts";
import { careerFolder } from "../career-data/load.ts";
import {
  commitTime,
  pinnedTypst,
  privateFolder,
  root,
} from "../resume/render.ts";
import { run as render } from "../tailoring/render.ts";

// The clock is read here and nowhere else: every command takes its dates
// as arguments.

/** Today in the owner's time zone, written YYYY-MM-DD. */
function today(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/** This month, written YYYY-MM. */
function thisMonth(): string {
  return today().slice(0, 7);
}

/** Now, in UTC, written YYYY-MM-DDTHH:MM:SSZ. */
function now(): string {
  return new Date().toISOString().replace(/\.\d+Z$/, "Z");
}

/**
 * One line typed by the owner, or nothing when the command is not run at
 * a terminal: a pipe or an agent's shell cannot confirm an approval.
 */
async function ask(question: string): Promise<string | undefined> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) return undefined;
  const terminal = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    return await terminal.question(question);
  } finally {
    terminal.close();
  }
}

type Command = (args: string[]) => number | Promise<number>;

export const commands: Record<string, Command> = {
  // The Tailoring check. A current Position runs to this month.
  check: (args) =>
    check(args, {
      career: careerFolder,
      month: thisMonth(),
      print: (line) => console.log(line),
    }),
  // The Tailored render. It runs the check first and takes no flag.
  render: (args) =>
    render(args, {
      career: careerFolder,
      month: thisMonth(),
      privateFolder,
      site: siteUrl,
      timestamp: commitTime,
      print: (line) => console.log(line),
    }),
  // The scaffold of an Application: the folder, the record, an empty posting.
  new: (args) =>
    scaffold(args, {
      privateFolder,
      today: today(),
      print: (line) => console.log(line),
    }),
  // Every Application and its Application Status, with the sent/ folders
  // checked against their manifests.
  list: (args) =>
    list(args, {
      privateFolder,
      today: today(),
      print: (line) => console.log(line),
    }),
  // Approval: it freezes the Sent Documents. Only the owner runs it, and it
  // asks for a typed confirmation at a terminal.
  approve: (args) =>
    approve(args, {
      career: careerFolder,
      month: thisMonth(),
      privateFolder,
      site: siteUrl,
      timestamp: commitTime,
      today: today(),
      now,
      typst: pinnedTypst,
      repo: gitRepo(root),
      confirm: ask,
      print: (line) => console.log(line),
    }),
};

if (import.meta.main) {
  const [name, ...args] = process.argv.slice(2);
  const command = name === undefined ? undefined : commands[name];
  if (command === undefined) {
    console.error(
      `Usage: pnpm app <command>. The commands are: ${Object.keys(commands).join(", ")}`,
    );
    process.exit(2);
  }
  process.exit(await command(args));
}
