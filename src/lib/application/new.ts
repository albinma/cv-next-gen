// The scaffold: `pnpm app new <company> <role> <posting link>`
// (docs/SPEC.md section 9).
//
// It creates the Application folder with its record, status drafting, and
// an empty posting.md that holds the link. The owner pastes the posting
// text. Nothing is scraped, and nothing is drafted.

import fs from "node:fs";
import path from "node:path";
import { stringify } from "yaml";
import type { ApplicationRecord } from "../career-data/load.ts";
import { schemaErrors } from "../career-data/schema.ts";
import { applicationFiles, applicationsFolderName, slug } from "./record.ts";

export interface NewRunOptions {
  /** The folder of Private Material: private/ of this repo. */
  privateFolder: string;
  /** The day the folder is created, written YYYY-MM-DD. */
  today: string;
  print: (line: string) => void;
}

const usage =
  "Usage: pnpm app new <company> <role> <posting link>. Quote a name that has a space in it";

/** The record as the scaffold writes it, with the optional fields shown. */
function recordText(record: ApplicationRecord): string {
  return [
    "# The record of this Application: docs/agents/applications.md",
    stringify(record).trimEnd(),
    "# source: where the lead came from",
    "# notes: |",
    "#   free text",
    "",
  ].join("\n");
}

/**
 * The command. Returns the exit code: 0 when the folder was created, 1
 * when it already exists, 2 when the call is wrong.
 */
export function run(args: string[], options: NewRunOptions): number {
  const { print } = options;
  const [company, role, posting] = args.map((arg) => arg.trim());
  if (
    args.length !== 3 ||
    company === undefined ||
    role === undefined ||
    posting === undefined ||
    args.some((arg) => arg.startsWith("-"))
  ) {
    print(usage);
    return 2;
  }
  const record: ApplicationRecord = {
    company,
    role,
    posting,
    status: "drafting",
  };
  const errors = schemaErrors("application", record);
  if (errors.length > 0) {
    for (const error of errors)
      print(`The record would not be valid: ${error}`);
    print(usage);
    return 2;
  }
  const companySlug = slug(company);
  const roleSlug = slug(role);
  if (companySlug === "" || roleSlug === "") {
    print(
      "The company and the role each need a letter or a digit: the folder is named after them",
    );
    return 2;
  }

  const folder = path.join(
    options.privateFolder,
    applicationsFolderName,
    `${options.today}-${companySlug}-${roleSlug}`,
  );
  if (fs.existsSync(folder)) {
    print(`${folder} already exists, so nothing was written`);
    return 1;
  }
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(
    path.join(folder, applicationFiles.record),
    recordText(record),
  );
  fs.writeFileSync(
    path.join(folder, applicationFiles.posting),
    ["---", stringify({ link: posting }).trimEnd(), "---", "", ""].join("\n"),
  );
  print(`Created ${folder}`);
  print(
    `Paste the text of the Job Posting into ${path.join(folder, applicationFiles.posting)}, under the front matter`,
  );
  return 0;
}
