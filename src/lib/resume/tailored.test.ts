// The Tailored Resume and the Cover Letter, resolved and rendered, on the
// fake Career Data and the fake Tailorings of the Tailoring check. The
// contact details are fake too: an example.com address and a 555-01xx
// number.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  fixtureCareer,
  fixtureFile,
} from "../../../checks/tailoring/fixtures.ts";
import { inspectPdf } from "../../../checks/resume/pdf.ts";
import {
  loadCareerData,
  type ResolvedCoverLetter,
  type ResolvedResume,
} from "../career-data/load.ts";
import { readTailoring, type TailoringFile } from "../tailoring/read.ts";
import { renderCoverLetter, renderPdf } from "./render.ts";
import {
  assertResolved,
  assertResolvedCoverLetter,
  paragraphsOf,
  resolveCoverLetter,
  resolveTailoredResume,
} from "./resolve.ts";

const data = loadCareerData(fixtureCareer);
const contact = { email: "private@example.com", phone: "+1 202 555 0143" };
const site = "https://site.example";

function fixture(name: string): TailoringFile {
  const { tailoring } = readTailoring(fixtureFile(name));
  if (tailoring === undefined) throw new Error(`${name} cannot be read`);
  return tailoring;
}

const full = fixture("clean/full");
const plain = fixture("clean/plain");

const resume = (file: TailoringFile = full) =>
  resolveTailoredResume(data, file.tailoring, contact, site);

const letter = (file: TailoringFile = full) =>
  resolveCoverLetter(data, file.tailoring, file.letter, contact, site);

describe("resolveTailoredResume", () => {
  it("resolves the Tailoring that uses everything to exactly this document", () => {
    expect(resume()).toEqual({
      kind: "tailored",
      name: "Check Fixture",
      headline: "The smallest Career Data that exercises every rule",
      summary:
        "Engineer with 9+ years of work in Rust and SQL, and I've built AI tools since I was an Intern. As Lead I made builds 30% faster for 4 teams at New Co, and I'm still at it. Given the choice I'd do it again, and I'll say so.",
      location: { city: "Testville", country: "Nowhereland" },
      // No alias: the Private Contact Details take its place.
      publicContact: {
        site: "https://site.example",
        github: "https://github.com/example",
        linkedin: "https://www.linkedin.com/in/example",
      },
      contact: { email: "private@example.com", phone: "+1 202 555 0143" },
      employers: [
        {
          name: "New Co",
          description: "The newer made-up Employer",
          url: "https://new-co.example",
          positions: [
            {
              title: "Lead",
              start: "2021-01",
              location: { country: "Nowhereland" },
              employmentType: "permanent",
              workArrangement: "remote",
              // The first is owned by a Project done under the Position,
              // and renders under that Position.
              achievements: [
                "For Work Project, moved 9 services to one database on K8s.",
                "Made builds 30% faster for 4 teams at New Co, with Rust and Structured Query Language.",
              ],
            },
            {
              title: "Engineer",
              start: "2018-01",
              end: "2020-12",
              location: { city: "Testville", country: "Nowhereland" },
              employmentType: "permanent",
              achievements: [
                "Rebuilt the billing service of New Co in Rust, with the Payments group.",
              ],
            },
          ],
        },
        {
          name: "Old Co",
          description: "The older made-up Employer",
          url: "https://old-co.example",
          positions: [
            {
              title: "Intern",
              start: "2013-05",
              end: "2013-08",
              location: { country: "Nowhereland" },
              // A Tailored Resume may show any employment type.
              employmentType: "co-op",
              achievements: [],
            },
          ],
        },
      ],
      projects: [
        {
          name: "Side Project",
          description: "A Project with no Position",
          achievements: ["Wrote a game in Go."],
        },
      ],
      // An alias shows in place of the display name.
      skills: [
        { category: "language", names: ["Rust"] },
        { category: "data", names: ["Structured Query Language"] },
        { category: "infrastructure", names: ["K8s"] },
      ],
      education: resume().education,
    } satisfies ResolvedResume);
  });

  it("shows the canonical sentence and summary where nothing is reworded", () => {
    const document = resume(plain);
    expect(document.summary).toBe(data.profile.summary);
    expect(
      document.employers.flatMap((employer) =>
        employer.positions.flatMap((position) => position.achievements),
      ),
    ).toEqual([
      "Cut build time by 30% for 4 teams.",
      "Automated two weekly reports.",
    ]);
    expect(document.projects).toBeUndefined();
  });

  it("takes titles, names and dates from Career Data, whatever the Tailoring says", () => {
    const frozen = (document: ResolvedResume) =>
      document.employers.map((employer) => [
        employer.name,
        employer.positions.map(({ title, start, end }) => [title, start, end]),
      ]);
    const canonical = resolveTailoredResume(
      data,
      { ...full.tailoring, rewordings: {}, summary: undefined },
      contact,
      site,
    );
    expect(frozen(resume())).toEqual(frozen(canonical));
    expect(resume().name).toBe(data.profile.name);
    expect(resume().headline).toBe(data.profile.headline);
  });

  it("refuses what the check would have refused", () => {
    const changed = (change: Partial<TailoringFile["tailoring"]>) => () =>
      resolveTailoredResume(
        data,
        { ...plain.tailoring, ...change },
        contact,
        site,
      );
    expect(
      changed({ projects: [{ id: "nothing", achievements: [] }] }),
    ).toThrow('"nothing", which is not a Project');
    expect(
      changed({ projects: [{ id: "work-project", achievements: [] }] }),
    ).toThrow("which holds side projects only");
    expect(
      changed({
        projects: [{ id: "side-project", achievements: ["new-lead-builds"] }],
      }),
    ).toThrow('"new-lead-builds" under the Project "side-project"');
    expect(changed({ skills: [{ id: "sql", alias: "Sequel" }] })).toThrow(
      'the Skill "sql" under an alias it does not have',
    );
  });
});

describe("the resolved document's schema", () => {
  it("rejects a Projects section on the Generic Resume", () => {
    const tailored = resume();
    const generic = {
      ...tailored,
      kind: "generic",
      contact: undefined,
      publicContact: { ...tailored.publicContact, email: "alias@example.com" },
    };
    expect(() => assertResolved(generic)).toThrow(
      "projects is not allowed here",
    );
  });
});

describe("paragraphsOf", () => {
  it("ends a paragraph at a blank line and joins its lines", () => {
    expect(paragraphsOf("One\ntwo.\n\n  \nThree.\r\n\r\nFour.\n")).toEqual([
      "One two.",
      "Three.",
      "Four.",
    ]);
  });

  it("gives nothing for no text", () => {
    expect(paragraphsOf(" \n\n ")).toEqual([]);
  });
});

describe("resolveCoverLetter", () => {
  it("resolves the letter of the Tailoring to exactly this document", () => {
    expect(letter()).toEqual({
      name: "Check Fixture",
      location: { city: "Testville", country: "Nowhereland" },
      publicContact: {
        site: "https://site.example",
        github: "https://github.com/example",
        linkedin: "https://www.linkedin.com/in/example",
      },
      contact: { email: "private@example.com", phone: "+1 202 555 0143" },
      greeting: "Dear 3 founders of Made Up Inc,",
      paragraphs: [
        "In 9 years I have worked mostly on build systems. At New Co I cut build time by 30% for 4 teams, and I would like to do the same for Made Up Inc.",
      ],
      closing: "Regards,",
    } satisfies ResolvedCoverLetter);
  });

  it("gives no letter for no text, with or without furniture", () => {
    expect(letter(plain)).toBeUndefined();
    expect(letter({ ...full, letter: "" })).toBeUndefined();
  });

  it("refuses text with no furniture", () => {
    expect(() => letter({ ...plain, letter: "A letter." })).toThrow(
      "Cover Letter text but no furniture",
    );
  });

  it("has a schema that requires the Private Contact Details", () => {
    const without = { ...letter(), contact: undefined };
    expect(() => assertResolvedCoverLetter(without)).toThrow(
      'missing the field "contact"',
    );
  });
});

describe("the renderer, on a Tailored Resume and a Cover Letter", () => {
  // A fake private/: the one folder these documents may be written under.
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "tailored-render-"));
  const privateFolder = path.join(work, "private");
  afterAll(() => fs.rmSync(work, { recursive: true }));
  const options = { timestamp: 1_700_000_000, privateFolder };

  it("renders the Tailored Resume under the private folder, tagged, within the cap", async () => {
    const file = path.join(privateFolder, "out", "resume.pdf");
    renderPdf(resume(), file, options);
    const facts = await inspectPdf(fs.readFileSync(file));
    expect(facts.pages).toBe(1);
    expect(facts.tagged).toBe(true);
    expect(facts.info.Title).toBe("Check Fixture, resume");
  });

  it("renders the Cover Letter to one tagged page with only committed fonts", async () => {
    const file = path.join(privateFolder, "out", "cover-letter.pdf");
    renderCoverLetter(letter() as ResolvedCoverLetter, file, options);
    const facts = await inspectPdf(fs.readFileSync(file));
    expect(facts.pages).toBe(1);
    expect(facts.tagged).toBe(true);
    expect(facts.info.Title).toBe("Check Fixture, cover letter");
    expect(facts.info.Author).toBe("Check Fixture");
    expect(facts.fonts.every((font) => font.startsWith("Inter"))).toBe(true);
  });

  it("gives the same bytes for the same letter and timestamp", () => {
    const first = path.join(privateFolder, "first.pdf");
    const second = path.join(privateFolder, "second.pdf");
    renderCoverLetter(letter() as ResolvedCoverLetter, first, options);
    renderCoverLetter(letter() as ResolvedCoverLetter, second, options);
    expect(fs.readFileSync(first).equals(fs.readFileSync(second))).toBe(true);
  });

  it("writes neither document anywhere outside the private folder", () => {
    for (const [name, render] of [
      ["resume.pdf", (out: string) => renderPdf(resume(), out, options)],
      [
        "cover-letter.pdf",
        (out: string) =>
          renderCoverLetter(letter() as ResolvedCoverLetter, out, options),
      ],
    ] as const) {
      const out = path.join(work, name);
      let message = "";
      try {
        render(out);
      } catch (error) {
        message = String(error);
      }
      expect(message).toContain("only ever written under private/");
      expect(message).not.toContain("private@example.com");
      expect(message).not.toContain("555");
      expect(fs.existsSync(out)).toBe(false);
    }
  });

  it("fails a Cover Letter beyond one page", () => {
    const long: ResolvedCoverLetter = {
      ...(letter() as ResolvedCoverLetter),
      paragraphs: Array.from(
        { length: 80 },
        (_item, index) => `Paragraph number ${index + 1} of a made-up letter.`,
      ) as [string, ...string[]],
    };
    const out = path.join(privateFolder, "long.pdf");
    expect(() => renderCoverLetter(long, out, options)).toThrow(
      /The Cover Letter is \d+ pages long\. The cap is 1\./,
    );
    expect(fs.existsSync(out)).toBe(false);
  });
});
