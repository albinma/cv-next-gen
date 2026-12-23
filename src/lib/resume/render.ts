// The renderer: a resolved document in, a PDF or page images out, through
// Typst (docs/SPEC.md section 6). Rendering is a pure function of the
// document, the template, the tokens, the committed fonts and the
// timestamp it is given.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type {
  ResolvedCoverLetter,
  ResolvedResume,
} from "../career-data/load.ts";
import { assertResolved, assertResolvedCoverLetter } from "./resolve.ts";

export const root = path.join(import.meta.dirname, "..", "..", "..");

/** The one folder that may hold a document with Private Contact Details. */
export const privateFolder = path.join(root, "private");

/** The committed desktop fonts: the only fonts a render can use. */
export const fontFolder = path.join(root, "src", "design", "fonts");

const template = path.join(root, "src", "resume", "resume.typ");

const letterTemplate = path.join(root, "src", "resume", "cover-letter.typ");

/** A resume is two pages at most. A spec value, changed by pull request. */
export const maxPages = 2;

/** A Cover Letter is one page. A spec value, changed by pull request. */
export const maxLetterPages = 1;

/** The resolution of the page images. Changing it changes every snapshot. */
export const snapshotPpi = 144;

/** The Typst version pinned in mise.toml. */
export function pinnedTypst(): string {
  const pins = fs.readFileSync(path.join(root, "mise.toml"), "utf8");
  const version = /^typst\s*=\s*"([^"]+)"/m.exec(pins)?.[1];
  if (version === undefined) throw new Error("mise.toml does not pin typst");
  return version;
}

/**
 * Throws unless `typst --version` printed the pinned version. Another
 * version gives other bytes, so a render with it is worth nothing.
 */
export function assertPinnedTypst(versionOutput: string, pinned: string): void {
  const version = /^typst (\S+)/.exec(versionOutput.trim())?.[1];
  if (version !== pinned) {
    throw new Error(
      `Typst ${pinned} is pinned in mise.toml, but this is ${version ?? "not Typst"}. Run: mise install`,
    );
  }
}

function typst(args: string[]): string {
  // No shell: `typst` resolves to typst.exe on Windows by itself.
  const result = spawnSync("typst", args, { encoding: "utf8" });
  if (result.error !== undefined) {
    throw new Error(
      `Cannot run Typst (${result.error.message}). Install the pinned toolchain: mise install`,
    );
  }
  if (result.status !== 0) {
    throw new Error(`Typst failed:\n${result.stderr.trim()}`);
  }
  return result.stdout;
}

/**
 * The committer time of HEAD, in seconds: the creation timestamp of every
 * render. A dirty tree gets the time of HEAD too.
 */
export function commitTime(): number {
  const result = spawnSync("git", ["log", "-1", "--format=%ct", "HEAD"], {
    cwd: root,
    encoding: "utf8",
  });
  const seconds = Number(result.stdout.trim());
  if (result.status !== 0 || !Number.isInteger(seconds) || seconds <= 0) {
    throw new Error("Cannot read the commit time of HEAD from git");
  }
  return seconds;
}

/**
 * Throws when a document that carries Private Contact Details would be
 * written anywhere outside private/. The message never holds a value.
 */
export function assertMayWrite(
  document: { kind?: string; contact?: unknown },
  out: string,
  allowed: string = privateFolder,
): void {
  // Only a document that says it is the Generic Resume, and carries no
  // contact block, may go anywhere. A Cover Letter has no kind and never
  // passes here.
  if (document.kind === "generic" && document.contact === undefined) return;
  const inside = path.relative(path.resolve(allowed), path.resolve(out));
  if (inside === "" || inside.startsWith("..") || path.isAbsolute(inside)) {
    throw new Error(
      "A document with Private Contact Details is only ever written under private/",
    );
  }
}

export interface RenderOptions {
  /** The PDF creation timestamp, in seconds. */
  timestamp: number;
  /**
   * The one folder that may hold a document with Private Contact Details.
   * It is private/ of this repo. Only a test gives another: a fake one.
   */
  privateFolder?: string;
}

/**
 * Compile one Typst template to a file. The template sees the committed
 * fonts and no others, and the inputs it is given, as strings.
 */
export function compileTemplate(
  templateFile: string,
  out: string,
  inputs: Record<string, string>,
  options: RenderOptions,
  extra: string[] = [],
): void {
  assertPinnedTypst(typst(["--version"]), pinnedTypst());
  fs.mkdirSync(path.dirname(out), { recursive: true });
  typst([
    "compile",
    "--root",
    root,
    // The committed fonts and no others: not the system's, and not the
    // ones built into the Typst binary.
    "--font-path",
    fontFolder,
    "--ignore-system-fonts",
    "--ignore-embedded-fonts",
    "--creation-timestamp",
    String(options.timestamp),
    ...Object.entries(inputs).flatMap(([name, value]) => [
      "--input",
      `${name}=${value}`,
    ]),
    ...extra,
    templateFile,
    out,
  ]);
}

function compile(
  document: ResolvedResume,
  out: string,
  options: RenderOptions,
  extra: string[],
): void {
  assertResolved(document);
  assertMayWrite(document, out, options.privateFolder);
  compileTemplate(
    template,
    out,
    {
      // The document goes in as an input, never as a file: a Tailored
      // Resume carries Private Contact Details, and nothing may land
      // outside private/.
      document: JSON.stringify(document),
      "max-pages": String(maxPages),
    },
    options,
    extra,
  );
}

/** Render a resolved document to one PDF file. */
export function renderPdf(
  document: ResolvedResume,
  file: string,
  options: RenderOptions,
): void {
  compile(document, file, options, []);
}

/**
 * Render a resolved document to one PNG per page, named <stem>-<page>.png
 * in a folder. Returns the file names, in page order.
 */
export function renderPages(
  document: ResolvedResume,
  folder: string,
  stem: string,
  options: RenderOptions,
): string[] {
  const pattern = path.join(folder, `${stem}-{p}.png`);
  compile(document, pattern, options, ["--ppi", String(snapshotPpi)]);
  const page = new RegExp(`^${stem}-(\\d+)\\.png$`);
  return fs
    .readdirSync(folder)
    .filter((name) => page.test(name))
    .sort(
      (a, b) => Number(page.exec(a)?.[1] ?? 0) - Number(page.exec(b)?.[1] ?? 0),
    );
}

/**
 * Render the resolved document of a Cover Letter to one PDF file. It
 * always carries Private Contact Details, so the file is under private/.
 */
export function renderCoverLetter(
  document: ResolvedCoverLetter,
  file: string,
  options: RenderOptions,
): void {
  assertResolvedCoverLetter(document);
  assertMayWrite(document, file, options.privateFolder);
  compileTemplate(
    letterTemplate,
    file,
    {
      document: JSON.stringify(document),
      "max-pages": String(maxLetterPages),
    },
    options,
  );
}
