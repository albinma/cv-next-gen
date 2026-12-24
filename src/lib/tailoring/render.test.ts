// The Tailored render as a command, against a fake private folder: fake
// Career Data, fake Tailorings and fake contact details. Nothing here
// reads private/ of the repo.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { inspectPdf } from "../../../checks/resume/pdf.ts";
import {
  fixtureCareer,
  fixtureFile,
  fixtureMonth,
} from "../../../checks/tailoring/fixtures.ts";
import { commands } from "../app/app.ts";
import { outFiles, run } from "./render.ts";

const work = fs.mkdtempSync(path.join(os.tmpdir(), "app-render-"));
afterAll(() => fs.rmSync(work, { recursive: true }));

const privateFolder = path.join(work, "private");
const application = path.join(privateFolder, "applications", "made-up-inc");
const tailoring = path.join(application, "tailoring.md");
const out = path.join(application, "out");
const contactFile = path.join(privateFolder, "contact.yaml");

const lines: string[] = [];
const options = {
  career: fixtureCareer,
  month: fixtureMonth,
  privateFolder,
  site: "https://site.example",
  timestamp: () => 1_700_000_000,
  print: (line: string) => lines.push(line),
};

/** A fresh fake private folder, holding one Application with this Tailoring. */
function application_(fixture: string, change: (text: string) => string) {
  fs.rmSync(privateFolder, { recursive: true, force: true });
  fs.mkdirSync(application, { recursive: true });
  fs.writeFileSync(
    contactFile,
    'email: private@example.com\nphone: "+1 202 555 0143"\n',
  );
  fs.writeFileSync(
    tailoring,
    change(fs.readFileSync(fixtureFile(fixture), "utf8")),
  );
  lines.length = 0;
}

const given = (fixture: string, change = (text: string) => text) =>
  application_(fixture, change);

const written = () => (fs.existsSync(out) ? fs.readdirSync(out).sort() : []);

beforeEach(() => given("clean/full"));

describe("pnpm app render", () => {
  it("writes the Tailored Resume, the Cover Letter and the review report", async () => {
    expect(run([application], options)).toBe(0);
    expect(written()).toEqual(["cover-letter.pdf", "resume.pdf", "review.md"]);
    expect(lines).toEqual([
      "The Tailoring passes the check",
      `Wrote ${path.join(out, "resume.pdf")}`,
      `Wrote ${path.join(out, "cover-letter.pdf")}`,
      `Wrote ${path.join(out, "review.md")}`,
    ]);
    const resume = await inspectPdf(
      fs.readFileSync(path.join(out, outFiles.resume)),
    );
    expect(resume.pages).toBeLessThanOrEqual(2);
    expect(resume.info.CreationDate).toBe("D:20231114221320Z");
    const letter = await inspectPdf(
      fs.readFileSync(path.join(out, outFiles.letter)),
    );
    expect(letter.pages).toBe(1);
  });

  it("writes a report with the Rewordings, the omissions and the check result", () => {
    run([application], options);
    const report = fs.readFileSync(path.join(out, outFiles.report), "utf8");
    expect(report).toContain("The Tailoring passes the check");
    expect(report).toContain(
      "  - Canonical: Cut build time by 30% for 4 teams.",
    );
    expect(report).toContain("- Contractor, Old Co, 2015-01 to 2016-12");
    expect(report).toContain("## Gaps over 6 months");
    expect(report).not.toContain("private@example.com");
    expect(report).not.toContain("555");
  });

  it("takes the tailoring.md itself as well as its folder", () => {
    expect(run([tailoring], options)).toBe(0);
    expect(written()).toContain("resume.pdf");
  });

  it("writes no Cover Letter for a Tailoring with no text", () => {
    given("clean/plain");
    expect(run([application], options)).toBe(0);
    expect(written()).toEqual(["resume.pdf", "review.md"]);
    expect(lines.at(-1)).toBe(
      "No Cover Letter: the Tailoring has no Cover Letter text",
    );
  });

  it("gives the same bytes for the same Tailoring and commit", () => {
    run([application], options);
    const first = fs.readFileSync(path.join(out, outFiles.resume));
    run([application], options);
    expect(fs.readFileSync(path.join(out, outFiles.resume)).equals(first)).toBe(
      true,
    );
  });
});

describe("the check, run first", () => {
  it("writes nothing for a Tailoring that fails the check", () => {
    given("metrics/dropped");
    expect(run([application], options)).toBe(1);
    expect(written()).toEqual([]);
    expect(lines).toEqual([
      "The Tailoring fails the check, so nothing was rendered:",
      `  ${tailoring}: the Rewording of "new-lead-builds" is missing the metric "30%", verbatim [metrics]`,
      `  ${tailoring}: the Rewording of "old-contractor-reports" is missing the metric "two weekly reports", verbatim [metrics]`,
    ]);
  });

  it("runs before the contact file is read", () => {
    given("metrics/dropped");
    fs.rmSync(contactFile);
    expect(run([application], options)).toBe(1);
    expect(lines[0]).toContain("fails the check");
  });

  it("removes what an earlier render wrote when the Tailoring stops passing", () => {
    expect(run([application], options)).toBe(0);
    expect(written().length).toBe(3);
    fs.writeFileSync(
      tailoring,
      fs.readFileSync(fixtureFile("quantities/added"), "utf8"),
    );
    expect(run([application], options)).toBe(1);
    expect(written()).toEqual([]);
  });

  it("writes nothing for a file the reader refuses", () => {
    given("schema/furniture");
    expect(run([application], options)).toBe(1);
    expect(written()).toEqual([]);
    expect(lines.join("\n")).toContain('unknown field "date" [schema]');
  });

  it("has no flag to skip it, and no flag at all", () => {
    given("metrics/dropped");
    for (const args of [
      ["--no-check", application],
      [application, "--force"],
      ["--skip-check"],
      ["-f"],
      [],
    ]) {
      lines.length = 0;
      expect(run(args, options)).toBe(2);
      expect(lines).toEqual([
        "Usage: pnpm app render <the Application folder, or its tailoring.md>. It takes no flag: the check always runs first",
      ]);
      expect(written()).toEqual([]);
    }
  });

  it("is the command pnpm app render runs", () => {
    expect(Object.keys(commands)).toEqual([
      "check",
      "render",
      "new",
      "list",
      "approve",
    ]);
  });
});

describe("what stops a render", () => {
  it("refuses a Tailoring that is not under the private folder", () => {
    const outside = path.join(work, "outside");
    fs.mkdirSync(outside, { recursive: true });
    fs.copyFileSync(tailoring, path.join(outside, "tailoring.md"));
    expect(run([outside], options)).toBe(2);
    expect(lines).toEqual([
      "A Tailored Resume carries Private Contact Details, so it is only rendered for a Tailoring under private/",
    ]);
    expect(fs.existsSync(path.join(outside, "out"))).toBe(false);
  });

  it("requires the contact file, and never quotes it", () => {
    fs.rmSync(contactFile);
    expect(run([application], options)).toBe(2);
    expect(lines[0]).toContain("The contact file is missing");
    expect(written()).toEqual([]);

    fs.writeFileSync(contactFile, "email: private@example.com\n");
    lines.length = 0;
    expect(run([application], options)).toBe(2);
    expect(lines).toEqual(['The contact file has no "phone"']);
    expect(written()).toEqual([]);
  });

  it("fails Cover Letter text that has no furniture", () => {
    given("clean/plain", (text) => `${text}\nA letter with no furniture.\n`);
    expect(run([application], options)).toBe(1);
    expect(lines[0]).toContain("Cover Letter text but no furniture");
    expect(written()).toEqual([]);
  });

  it("writes neither document when the Cover Letter is over one page", () => {
    const paragraph = "A made-up paragraph of a made-up letter.\n\n";
    given("clean/full", (text) => text + "\n" + paragraph.repeat(80));
    expect(run([application], options)).toBe(1);
    expect(lines).toEqual([
      expect.stringMatching(
        /^The render failed, so nothing was written: The Cover Letter is \d+ pages long\. The cap is 1\.$/,
      ),
    ]);
    expect(written()).toEqual([]);
  });

  it("says so when the resume is over two pages", () => {
    // 200 Skills lines would need new Skills. A long summary needs nothing.
    given("clean/plain", (text) =>
      text.replace(
        "skills: [sql, rust]",
        `skills: [sql, rust]\nsummary: ${"A made-up engineer who builds tools. ".repeat(400).trim()}`,
      ),
    );
    expect(run([application], options)).toBe(1);
    expect(lines).toEqual([
      expect.stringMatching(
        /^The render failed, so nothing was written: The document is \d+ pages long\. The cap is 2\.$/,
      ),
    ]);
    expect(written()).toEqual([]);
  });
});
