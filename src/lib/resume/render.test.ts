import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { ResolvedResume } from "../career-data/load.ts";
import {
  assertMayWrite,
  assertPinnedTypst,
  pinnedTypst,
  privateFolder,
  renderPages,
  renderPdf,
  root,
} from "./render.ts";

const work = fs.mkdtempSync(path.join(os.tmpdir(), "resume-render-"));
afterAll(() => fs.rmSync(work, { recursive: true }));

const options = { timestamp: 1_700_000_000 };

const position = {
  title: "Engineer",
  start: "2020-01",
  location: { country: "Nowhereland" },
  employmentType: "permanent" as const,
  achievements: ["Did one thing."],
};

const employer = {
  name: "Fixture Co",
  description: "A made-up Employer",
  url: "https://fixture-co.example",
};

const generic: ResolvedResume = {
  kind: "generic",
  name: "Render Fixture",
  headline: "A document made for the renderer's tests",
  summary: "Nothing here is real.",
  location: { city: "Testville", country: "Nowhereland" },
  publicContact: {
    email: "alias@example.com",
    site: "https://site.example",
    github: "https://github.com/example",
    linkedin: "https://www.linkedin.com/in/example",
  },
  employers: [{ ...employer, positions: [position] }],
  skills: [{ category: "language", names: ["Rust"] }],
  education: [],
};

// Fake details: an example.com address and a 555-01xx number.
const tailored: ResolvedResume = {
  ...generic,
  kind: "tailored",
  publicContact: {
    site: generic.publicContact.site,
    github: generic.publicContact.github,
    linkedin: generic.publicContact.linkedin,
  },
  contact: { email: "private@example.com", phone: "+1 202 555 0143" },
};

describe("assertPinnedTypst", () => {
  it("accepts the pinned version", () => {
    expect(() =>
      assertPinnedTypst("typst 0.15.1 (9dfd3a08)\n", "0.15.1"),
    ).not.toThrow();
  });

  it("refuses any other version", () => {
    expect(() => assertPinnedTypst("typst 0.15.2 (abc)", "0.15.1")).toThrow(
      "Typst 0.15.1 is pinned in mise.toml, but this is 0.15.2",
    );
  });

  it("reads the pin from mise.toml", () => {
    expect(pinnedTypst()).toMatch(/^\d+\.\d+\.\d+$/);
  });
});

describe("assertMayWrite", () => {
  it("lets the Generic Resume be written anywhere", () => {
    expect(() =>
      assertMayWrite(generic, path.join(root, "dist", "resume.pdf")),
    ).not.toThrow();
  });

  it("lets a document with contact details be written under private/", () => {
    expect(() =>
      assertMayWrite(tailored, path.join(privateFolder, "app", "resume.pdf")),
    ).not.toThrow();
  });

  it.each([
    ["the build output", path.join(root, "dist", "resume.pdf")],
    ["a temporary folder", path.join(os.tmpdir(), "resume.pdf")],
    ["a path that climbs out", path.join(privateFolder, "..", "resume.pdf")],
    ["a folder that only starts the same", `${privateFolder}-copy/resume.pdf`],
    ["the private folder itself", privateFolder],
  ])("refuses to write contact details to %s", (_name, out) => {
    expect(() => assertMayWrite(tailored, out)).toThrow("only ever written");
  });

  it("refuses a contact block even on a document that says it is generic", () => {
    const mislabelled = { ...tailored, kind: "generic" } as ResolvedResume;
    expect(() =>
      assertMayWrite(mislabelled, path.join(root, "dist", "resume.pdf")),
    ).toThrow("only ever written");
  });
});

describe("the renderer", () => {
  it("writes nothing for a document with contact details outside private/", () => {
    const out = path.join(work, "leak.pdf");
    let message = "";
    try {
      renderPdf(tailored, out, options);
    } catch (error) {
      message = String(error);
    }
    expect(message).toContain("only ever written under private/");
    expect(message).not.toContain("private@example.com");
    expect(message).not.toContain("555");
    expect(fs.existsSync(out)).toBe(false);
  });

  it("refuses a document that does not match the schema", () => {
    const broken = { ...generic, extra: true } as ResolvedResume;
    expect(() =>
      renderPdf(broken, path.join(work, "broken.pdf"), options),
    ).toThrow('unknown field "extra"');
  });

  it("gives the same bytes for the same document and timestamp", () => {
    const first = path.join(work, "first.pdf");
    const second = path.join(work, "second.pdf");
    renderPdf(generic, first, options);
    renderPdf(generic, second, options);
    expect(fs.readFileSync(first).equals(fs.readFileSync(second))).toBe(true);
  });

  it("renders one PNG per page, in page order", () => {
    const folder = path.join(work, "pages");
    expect(renderPages(generic, folder, "resume", options)).toEqual([
      "resume-1.png",
    ]);
  });

  it("fails beyond the page cap", () => {
    const long: ResolvedResume = {
      ...generic,
      employers: [
        {
          ...employer,
          positions: [
            {
              ...position,
              achievements: Array.from(
                { length: 150 },
                (_item, index) => `Did thing number ${index + 1}.`,
              ),
            },
          ],
        },
      ],
    };
    expect(() => renderPdf(long, path.join(work, "long.pdf"), options)).toThrow(
      /The document is \d+ pages long\. The cap is 2\./,
    );
  });
});
