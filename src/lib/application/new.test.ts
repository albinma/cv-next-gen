// The scaffold as a command, against a fake private folder. The company
// and the role are made up, and nothing here reads private/ of the repo.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { run } from "./new.ts";
import { readRecord, slug } from "./record.ts";

const work = fs.mkdtempSync(path.join(os.tmpdir(), "app-new-"));
afterAll(() => fs.rmSync(work, { recursive: true }));

const privateFolder = path.join(work, "private");
const lines: string[] = [];
const options = {
  privateFolder,
  today: "2025-06-10",
  print: (line: string) => lines.push(line),
};
const folder = path.join(
  privateFolder,
  "applications",
  "2025-06-10-made-up-inc-staff-engineer",
);
const args = ["Made Up, Inc.", "Staff Engineer", "https://jobs.example/42"];

beforeEach(() => {
  fs.rmSync(privateFolder, { recursive: true, force: true });
  lines.length = 0;
});

describe("pnpm app new", () => {
  it("creates the folder, named after the day, the company and the role", () => {
    expect(run(args, options)).toBe(0);
    expect(fs.readdirSync(folder).sort()).toEqual([
      "application.yaml",
      "posting.md",
    ]);
    expect(lines[0]).toBe(`Created ${folder}`);
  });

  it("writes a valid record with the status drafting", () => {
    run(args, options);
    expect(readRecord(folder)).toEqual({
      record: {
        company: "Made Up, Inc.",
        role: "Staff Engineer",
        posting: "https://jobs.example/42",
        status: "drafting",
      },
      problems: [],
    });
  });

  it("writes an empty posting that holds the link in its front matter", () => {
    run(args, options);
    const text = fs.readFileSync(path.join(folder, "posting.md"), "utf8");
    const [, frontMatter, body] = text.split(/^---$/m);
    expect(parse(frontMatter ?? "")).toEqual({
      link: "https://jobs.example/42",
    });
    expect(body?.trim()).toBe("");
  });

  it("never writes over an Application that exists", () => {
    run(args, options);
    const record = path.join(folder, "application.yaml");
    fs.appendFileSync(record, "notes: kept\n");
    lines.length = 0;
    expect(run(args, options)).toBe(1);
    expect(lines).toEqual([`${folder} already exists, so nothing was written`]);
    expect(fs.readFileSync(record, "utf8")).toContain("notes: kept");
  });

  it("refuses a call that is wrong, and writes nothing", () => {
    for (const wrong of [
      [],
      ["Made Up Inc", "Staff Engineer"],
      [...args, "extra"],
      ["Made Up Inc", "Staff Engineer", "not a link"],
      ["Made Up Inc", "Staff Engineer", "ftp://jobs.example/42"],
      ["", "Staff Engineer", "https://jobs.example/42"],
      ["!!!", "Staff Engineer", "https://jobs.example/42"],
      ["--force", "Staff Engineer", "https://jobs.example/42"],
    ]) {
      expect(run(wrong, options)).toBe(2);
      expect(fs.existsSync(privateFolder)).toBe(false);
    }
  });
});

describe("slug", () => {
  it("keeps letters and digits, and joins the rest with one hyphen", () => {
    expect(slug("Made Up, Inc.")).toBe("made-up-inc");
    expect(slug("  Café & Søn 24/7 ")).toBe("cafe-s-n-24-7");
    expect(slug("C++ / .NET")).toBe("c-net");
    expect(slug("???")).toBe("");
  });
});
