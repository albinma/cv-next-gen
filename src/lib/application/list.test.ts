// The list as a command, against a fake private folder: the table, the
// record validation and the hash mismatch report.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { run as approve } from "./approve.ts";
import { fakePrivate, fakeRender, fakeRepo } from "./fake.ts";
import { run } from "./list.ts";
import { daysBetween, isDate } from "./record.ts";

const work = fs.mkdtempSync(path.join(os.tmpdir(), "app-list-"));
afterAll(() => fs.rmSync(work, { recursive: true, force: true }));

const fake = fakePrivate(work);
const lines: string[] = [];
const options = {
  privateFolder: fake.privateFolder,
  today: "2025-06-20",
  print: (line: string) => lines.push(line),
};
const list = (...args: string[]) => run(args, options);

/** An approved Application, through the real command. */
async function approved(name: string): Promise<string> {
  const folder = fake.application(name);
  const code = await approve([folder], {
    ...fakeRender,
    privateFolder: fake.privateFolder,
    today: "2025-06-12",
    now: () => "2025-06-12T09:30:00Z",
    typst: () => "0.0.0-fake",
    repo: fakeRepo(),
    confirm: () => Promise.resolve("Made Up Inc"),
    print: () => undefined,
  });
  expect(code).toBe(0);
  return path.join(folder, "sent");
}

beforeEach(() => {
  fake.reset();
  lines.length = 0;
});

describe("pnpm app list", () => {
  it("prints every Application and its status, newest first", () => {
    fake.application("2025-05-01-old-co-engineer", {
      company: "Old Co",
      role: "Engineer",
      status: "rejected",
      applied: "2025-05-02",
    });
    fake.application("2025-06-10-made-up-inc-staff-engineer");
    fake.application("2025-06-01-third-llc-lead", {
      company: "Third LLC",
      role: "Lead",
      status: "interviewing",
      applied: "2025-06-03",
    });
    expect(list()).toBe(0);
    expect(lines).toEqual([
      "Company      Role            Status        Applied     Days since",
      "Made Up Inc  Staff Engineer  drafting",
      "Third LLC    Lead            interviewing  2025-06-03  17",
      "Old Co       Engineer        rejected      2025-05-02  49",
    ]);
  });

  it("says so when there is no Application", () => {
    expect(list()).toBe(0);
    expect(lines).toEqual([`No Applications under ${fake.applications}`]);
    fs.rmSync(fake.privateFolder, { recursive: true });
    expect(list()).toBe(0);
  });

  it("passes an approved Application whose sent/ matches its manifest", async () => {
    await approved("2025-06-10-made-up-inc-staff-engineer");
    expect(list()).toBe(0);
    expect(lines).toEqual([
      "Company      Role            Status   Applied     Days since",
      "Made Up Inc  Staff Engineer  applied  2025-06-12  8",
    ]);
  });

  it("flags a record the schema rejects, and still lists the rest", () => {
    fake.application("2025-06-10-made-up-inc-staff-engineer");
    const bad = fake.application("2025-06-11-bad-co-engineer", {
      status: "ghosted" as never,
    });
    fs.appendFileSync(path.join(bad, "application.yaml"), "salary: 1\n");
    fs.mkdirSync(path.join(fake.applications, "2025-06-12-empty"));
    expect(list()).toBe(1);
    expect(lines).toEqual([
      "Company                     Role            Status     Applied  Days since",
      "2025-06-12-empty                            not valid",
      "2025-06-11-bad-co-engineer                  not valid",
      "Made Up Inc                 Staff Engineer  drafting",
      "",
      "Flagged, and left as found:",
      "  2025-06-12-empty: application.yaml: the file is missing",
      '  2025-06-11-bad-co-engineer: application.yaml: the file has an unknown field "salary"',
      "  2025-06-11-bad-co-engineer: application.yaml: status must be one of: drafting, applied, interviewing, rejected, offer, withdrawn",
    ]);
  });

  it("flags a date applied that the calendar does not have", () => {
    fake.application("2025-06-10-made-up-inc-staff-engineer", {
      status: "applied",
      applied: "2025-02-30",
    });
    expect(list()).toBe(1);
    expect(lines.at(-1)).toBe(
      "  2025-06-10-made-up-inc-staff-engineer: application.yaml: applied is not a date",
    );
  });

  it("flags a Sent Document that no longer matches its hash", async () => {
    const sent = await approved("2025-06-10-made-up-inc-staff-engineer");
    const file = path.join(sent, "Check Fixture - Resume.pdf");
    fs.chmodSync(file, 0o644);
    fs.appendFileSync(file, "changed after approval");
    expect(list()).toBe(1);
    expect(lines.slice(2)).toEqual([
      "",
      "Flagged, and left as found:",
      "  2025-06-10-made-up-inc-staff-engineer: sent/Check Fixture - Resume.pdf does not match its hash in the manifest",
    ]);
  });

  it("flags a missing file, a file the manifest does not list, and a missing manifest", async () => {
    const sent = await approved("2025-06-10-made-up-inc-staff-engineer");
    fs.rmSync(path.join(sent, "posting.md"), { force: true });
    fs.writeFileSync(path.join(sent, "extra.txt"), "added after approval");
    expect(list()).toBe(1);
    expect(lines.slice(4)).toEqual([
      "  2025-06-10-made-up-inc-staff-engineer: sent/posting.md is missing",
      "  2025-06-10-made-up-inc-staff-engineer: sent/extra.txt is not in the manifest",
    ]);

    lines.length = 0;
    fs.rmSync(path.join(sent, "manifest.yaml"), { force: true });
    expect(list()).toBe(1);
    expect(lines[4]).toBe(
      "  2025-06-10-made-up-inc-staff-engineer: sent/manifest.yaml is missing",
    );
  });

  it("flags a manifest that is not one", async () => {
    const sent = await approved("2025-06-10-made-up-inc-staff-engineer");
    const manifest = path.join(sent, "manifest.yaml");
    fs.chmodSync(manifest, 0o644);
    fs.writeFileSync(manifest, "commit: nope\n");
    expect(list()).toBe(1);
    expect(lines.slice(4).join("\n")).toContain(
      '  2025-06-10-made-up-inc-staff-engineer: sent/manifest.yaml: the file is missing the field "files"',
    );
  });

  it("reports and never repairs", async () => {
    const sent = await approved("2025-06-10-made-up-inc-staff-engineer");
    fs.rmSync(path.join(sent, "posting.md"), { force: true });
    const before = fs.readdirSync(sent).sort();
    const manifest = fs.readFileSync(path.join(sent, "manifest.yaml"), "utf8");
    list();
    expect(fs.readdirSync(sent).sort()).toEqual(before);
    expect(fs.readFileSync(path.join(sent, "manifest.yaml"), "utf8")).toBe(
      manifest,
    );
  });

  it("takes no argument", () => {
    expect(list("--fix")).toBe(2);
    expect(lines).toEqual(["Usage: pnpm app list. It takes no argument"]);
  });
});

describe("dates", () => {
  it("counts whole days, across a month and a leap day", () => {
    expect(daysBetween("2025-06-12", "2025-06-12")).toBe(0);
    expect(daysBetween("2025-05-31", "2025-06-01")).toBe(1);
    expect(daysBetween("2024-02-28", "2024-03-01")).toBe(2);
  });

  it("knows a date the calendar has", () => {
    expect(isDate("2024-02-29")).toBe(true);
    expect(isDate("2025-02-29")).toBe(false);
    expect(isDate("2025-6-1")).toBe(false);
  });
});
