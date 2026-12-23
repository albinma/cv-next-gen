// The Application and Tailoring commands: `pnpm app <command>`
// (docs/SPEC.md section 12). Each command is a function from its arguments
// to an exit code, added to the list below.

import process from "node:process";
import { run as check } from "../../../checks/tailoring/check.ts";
import { siteUrl } from "../../site/config.ts";
import { careerFolder } from "../career-data/load.ts";
import { commitTime, privateFolder } from "../resume/render.ts";
import { run as render } from "../tailoring/render.ts";

/** This month, written YYYY-MM. The one place a command reads the clock. */
function thisMonth(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${now.getFullYear()}-${month}`;
}

type Command = (args: string[]) => number;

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
  process.exit(command(args));
}
