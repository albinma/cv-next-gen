// The Generic Resume render gates: `pnpm resume:check`. They run inside the
// aggregate check (docs/SPEC.md sections 6 and 14).
//
//   determinism   two renders of one commit give the same bytes
//   fonts         the PDF embeds only committed fonts
//   metadata      the PDF's metadata is exactly the expected set
//   tags          the PDF is tagged
//   pages         the resume is within the page cap
//   snapshots     the committed page snapshots are what a render gives now

import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import type { ResolvedResume } from "../../src/lib/career-data/load.ts";
import {
  genericResume,
  snapshotFolder,
  snapshotsIn,
  snapshotStem,
} from "../../src/lib/resume/generic.ts";
import {
  commitTime,
  fontFolder,
  maxPages,
  pinnedTypst,
  renderPages,
  renderPdf,
  root,
} from "../../src/lib/resume/render.ts";
import { inspectPdf, postScriptName, type PdfFacts } from "./pdf.ts";

export interface Finding {
  gate: "determinism" | "fonts" | "metadata" | "tags" | "pages" | "snapshots";
  message: string;
}

const sha256 = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");

/** The PostScript name of every committed desktop font. */
export function committedFonts(folder: string = fontFolder): string[] {
  return fs
    .readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((name) => [".ttf", ".otf"].includes(path.extname(name)))
    .map((name) => postScriptName(fs.readFileSync(path.join(folder, name))))
    .sort();
}

/** The PDF embeds no font outside the committed set. */
export function fontFindings(facts: PdfFacts, committed: string[]): Finding[] {
  return facts.fonts
    .filter((font) => !committed.includes(font))
    .map((font) => ({
      gate: "fonts",
      message: `the PDF embeds "${font}", which is not a committed font`,
    }));
}

/** A time in seconds as a PDF date in UTC: D:20231114221320Z. */
export function pdfDate(seconds: number): string {
  const iso = new Date(seconds * 1000).toISOString();
  return `D:${iso.slice(0, 19).replace(/[-:T]/g, "")}Z`;
}

/**
 * The metadata is exactly: the owner's name, a title, the fixed timestamp
 * and what Typst writes as producer.
 */
export function metadataFindings(
  facts: PdfFacts,
  document: ResolvedResume,
  timestamp: number,
  typstVersion: string,
): Finding[] {
  const expected: Record<string, string> = {
    Author: document.name,
    Title: `${document.name}, resume`,
    Creator: `Typst ${typstVersion}`,
    CreationDate: pdfDate(timestamp),
    ModDate: pdfDate(timestamp),
  };
  const findings: Finding[] = [];
  for (const key of new Set([
    ...Object.keys(expected),
    ...Object.keys(facts.info),
  ])) {
    if (!(key in expected)) {
      findings.push({
        gate: "metadata",
        message: `the PDF has the metadata field "${key}", which is not in the expected set`,
      });
    } else if (facts.info[key] !== expected[key]) {
      findings.push({
        gate: "metadata",
        message: `the metadata field "${key}" must be "${expected[key]}", and is ${key in facts.info ? `"${facts.info[key]}"` : "missing"}`,
      });
    }
  }
  return findings;
}

/** The PDF is tagged and within the page cap. */
export function shapeFindings(facts: PdfFacts): Finding[] {
  const findings: Finding[] = [];
  if (!facts.tagged) {
    findings.push({ gate: "tags", message: "the PDF is not tagged" });
  }
  if (facts.pages > maxPages) {
    findings.push({
      gate: "pages",
      message: `the resume is ${facts.pages} pages long. The cap is ${maxPages}`,
    });
  }
  return findings;
}

/**
 * The committed snapshots are the fresh ones, byte for byte. Both are maps
 * from file name to a hash of the file.
 */
export function snapshotFindings(
  committed: Map<string, string>,
  fresh: Map<string, string>,
): Finding[] {
  const findings: Finding[] = [];
  const add = (message: string) =>
    findings.push({
      gate: "snapshots",
      message: `${message}. Run: pnpm resume:snapshots`,
    });
  for (const [name, hash] of fresh) {
    if (!committed.has(name)) add(`${name} is not committed`);
    else if (committed.get(name) !== hash) add(`${name} is stale`);
  }
  for (const name of committed.keys()) {
    if (!fresh.has(name)) add(`${name} is a page the resume no longer has`);
  }
  return findings;
}

function hashes(folder: string, names: string[]): Map<string, string> {
  return new Map(
    names.map((name) => [
      name,
      sha256(fs.readFileSync(path.join(folder, name))),
    ]),
  );
}

/** Everything the gates find wrong with the Generic Resume as it renders now. */
export async function checkGenericResume(): Promise<Finding[]> {
  const document = genericResume();
  const options = { timestamp: commitTime() };
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "resume-check-"));
  try {
    const first = path.join(work, "first.pdf");
    const second = path.join(work, "second.pdf");
    renderPdf(document, first, options);
    renderPdf(document, second, options);
    const bytes = fs.readFileSync(first);
    const findings: Finding[] = [];
    if (sha256(bytes) !== sha256(fs.readFileSync(second))) {
      findings.push({
        gate: "determinism",
        message: "two renders of the same commit gave different bytes",
      });
    }
    const facts = await inspectPdf(bytes);
    findings.push(
      ...fontFindings(facts, committedFonts()),
      ...metadataFindings(facts, document, options.timestamp, pinnedTypst()),
      ...shapeFindings(facts),
    );
    const pages = path.join(work, "pages");
    fs.mkdirSync(pages);
    const fresh = renderPages(document, pages, snapshotStem, options);
    findings.push(
      ...snapshotFindings(
        hashes(snapshotFolder, snapshotsIn(snapshotFolder)),
        hashes(pages, fresh),
      ),
    );
    return findings;
  } finally {
    fs.rmSync(work, { recursive: true });
  }
}

if (import.meta.main) {
  process.chdir(root);
  const findings = await checkGenericResume();
  if (findings.length > 0) {
    console.error("The Generic Resume does not pass its gates:");
    for (const finding of findings) {
      console.error(`  ${finding.message} [${finding.gate}]`);
    }
    process.exit(1);
  }
  console.log("The Generic Resume passes its gates");
}
