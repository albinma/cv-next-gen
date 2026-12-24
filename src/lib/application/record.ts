// The Application folder and its record (docs/SPEC.md section 9).
//
//   private/applications/<YYYY-MM-DD>-<company-slug>-<role-slug>/
//     application.yaml   the record, and the only copy of the status
//     posting.md         the Job Posting
//     tailoring.md       the Tailoring
//     out/               working renders
//     sent/              Sent Documents, present only after approval
//
// The record is validated by data/schemas/application.schema.json and by
// nothing else. Nothing here reads the clock: a date is an argument.

import path from "node:path";
import {
  readYaml,
  type ApplicationRecord,
  type Problem,
} from "../career-data/load.ts";

/** The folder of every Application, in the folder of Private Material. */
export const applicationsFolderName = "applications";

/** The files and folders of one Application. */
export const applicationFiles = {
  record: "application.yaml",
  posting: "posting.md",
  tailoring: "tailoring.md",
  sent: "sent",
} as const;

/** A date written YYYY-MM-DD that the calendar has. */
export function isDate(text: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (match === null) return false;
  const [year, month, day] = match.slice(1).map(Number) as [
    number,
    number,
    number,
  ];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** The whole days from one YYYY-MM-DD date to another. */
export function daysBetween(from: string, to: string): number {
  const day = (text: string) => {
    const [year, month, date] = text.split("-").map(Number) as [
      number,
      number,
      number,
    ];
    return Date.UTC(year, month - 1, date) / 86_400_000;
  };
  return Math.round(day(to) - day(from));
}

/**
 * A name as part of a folder name: lowercase letters and digits, with one
 * hyphen wherever anything else was. Empty when the name has neither.
 */
export function slug(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** The record of one Application folder, or what is wrong with it. */
export function readRecord(folder: string): {
  record?: ApplicationRecord;
  problems: Problem[];
} {
  const problems: Problem[] = [];
  const record = readYaml<ApplicationRecord>(
    path.join(folder, applicationFiles.record),
    "application",
    problems,
  );
  return record === undefined ? { problems } : { record, problems };
}
