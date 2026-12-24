// The Tailored render: `pnpm app render <Application folder>`
// (docs/SPEC.md sections 6 and 8, ADR 0006).
//
//   the check          fails → nothing is written
//   the contact file   private/contact.yaml
//   the resolve step   the Tailored Resume, and the Cover Letter if the
//                      Tailoring has text
//   Typst              out/resume.pdf, out/cover-letter.pdf
//   the review report  out/review.md
//
// The check always runs first. There is no flag to skip it, and no flag at
// all. Everything is written into out/ beside the Tailoring, which must be
// under private/.

import fs from "node:fs";
import path from "node:path";
import { checkTailoring } from "../../../checks/tailoring/check.ts";
import {
  CareerDataError,
  formatProblem,
  loadCareerData,
  type CareerData,
  type ResolvedCoverLetter,
  type ResolvedPrivateContact,
  type ResolvedResume,
} from "../career-data/load.ts";
import { renderCoverLetter, renderPdf } from "../resume/render.ts";
import {
  resolveCoverLetter,
  resolveTailoredResume,
} from "../resume/resolve.ts";
import { contactFileName, ContactFileError, readContact } from "./contact.ts";
import { readTailoring, type TailoringFile } from "./read.ts";
import { reviewReport } from "./report.ts";

/** The folder a render writes into, beside the Tailoring. */
export const outFolderName = "out";

/** The files a render writes. Every render removes them all first. */
export const outFiles = {
  resume: "resume.pdf",
  letter: "cover-letter.pdf",
  report: "review.md",
} as const;

export interface RenderRunOptions {
  /** The Career Data folder. */
  career: string;
  /** The month a current Position runs to, written YYYY-MM. */
  month: string;
  /** The folder of Private Material: private/ of this repo. */
  privateFolder: string;
  /** The address of the public site, shown at the top of page one. */
  site: string;
  /** The PDF creation timestamp, in seconds: the commit time of HEAD. */
  timestamp: () => number;
  print: (line: string) => void;
}

const usage =
  "Usage: pnpm app render <the Application folder, or its tailoring.md>. It takes no flag: the check always runs first";

/** Whether a path is inside a folder, and not the folder itself. */
export function isInside(folder: string, file: string): boolean {
  const inside = path.relative(path.resolve(folder), path.resolve(file));
  return inside !== "" && !inside.startsWith("..") && !path.isAbsolute(inside);
}

/** The line of a Typst failure that says a document is over its page cap. */
const overCap =
  /The (?:document|Cover Letter) is \d+ pages? long\. The cap is \d+\./;

/** A Tailoring that passed the check, resolved and ready to render. */
export interface Prepared {
  ok: true;
  data: CareerData;
  tailoring: TailoringFile;
  resume: ResolvedResume;
  /** Absent when the Tailoring has no Cover Letter text. */
  letter: ResolvedCoverLetter | undefined;
}

/** Why there is nothing to render: the lines to print and the exit code. */
export interface NotPrepared {
  ok: false;
  code: 1 | 2;
  lines: string[];
}

/**
 * Everything a render does before Typst runs: Career Data, the check, the
 * contact file and the resolve step. The check always comes first, and
 * nothing here writes a file.
 */
export function prepare(
  file: string,
  options: Pick<
    RenderRunOptions,
    "career" | "month" | "privateFolder" | "site"
  >,
): Prepared | NotPrepared {
  const stop = (code: 1 | 2, lines: string[]): NotPrepared => ({
    ok: false,
    code,
    lines,
  });

  let data: CareerData;
  try {
    data = loadCareerData(options.career);
  } catch (error) {
    if (!(error instanceof CareerDataError)) throw error;
    return stop(1, [error.message]);
  }

  // The check, first. Nothing below runs on a Tailoring that fails it.
  const { tailoring, problems } = readTailoring(file);
  const failures =
    tailoring === undefined
      ? problems
      : checkTailoring(data, tailoring, options.month).map((finding) => ({
          ...finding,
          file,
        }));
  if (tailoring === undefined || failures.length > 0) {
    return stop(1, [
      "The Tailoring fails the check, so nothing was rendered:",
      ...failures.map(formatProblem),
    ]);
  }

  let contact: ResolvedPrivateContact;
  try {
    contact = readContact(path.join(options.privateFolder, contactFileName));
  } catch (error) {
    if (!(error instanceof ContactFileError)) throw error;
    return stop(2, [error.message]);
  }

  try {
    return {
      ok: true,
      data,
      tailoring,
      resume: resolveTailoredResume(
        data,
        tailoring.tailoring,
        contact,
        options.site,
      ),
      letter: resolveCoverLetter(
        data,
        tailoring.tailoring,
        tailoring.letter,
        contact,
        options.site,
      ),
    };
  } catch (error) {
    return stop(1, [`The Tailoring cannot be rendered: ${reason(error)}`]);
  }
}

/**
 * Render the Tailored Resume, and the Cover Letter when there is one, to
 * the files given. Both documents or neither: a resume beside a letter
 * that failed is not a set anyone should send. Throws when Typst fails.
 */
export function writeDocuments(
  prepared: Prepared,
  files: { resume: string; letter: string },
  options: Pick<RenderRunOptions, "privateFolder" | "timestamp">,
): void {
  const render = {
    timestamp: options.timestamp(),
    privateFolder: options.privateFolder,
  };
  try {
    renderPdf(prepared.resume, files.resume, render);
    if (prepared.letter !== undefined) {
      renderCoverLetter(prepared.letter, files.letter, render);
    }
  } catch (error) {
    fs.rmSync(files.resume, { force: true });
    fs.rmSync(files.letter, { force: true });
    throw error;
  }
}

/** What a failed render says: the page cap line when that is the cause. */
export function reason(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return overCap.exec(message)?.[0] ?? message;
}

/**
 * The command. `args` is one path: an Application folder, or its
 * tailoring.md. Returns the exit code: 0 when the documents were written,
 * 1 when the Tailoring fails the check or cannot be rendered, 2 when the
 * call is wrong or the contact file cannot be used. On anything but 0,
 * out/ holds no document.
 */
export function run(args: string[], options: RenderRunOptions): number {
  const { print } = options;
  const [given] = args;
  if (given === undefined || args.length !== 1 || given.startsWith("-")) {
    print(usage);
    return 2;
  }
  const isFolder = fs.statSync(given, { throwIfNoEntry: false })?.isDirectory();
  const file = isFolder ? path.join(given, "tailoring.md") : given;
  if (!isInside(options.privateFolder, file)) {
    print(
      "A Tailored Resume carries Private Contact Details, so it is only rendered for a Tailoring under private/",
    );
    return 2;
  }

  // What an earlier render wrote goes first, so that out/ never holds a
  // document of a Tailoring that no longer passes.
  const out = path.join(path.dirname(file), outFolderName);
  for (const name of Object.values(outFiles)) {
    fs.rmSync(path.join(out, name), { force: true });
  }

  const prepared = prepare(file, options);
  if (!prepared.ok) {
    for (const line of prepared.lines) print(line);
    return prepared.code;
  }
  const { data, tailoring, letter } = prepared;

  const written: string[] = [outFiles.resume];
  if (letter !== undefined) written.push(outFiles.letter);
  try {
    writeDocuments(
      prepared,
      {
        resume: path.join(out, outFiles.resume),
        letter: path.join(out, outFiles.letter),
      },
      options,
    );
  } catch (error) {
    print(`The render failed, so nothing was written: ${reason(error)}`);
    return 1;
  }

  written.push(outFiles.report);
  fs.writeFileSync(
    path.join(out, outFiles.report),
    reviewReport({
      data,
      file: tailoring,
      month: options.month,
      written,
      hasLetter: letter !== undefined,
    }),
  );
  print("The Tailoring passes the check");
  for (const name of written) print(`Wrote ${path.join(out, name)}`);
  if (letter === undefined) {
    print("No Cover Letter: the Tailoring has no Cover Letter text");
  }
  return 0;
}
