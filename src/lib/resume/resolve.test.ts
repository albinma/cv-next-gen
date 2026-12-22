import path from "node:path";
import { describe, expect, it } from "vitest";
import { fixtureFolder } from "../../../checks/career-data/fixtures.ts";
import {
  loadCareerData,
  loadGenericResumeSelection,
  type GenericResumeSelection,
  type ResolvedResume,
} from "../career-data/load.ts";
import { assertResolved, resolveGenericResume } from "./resolve.ts";

const base = path.join(fixtureFolder, "base");
const data = loadCareerData(path.join(base, "career"));
const selection = loadGenericResumeSelection(
  path.join(base, "generic-resume.yaml"),
);
const site = "https://site.example";

const resolve = (changed: Partial<GenericResumeSelection> = {}) =>
  resolveGenericResume(data, { ...selection, ...changed }, site);

describe("resolveGenericResume", () => {
  it("resolves the base fixture to exactly this document", () => {
    expect(resolve()).toEqual({
      kind: "generic",
      name: "Base Fixture",
      headline: "The smallest valid Career Data",
      summary: "Every failing fixture is this folder with one thing changed.",
      location: { city: "Testville", country: "Nowhereland" },
      publicContact: {
        email: "base@example.com",
        site: "https://site.example",
        github: "https://github.com/example",
        linkedin: "https://www.linkedin.com/in/example",
      },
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
              // The first is owned by a Project done under the Position.
              achievements: [
                "Moved 9 services to one database.",
                "Cut build time by 30% for 4 teams.",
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
              title: "Contractor",
              start: "2015-01",
              end: "2017-12",
              location: { country: "Nowhereland" },
              employmentType: "contract",
              achievements: [],
            },
          ],
        },
      ],
      skills: [
        { category: "data", names: ["SQL"] },
        { category: "language", names: ["Rust"] },
      ],
      education: [
        {
          institution: "Fake Institute",
          programme: "Diploma in Fixtures",
          start: "2010-09",
          end: "2014-06",
        },
      ],
    } satisfies ResolvedResume);
  });

  it("orders Positions by date, whatever order the Selection lists them in", () => {
    const reversed = resolve({ positions: [...selection.positions].reverse() });
    expect(reversed).toEqual(resolve());
  });

  it("keeps two Positions at one Employer under that Employer", () => {
    const both = resolve({
      positions: [
        { id: "new-engineer", achievements: [] },
        { id: "new-lead", achievements: [] },
      ],
    });
    expect(
      both.employers.map((employer) =>
        employer.positions.map((position) => position.title),
      ),
    ).toEqual([["Lead", "Engineer"]]);
  });

  it("groups Skills by category, in the order the Selection gives", () => {
    const groups = resolve({ skills: ["rust", "sql"] }).skills;
    expect(groups.map((group) => group.category)).toEqual(["language", "data"]);
  });

  it("refuses a Position, an Achievement or a Skill it cannot find", () => {
    expect(() =>
      resolve({ positions: [{ id: "nobody", achievements: [] }] }),
    ).toThrow('"nobody", which is not a Position');
    expect(() =>
      resolve({
        positions: [{ id: "new-lead", achievements: ["side-project-outcome"] }],
      }),
    ).toThrow('"side-project-outcome" under the Position "new-lead"');
    expect(() => resolve({ skills: ["cobol"] })).toThrow(
      '"cobol", which is not a Skill',
    );
  });

  it("resolves the Career Data of the repo", () => {
    const document = resolveGenericResume(
      loadCareerData(),
      loadGenericResumeSelection(),
      site,
    );
    expect(document.employers.length).toBeGreaterThan(0);
  });
});

describe("the resolved document's schema", () => {
  // Fake details: an example.com address and a 555-01xx number.
  const contact = { email: "private@example.com", phone: "+1 202 555 0143" };

  it("rejects a contact block on the Generic Resume", () => {
    expect(() => assertResolved({ ...resolve(), contact })).toThrow(
      "contact is not allowed here",
    );
  });

  it("never quotes a contact value in its message", () => {
    let message = "";
    try {
      assertResolved({ ...resolve(), contact });
    } catch (error) {
      message = String(error);
    }
    expect(message).not.toContain("private@example.com");
    expect(message).not.toContain("555");
  });

  const withoutAlias = () => {
    const { site, github, linkedin } = resolve().publicContact;
    return { site, github, linkedin };
  };

  it("requires the alias on the Generic Resume", () => {
    const publicContact = withoutAlias();
    expect(() => assertResolved({ ...resolve(), publicContact })).toThrow(
      'publicContact is missing the field "email"',
    );
  });

  it("accepts a Tailored Resume with contact details in place of the alias", () => {
    const publicContact = withoutAlias();
    expect(() =>
      assertResolved({
        ...resolve(),
        kind: "tailored",
        publicContact,
        contact,
      }),
    ).not.toThrow();
  });

  it("rejects a Tailored Resume with no contact details, or with the alias", () => {
    const tailored = { ...resolve(), kind: "tailored" };
    expect(() => assertResolved(tailored)).toThrow();
    expect(() => assertResolved({ ...tailored, contact })).toThrow(
      "publicContact.email",
    );
  });
});
