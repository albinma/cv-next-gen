// The files of the site that are rendered and not written: the Generic
// Resume and the preview image of each page (docs/SPEC.md sections 3 and
// 6). Both come from Typst, so the same commit always gives the same bytes.
// Nothing here is ever committed: the build writes them into its output.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { genericResume } from "../resume/generic.ts";
import {
  commitTime,
  compileTemplate,
  renderPdf,
  root,
} from "../resume/render.ts";

const previewTemplate = path.join(root, "src", "resume", "preview.typ");

/** The size of every preview image, in pixels. */
export const previewSize = { width: 1200, height: 630 };

/** What a preview image shows. */
export interface PreviewCard {
  title: string;
  lines: string[];
  /** The site's address without its scheme, shown at the foot. */
  site: string;
}

/** The bytes of whatever a render writes into a file it is given. */
function rendered(
  name: string,
  render: (file: string) => void,
): Uint8Array<ArrayBuffer> {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "site-files-"));
  try {
    const file = path.join(work, name);
    render(file);
    // A copy on a buffer of its own, which is what a Response body takes.
    return new Uint8Array(fs.readFileSync(file));
  } finally {
    fs.rmSync(work, { recursive: true });
  }
}

/** The Generic Resume as the site serves it. */
export function genericResumePdf(): Uint8Array<ArrayBuffer> {
  return rendered("resume.pdf", (file) =>
    renderPdf(genericResume(), file, { timestamp: commitTime() }),
  );
}

/** One preview image, as a PNG. */
export function previewPng(card: PreviewCard): Uint8Array<ArrayBuffer> {
  return rendered("preview.png", (file) =>
    compileTemplate(
      previewTemplate,
      file,
      { card: JSON.stringify(card) },
      { timestamp: commitTime() },
      // One point is one pixel.
      ["--ppi", "72"],
    ),
  );
}
