import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ResolvedResume } from "../../src/lib/career-data/load.ts";
import { genericResume } from "../../src/lib/resume/generic.ts";
import { fontFolder, renderPdf } from "../../src/lib/resume/render.ts";
import {
  checkGenericResume,
  committedFonts,
  fontFindings,
  metadataFindings,
  pdfDate,
  shapeFindings,
  snapshotFindings,
} from "./check.ts";
import { inspectPdf, postScriptName, type PdfFacts } from "./pdf.ts";

const document = { name: "Fixture Person" } as ResolvedResume;
const timestamp = 1_700_000_000;

/** A PDF that passes every gate. Each test changes one thing. */
const good: PdfFacts = {
  pages: 1,
  info: {
    Author: "Fixture Person",
    Title: "Fixture Person, resume",
    Creator: "Typst 0.15.1",
    CreationDate: "D:20231114221320Z",
    ModDate: "D:20231114221320Z",
  },
  fonts: ["Inter-Bold", "Inter-Regular"],
  tagged: true,
};

const messages = (findings: { gate: string; message: string }[]) =>
  findings.map((finding) => `${finding.message} [${finding.gate}]`);

describe("the Generic Resume of the repo", () => {
  it("passes every gate", async () => {
    expect(await checkGenericResume()).toEqual([]);
  });
});

describe("the font gate", () => {
  it("reads the PostScript name of each committed font", () => {
    const file = path.join(fontFolder, "inter", "Inter-Regular.ttf");
    expect(postScriptName(fs.readFileSync(file))).toBe("Inter-Regular");
    expect(committedFonts()).toEqual(["Inter-Bold", "Inter-Regular"]);
  });

  it("passes a PDF that embeds only committed fonts", () => {
    expect(fontFindings(good, ["Inter-Bold", "Inter-Regular"])).toEqual([]);
  });

  // Typst has no fallback font to reach for: the render ignores system and
  // built-in fonts, and the template turns fallback off. A glyph the
  // committed fonts lack is drawn as an empty box, which the page snapshots
  // show. No other font is ever embedded for it.
  it("finds no other font in a render with a glyph the committed fonts lack", async () => {
    const work = fs.mkdtempSync(path.join(os.tmpdir(), "resume-glyph-"));
    try {
      const file = path.join(work, "glyph.pdf");
      const document = {
        ...genericResume(),
        summary: "A glyph Inter lacks: 漢",
      };
      renderPdf(document, file, { timestamp });
      const facts = await inspectPdf(fs.readFileSync(file));
      expect(facts.fonts).toEqual(["Inter-Bold", "Inter-Regular"]);
    } finally {
      fs.rmSync(work, { recursive: true });
    }
  });

  it("fails a PDF that embeds any other font", () => {
    const fallback = { ...good, fonts: ["Inter-Regular", "LibertinusSerif"] };
    expect(messages(fontFindings(fallback, ["Inter-Regular"]))).toEqual([
      'the PDF embeds "LibertinusSerif", which is not a committed font [fonts]',
    ]);
  });
});

describe("the metadata gate", () => {
  const check = (info: Record<string, string>) =>
    messages(
      metadataFindings({ ...good, info }, document, timestamp, "0.15.1"),
    );

  it("writes the timestamp as a PDF date in UTC", () => {
    expect(pdfDate(timestamp)).toBe("D:20231114221320Z");
  });

  it("passes exactly the expected set", () => {
    expect(check(good.info)).toEqual([]);
  });

  it("fails a field outside the set", () => {
    expect(check({ ...good.info, Keywords: "hire me" })).toEqual([
      'the PDF has the metadata field "Keywords", which is not in the expected set [metadata]',
    ]);
  });

  it("fails a timestamp that is not the commit's", () => {
    expect(check({ ...good.info, CreationDate: "D:20240101000000Z" })).toEqual([
      'the metadata field "CreationDate" must be "D:20231114221320Z", and is "D:20240101000000Z" [metadata]',
    ]);
  });

  it("fails a missing field", () => {
    const rest = Object.entries(good.info).filter(([key]) => key !== "Author");
    expect(check(Object.fromEntries(rest))).toEqual([
      'the metadata field "Author" must be "Fixture Person", and is missing [metadata]',
    ]);
  });
});

describe("the tag and page gates", () => {
  it("passes a tagged PDF within the cap", () => {
    expect(shapeFindings(good)).toEqual([]);
  });

  it("fails an untagged PDF", () => {
    expect(messages(shapeFindings({ ...good, tagged: false }))).toEqual([
      "the PDF is not tagged [tags]",
    ]);
  });

  it("fails a third page", () => {
    expect(messages(shapeFindings({ ...good, pages: 3 }))).toEqual([
      "the resume is 3 pages long. The cap is 2 [pages]",
    ]);
  });
});

describe("the snapshot gate", () => {
  const committed = new Map([
    ["resume-1.png", "aaa"],
    ["resume-2.png", "bbb"],
  ]);

  it("passes snapshots that match a fresh render", () => {
    expect(snapshotFindings(committed, new Map(committed))).toEqual([]);
  });

  it("fails a page that changed", () => {
    const fresh = new Map([...committed, ["resume-2.png", "ccc"]]);
    expect(messages(snapshotFindings(committed, fresh))).toEqual([
      "resume-2.png is stale. Run: pnpm resume:snapshots [snapshots]",
    ]);
  });

  it("fails a new page that is not committed", () => {
    const fresh = new Map([...committed, ["resume-3.png", "ddd"]]);
    expect(messages(snapshotFindings(committed, fresh))).toEqual([
      "resume-3.png is not committed. Run: pnpm resume:snapshots [snapshots]",
    ]);
  });

  it("fails a committed page the resume no longer has", () => {
    const fresh = new Map([["resume-1.png", "aaa"]]);
    expect(messages(snapshotFindings(committed, fresh))).toEqual([
      "resume-2.png is a page the resume no longer has. Run: pnpm resume:snapshots [snapshots]",
    ]);
  });
});
