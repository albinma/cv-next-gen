// Approval as a command, against a fake private folder and a fake repo:
// every refusal, the frozen folder, the manifest and the record.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { inspectPdf } from "../../../checks/resume/pdf.ts";
import { fixtureFile } from "../../../checks/tailoring/fixtures.ts";
import { run, sentDocumentNames } from "./approve.ts";
import {
  fakeCommit,
  fakePrivate,
  fakeRender,
  fakeRepo,
  type FakeRepo,
} from "./fake.ts";
import { hashFile, sentProblems } from "./manifest.ts";
import { readRecord } from "./record.ts";

const work = fs.mkdtempSync(path.join(os.tmpdir(), "app-approve-"));
afterAll(() => fs.rmSync(work, { recursive: true, force: true }));

const fake = fakePrivate(work);
const lines: string[] = [];
const asked: string[] = [];
let repo: FakeRepo;
let typed: string | undefined;
let folder: string;

const options = () => ({
  ...fakeRender,
  privateFolder: fake.privateFolder,
  today: "2025-06-12",
  now: () => "2025-06-12T09:30:00Z",
  typst: () => "0.0.0-fake",
  repo,
  confirm: (question: string) => {
    asked.push(question);
    return Promise.resolve(typed);
  },
  print: (line: string) => lines.push(line),
});

const approve = (...args: string[]) => run(args, options());
const sent = () => path.join(folder, "sent");
const record = () => readRecord(folder).record;

/** The folder is as it was: nothing frozen, nothing half built. */
function expectUntouched() {
  expect(fs.existsSync(sent())).toBe(false);
  expect(fs.existsSync(path.join(folder, "sent.partial"))).toBe(false);
  expect(record()?.status).toBe("drafting");
  expect(record()?.applied).toBeUndefined();
}

beforeEach(() => {
  fake.reset();
  folder = fake.application("2025-06-10-made-up-inc-staff-engineer");
  repo = fakeRepo();
  typed = "Made Up Inc";
  lines.length = 0;
  asked.length = 0;
});

describe("pnpm app approve", () => {
  it("freezes the Sent Documents with the Tailoring and the Job Posting", async () => {
    expect(await approve(folder)).toBe(0);
    expect(fs.readdirSync(sent()).sort()).toEqual([
      "Check Fixture - Cover Letter.pdf",
      "Check Fixture - Resume.pdf",
      "cover-letter.json",
      "manifest.yaml",
      "posting.md",
      "resume.json",
      "tailoring.md",
    ]);
    for (const name of ["tailoring.md", "posting.md"]) {
      expect(fs.readFileSync(path.join(sent(), name), "utf8")).toBe(
        fs.readFileSync(path.join(folder, name), "utf8"),
      );
    }
    const resume = await inspectPdf(
      fs.readFileSync(path.join(sent(), "Check Fixture - Resume.pdf")),
    );
    expect(resume.pages).toBeLessThanOrEqual(2);
    const resolved = JSON.parse(
      fs.readFileSync(path.join(sent(), "resume.json"), "utf8"),
    ) as { kind: string; name: string };
    expect(resolved).toMatchObject({ kind: "tailored", name: "Check Fixture" });
  });

  it("records the manifest: the commit, Typst, the time and every hash", async () => {
    await approve(folder);
    const manifest = parse(
      fs.readFileSync(path.join(sent(), "manifest.yaml"), "utf8"),
    ) as { files: Record<string, string> };
    expect(manifest).toMatchObject({
      commit: fakeCommit,
      typst: "0.0.0-fake",
      approved: "2025-06-12T09:30:00Z",
    });
    expect(Object.keys(manifest.files).sort()).toEqual(
      fs
        .readdirSync(sent())
        .filter((name) => name !== "manifest.yaml")
        .sort(),
    );
    for (const [name, hash] of Object.entries(manifest.files)) {
      expect(hash).toBe(hashFile(path.join(sent(), name)));
    }
    expect(sentProblems(sent())).toEqual([]);
  });

  it("marks every file of sent/ read-only", async () => {
    await approve(folder);
    for (const name of fs.readdirSync(sent())) {
      expect(fs.statSync(path.join(sent(), name)).mode & 0o222).toBe(0);
    }
  });

  it("sets the status to applied with today's date, and keeps the rest", async () => {
    const file = path.join(folder, "application.yaml");
    fs.appendFileSync(file, "# a comment of the owner\nnotes: kept\n");
    await approve(folder);
    expect(record()).toEqual({
      company: "Made Up Inc",
      role: "Staff Engineer",
      posting: "https://jobs.example/42",
      status: "applied",
      applied: "2025-06-12",
      notes: "kept",
    });
    expect(fs.readFileSync(file, "utf8")).toContain("# a comment of the owner");
  });

  it("takes another date applied from --date", async () => {
    expect(await approve(folder, "--date", "2025-06-01")).toBe(0);
    expect(record()?.applied).toBe("2025-06-01");
    fs.rmSync(sent(), { recursive: true, force: true });
    fake.application("2025-06-10-made-up-inc-staff-engineer");
    expect(await approve("--date=2025-05-31", folder)).toBe(0);
    expect(record()?.applied).toBe("2025-05-31");
  });

  it("writes no Cover Letter for a Tailoring with no text", async () => {
    folder = fake.application(
      "2025-06-11-other-co-engineer",
      {},
      "clean/plain",
    );
    expect(await approve(folder)).toBe(0);
    expect(fs.readdirSync(sent()).sort()).toEqual([
      "Check Fixture - Resume.pdf",
      "manifest.yaml",
      "posting.md",
      "resume.json",
      "tailoring.md",
    ]);
  });

  it("renders from scratch, and never copies from out/", async () => {
    const out = path.join(folder, "out");
    fs.mkdirSync(out);
    fs.writeFileSync(path.join(out, "resume.pdf"), "not what was approved");
    await approve(folder);
    const frozen = fs.readFileSync(
      path.join(sent(), "Check Fixture - Resume.pdf"),
    );
    expect(frozen.subarray(0, 5).toString()).toBe("%PDF-");
    expect(fs.readFileSync(path.join(out, "resume.pdf"), "utf8")).toBe(
      "not what was approved",
    );
  });

  it("asks the owner to type the company name", async () => {
    await approve(folder);
    expect(asked).toEqual(["Type the company name to approve: "]);
  });
});

describe("what approval refuses", () => {
  it("refuses an Application that is not drafting", async () => {
    for (const status of [
      "applied",
      "interviewing",
      "rejected",
      "offer",
      "withdrawn",
    ] as const) {
      lines.length = 0;
      fake.application("2025-06-10-made-up-inc-staff-engineer", { status });
      expect(await approve(folder)).toBe(1);
      expect(lines).toEqual([
        "Approval refused, and nothing was written:",
        `  the status is ${status}, and only a drafting Application is approved`,
      ]);
      expect(fs.existsSync(sent())).toBe(false);
    }
    expect(asked).toEqual([]);
  });

  it("refuses an Application that was approved already", async () => {
    expect(await approve(folder)).toBe(0);
    const manifest = fs.readFileSync(path.join(sent(), "manifest.yaml"));
    lines.length = 0;
    expect(await approve(folder)).toBe(1);
    expect(lines).toEqual([
      "Approval refused, and nothing was written:",
      "  the status is applied, and only a drafting Application is approved",
      "  sent/ already exists: an Application has at most one set of Sent Documents",
    ]);
    expect(
      fs.readFileSync(path.join(sent(), "manifest.yaml")).equals(manifest),
    ).toBe(true);
  });

  it("refuses when sent/ exists, whatever the status says", async () => {
    fs.mkdirSync(sent());
    expect(await approve(folder)).toBe(1);
    expect(lines[1]).toContain("sent/ already exists");
    expect(fs.readdirSync(sent())).toEqual([]);
    expect(record()?.status).toBe("drafting");
  });

  it("refuses when the repo has changes that are not committed", async () => {
    repo.state.changed = ["data/career/profile.yaml", "notes.txt"];
    expect(await approve(folder)).toBe(1);
    expect(lines).toEqual([
      "Approval refused, and nothing was written:",
      "  the repo has changes that are not committed (2 paths, the first is data/career/profile.yaml)",
    ]);
    expectUntouched();
  });

  it("refuses when HEAD is not an ancestor of origin/main", async () => {
    repo.state.merged = false;
    expect(await approve(folder)).toBe(1);
    expect(lines).toEqual([
      "Approval refused, and nothing was written:",
      "  HEAD is not an ancestor of origin/main: Sent Documents only claim what is in merged Career Data",
    ]);
    expectUntouched();
  });

  it("refuses an Application with no Tailoring or no Job Posting", async () => {
    fs.rmSync(path.join(folder, "tailoring.md"));
    fs.rmSync(path.join(folder, "posting.md"));
    expect(await approve(folder)).toBe(1);
    expect(lines).toEqual([
      "Approval refused, and nothing was written:",
      "  posting.md is missing",
      "  tailoring.md is missing",
    ]);
    expectUntouched();
  });

  it("refuses a record the schema rejects", async () => {
    fs.appendFileSync(path.join(folder, "application.yaml"), "salary: 1\n");
    expect(await approve(folder)).toBe(1);
    expect(lines).toEqual([
      "The record is not valid, so nothing was approved:",
      '  application.yaml: the file has an unknown field "salary"',
    ]);
    expect(fs.existsSync(sent())).toBe(false);
  });

  it("refuses a Tailoring that fails the check, before asking anything", async () => {
    fs.copyFileSync(
      fixtureFile("metrics/dropped"),
      path.join(folder, "tailoring.md"),
    );
    expect(await approve(folder)).toBe(1);
    expect(lines[0]).toBe(
      "The Tailoring fails the check, so nothing was rendered:",
    );
    expect(asked).toEqual([]);
    expectUntouched();
  });

  it("refuses when the company name typed is not the one of the record", async () => {
    for (const wrong of ["", "made up inc", "Made Up", "yes"]) {
      typed = wrong;
      lines.length = 0;
      expect(await approve(folder)).toBe(1);
      expect(lines.at(-1)).toBe(
        "Approval refused: that is not the company name of the record",
      );
      expectUntouched();
    }
  });

  it("refuses when there is no terminal to confirm at", async () => {
    typed = undefined;
    expect(await approve(folder)).toBe(1);
    expect(lines.at(-1)).toBe(
      "Approval refused: it is confirmed by the owner, typing at a terminal",
    );
    expectUntouched();
  });

  it("refuses when the repo or the record changes while the owner is asked", async () => {
    const changes: [() => void, string][] = [
      [
        () => (repo.state.changed = ["data/career/profile.yaml"]),
        "  the repo has changes that are not committed (1 path, the first is data/career/profile.yaml)",
      ],
      [
        () => (repo.state.merged = false),
        "  HEAD is not an ancestor of origin/main: Sent Documents only claim what is in merged Career Data",
      ],
      [
        () => (repo.state.commit = "f".repeat(40)),
        "  HEAD moved to another commit",
      ],
      [
        () => fake.application(path.basename(folder), { status: "withdrawn" }),
        "  the status is withdrawn, and only a drafting Application is approved",
      ],
    ];
    for (const [change, line] of changes) {
      fake.reset();
      folder = fake.application("2025-06-10-made-up-inc-staff-engineer");
      repo = fakeRepo();
      lines.length = 0;
      const code = await run([folder], {
        ...options(),
        confirm: () => {
          change();
          return Promise.resolve("Made Up Inc");
        },
      });
      expect(code).toBe(1);
      expect(lines.slice(-2)).toEqual([
        "Approval refused, and nothing was written: the repo or the Application changed while it ran:",
        line,
      ]);
      expect(fs.existsSync(sent())).toBe(false);
      expect(fs.existsSync(path.join(folder, "sent.partial"))).toBe(false);
      expect(record()?.applied).toBeUndefined();
    }
  });

  it("leaves nothing behind when the render fails", async () => {
    const paragraph = "A made-up paragraph of a made-up letter.\n\n";
    fs.appendFileSync(
      path.join(folder, "tailoring.md"),
      "\n" + paragraph.repeat(80),
    );
    expect(await approve(folder)).toBe(1);
    expect(lines.at(-1)).toMatch(
      /^The render failed, so nothing was approved: The Cover Letter is \d+ pages long\. The cap is 1\.$/,
    );
    expectUntouched();
  });

  it("requires the contact file", async () => {
    fs.rmSync(path.join(fake.privateFolder, "contact.yaml"));
    expect(await approve(folder)).toBe(2);
    expect(lines[0]).toContain("The contact file is missing");
    expectUntouched();
  });

  it("refuses a folder that is not under the private folder", async () => {
    const outside = path.join(work, "outside");
    fs.cpSync(folder, outside, { recursive: true });
    expect(await approve(outside)).toBe(2);
    expect(lines).toEqual([
      "An Application is a folder under private/applications/",
    ]);
    expect(fs.existsSync(path.join(outside, "sent"))).toBe(false);
  });

  it("has no flag but --date, and no way to skip the confirmation", async () => {
    for (const args of [
      [],
      [folder, "--yes"],
      ["--force", folder],
      [folder, "-y"],
      [folder, "--date"],
      [folder, "--date", "2025-02-30"],
      [folder, "--date=yesterday"],
      [folder, folder],
    ]) {
      lines.length = 0;
      expect(await approve(...args)).toBe(2);
      expect(lines.join("\n")).toContain("Usage: pnpm app approve");
    }
    expect(asked).toEqual([]);
    expectUntouched();
  });
});

describe("the names of the Sent Documents", () => {
  it("carry the owner's name and no company", () => {
    expect(sentDocumentNames("Check Fixture")).toEqual({
      resume: "Check Fixture - Resume.pdf",
      letter: "Check Fixture - Cover Letter.pdf",
    });
  });

  it("drop what a file name cannot hold on Windows", () => {
    expect(sentDocumentNames('A "B" C/D').resume).toBe("A B CD - Resume.pdf");
  });
});
