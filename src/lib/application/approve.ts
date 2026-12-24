// Approval: `pnpm app approve <Application folder>` (docs/SPEC.md section
// 9). It freezes the Sent Documents of one Application.
//
//   the refusals       status, a clean repo, HEAD merged, no sent/
//   the check          as every render: it fails → nothing is written
//   the confirmation   the owner types the company name, at a terminal
//   the render         from scratch, from the frozen copy of the Tailoring
//   sent/              the documents, the copies, the manifest: read-only
//   the record         status applied, with the date applied
//
// There is no flag to skip a refusal, the check or the confirmation, and
// no command to undo an approval. Nothing here reads the clock.

import fs from "node:fs";
import path from "node:path";
import { parseDocument, stringify } from "yaml";
import type { SentManifest } from "../career-data/load.ts";
import { schemaErrors } from "../career-data/schema.ts";
import {
  isInside,
  prepare,
  reason,
  writeDocuments,
  type RenderRunOptions,
} from "../tailoring/render.ts";
import { hashFolder, manifestFileName } from "./manifest.ts";
import { applicationFiles, isDate, readRecord } from "./record.ts";
import type { Repo } from "./repo.ts";

export interface ApproveRunOptions extends RenderRunOptions {
  /** Today, written YYYY-MM-DD: the date applied, unless --date gives one. */
  today: string;
  /** The approval time, in UTC, written YYYY-MM-DDTHH:MM:SSZ. */
  now: () => string;
  /** The Typst version that renders: the pinned one. */
  typst: () => string;
  repo: Repo;
  /**
   * Asks the owner a question at a terminal and gives the line typed, or
   * nothing when there is no terminal to ask at.
   */
  confirm: (question: string) => Promise<string | undefined>;
}

const usage =
  "Usage: pnpm app approve <the Application folder> [--date YYYY-MM-DD]. The date is the date applied, when it is not today";

/** The folder the Sent Documents are built in, then renamed to sent/. */
const stagingName = "sent.partial";

/** The resolved documents, as rendered, in sent/. */
const resolvedFiles = {
  resume: "resume.json",
  letter: "cover-letter.json",
} as const;

/** Characters a file name cannot hold on Windows. */
const notInFileName = /[<>:"/\\|?*]/g;

/** The names of the two PDFs. They carry the owner's name and no company. */
export function sentDocumentNames(owner: string): {
  resume: string;
  letter: string;
} {
  const name = owner.replace(notInFileName, "").trim();
  return {
    resume: `${name} - Resume.pdf`,
    letter: `${name} - Cover Letter.pdf`,
  };
}

/** The folder and the date applied, or nothing when the call is wrong. */
function parseArgs(
  args: string[],
  today: string,
): { folder: string; applied: string } | undefined {
  const rest = [...args];
  let applied = today;
  const flag = rest.findIndex((arg) => arg.startsWith("-"));
  if (flag !== -1) {
    const [name, inline] = (rest[flag] as string).split("=", 2);
    if (name !== "--date") return undefined;
    const value = inline ?? rest[flag + 1];
    if (value === undefined || !isDate(value)) return undefined;
    applied = value;
    rest.splice(flag, inline === undefined ? 2 : 1);
  }
  const [folder] = rest;
  if (folder === undefined || rest.length !== 1 || folder.startsWith("-")) {
    return undefined;
  }
  return { folder, applied };
}

/** Every reason an Application cannot be approved as things stand. */
function refusalsOf(folder: string, status: string, repo: Repo): string[] {
  const refusals: string[] = [];
  if (status !== "drafting") {
    refusals.push(
      `the status is ${status}, and only a drafting Application is approved`,
    );
  }
  if (fs.existsSync(path.join(folder, applicationFiles.sent))) {
    refusals.push(
      `${applicationFiles.sent}/ already exists: an Application has at most one set of Sent Documents`,
    );
  }
  const changed = repo.changed();
  if (changed.length > 0) {
    refusals.push(
      `the repo has changes that are not committed (${changed.length} ${changed.length === 1 ? "path" : "paths"}, the first is ${changed[0]})`,
    );
  }
  if (!repo.merged()) {
    refusals.push(
      "HEAD is not an ancestor of origin/main: Sent Documents only claim what is in merged Career Data",
    );
  }
  for (const name of [applicationFiles.posting, applicationFiles.tailoring]) {
    if (!fs.existsSync(path.join(folder, name))) {
      refusals.push(`${name} is missing`);
    }
  }
  return refusals;
}

/**
 * The command. Returns the exit code: 0 when the Sent Documents were
 * frozen, 1 when approval was refused or the Tailoring cannot be rendered,
 * 2 when the call is wrong or the contact file cannot be used. On anything
 * but 0 there is no sent/ and the record is untouched.
 */
export async function run(
  args: string[],
  options: ApproveRunOptions,
): Promise<number> {
  const { print } = options;
  const parsed = parseArgs(args, options.today);
  if (parsed === undefined) {
    print(usage);
    return 2;
  }
  const { folder, applied } = parsed;
  if (
    !isInside(options.privateFolder, folder) ||
    !fs.statSync(folder, { throwIfNoEntry: false })?.isDirectory()
  ) {
    print("An Application is a folder under private/applications/");
    return 2;
  }

  const { record, problems } = readRecord(folder);
  if (record === undefined) {
    print("The record is not valid, so nothing was approved:");
    for (const problem of problems) {
      print(`  ${applicationFiles.record}: ${problem.message}`);
    }
    return 1;
  }

  // The refusals. Every one that holds is said, not only the first.
  const sent = path.join(folder, applicationFiles.sent);
  const refusals = refusalsOf(folder, record.status, options.repo);
  if (refusals.length > 0) {
    print("Approval refused, and nothing was written:");
    for (const refusal of refusals) print(`  ${refusal}`);
    return 1;
  }
  // The commit the Sent Documents will claim. It is checked again below.
  const commit = options.repo.commit();

  // The check, before the owner is asked anything.
  const first = prepare(path.join(folder, applicationFiles.tailoring), options);
  if (!first.ok) {
    for (const line of first.lines) print(line);
    return first.code;
  }

  // The typed confirmation: the control that keeps an agent from approving.
  print(
    `This freezes the Sent Documents of ${record.company}, ${record.role}, with ${applied} as the date applied. It cannot be undone by a command.`,
  );
  const typed = await options.confirm("Type the company name to approve: ");
  if (typed === undefined) {
    print(
      "Approval refused: it is confirmed by the owner, typing at a terminal",
    );
    return 1;
  }
  if (typed.trim() !== record.company.trim()) {
    print("Approval refused: that is not the company name of the record");
    return 1;
  }

  // Built beside sent/ and renamed at the end, so sent/ is whole or absent.
  const staging = path.join(folder, stagingName);
  fs.rmSync(staging, { recursive: true, force: true });
  fs.mkdirSync(staging);
  const abandon = (code: 1 | 2, lines: string[]) => {
    fs.rmSync(staging, { recursive: true, force: true });
    for (const line of lines) print(line);
    return code;
  };

  // The copies are frozen first and the render reads the copy, so the
  // documents come from exactly the Tailoring that sits beside them.
  for (const name of [applicationFiles.posting, applicationFiles.tailoring]) {
    fs.copyFileSync(path.join(folder, name), path.join(staging, name));
  }
  const prepared = prepare(
    path.join(staging, applicationFiles.tailoring),
    options,
  );
  if (!prepared.ok) return abandon(prepared.code, prepared.lines);

  const names = sentDocumentNames(prepared.resume.name);
  try {
    writeDocuments(
      prepared,
      {
        resume: path.join(staging, names.resume),
        letter: path.join(staging, names.letter),
      },
      options,
    );
  } catch (error) {
    return abandon(1, [
      `The render failed, so nothing was approved: ${reason(error)}`,
    ]);
  }
  const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
  fs.writeFileSync(
    path.join(staging, resolvedFiles.resume),
    json(prepared.resume),
  );
  if (prepared.letter !== undefined) {
    fs.writeFileSync(
      path.join(staging, resolvedFiles.letter),
      json(prepared.letter),
    );
  }

  const manifest: SentManifest = {
    commit,
    typst: options.typst(),
    approved: options.now(),
    files: hashFolder(staging),
  };
  const errors = schemaErrors("sentManifest", manifest);
  if (errors.length > 0) {
    return abandon(1, [
      "The manifest would not be valid, so nothing was approved:",
      ...errors.map((error) => `  ${error}`),
    ]);
  }
  fs.writeFileSync(path.join(staging, manifestFileName), stringify(manifest));

  // The owner may have sat at the question for a while, and the render
  // read Career Data after it. So everything is asked again: the repo must
  // be as it was, on the same commit, and the record still drafting.
  const moved = refusalsOf(
    folder,
    readRecord(folder).record?.status ?? "not valid",
    options.repo,
  );
  if (options.repo.commit() !== commit) {
    moved.push("HEAD moved to another commit");
  }
  if (moved.length > 0) {
    return abandon(1, [
      "Approval refused, and nothing was written: the repo or the Application changed while it ran:",
      ...moved.map((line) => `  ${line}`),
    ]);
  }

  fs.renameSync(staging, sent);
  const written = fs.readdirSync(sent).sort();
  for (const name of written) fs.chmodSync(path.join(sent, name), 0o444);

  // The one automated change to the record. The owner's comments stay.
  const recordFile = path.join(folder, applicationFiles.record);
  const document = parseDocument(fs.readFileSync(recordFile, "utf8"));
  document.set("status", "applied");
  document.set("applied", applied);
  fs.writeFileSync(recordFile, document.toString());

  print(`Approved. The Sent Documents are in ${sent}, read-only:`);
  for (const name of written) print(`  ${name}`);
  print(`The status is applied, and the date applied is ${applied}`);
  return 0;
}
