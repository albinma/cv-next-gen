import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { dataFolder } from "../../src/lib/career-data/load.ts";
import { checkDataFolder } from "./check.ts";
import { baseLedger, composeFixture, fixtureFolder } from "./fixtures.ts";
import { rules } from "./rules.ts";

/** The rules the loader applies before any rule of rules.ts can run. */
const loaderRules = ["schema", "yaml", "layout", "project-order"];

/**
 * What the check says about a fixture, one line per problem, with each
 * file written from the data folder down.
 */
function check(name: string): string[] {
  const folder = composeFixture(name.split("/"));
  try {
    return checkDataFolder(folder, baseLedger).map((problem) => {
      const file = path.relative(folder, problem.file).split(path.sep);
      return `${file.join("/")}: ${problem.message} [${problem.rule}]`;
    });
  } finally {
    fs.rmSync(folder, { recursive: true });
  }
}

/** Every failing fixture, and exactly what the check says about it. */
const failing: Record<string, string[]> = {
  "schema/unknown-field": [
    'career/skills.yaml: [0] has an unknown field "level" [schema]',
  ],
  "schema/bad-values": [
    'career/education.yaml: [0] is missing the field "programme" [schema]',
    "career/education.yaml: [0].id does not match ^[a-z0-9]+(-[a-z0-9]+)*$ [schema]",
    "career/education.yaml: [0].start does not match ^[0-9]{4}-(0[1-9]|1[0-2])$ [schema]",
  ],
  "yaml/broken": [
    'career/profile.yaml: not valid YAML: Missing closing "quote at line 3, column 1: [yaml]',
  ],
  "layout/stray-file": [
    "career/notes.yaml: not a Career Data file. The files are: profile.yaml, skills.yaml, education.yaml, projects.yaml, employers, projects [layout]",
  ],
  "layout/misnamed": [
    "career/employers/third.yaml: the file must be named after its identifier: third-co.yaml [layout]",
  ],
  "project-order/unlisted": [
    'career/projects.yaml: does not list the Project "extra-project" [project-order]',
  ],
  "project-order/no-file": [
    'career/projects.yaml: lists "ghost-project", but there is no projects/ghost-project.yaml [project-order]',
  ],
  "unique-identifier/across-kinds": [
    'career: the identifier "new-lead" is used 2 times: position, skill [unique-identifier]',
    'identifiers.yaml: "new-lead" is recorded as a position, but a skill uses it [ledger]',
  ],
  "reference/unknown": [
    'career: the Project "side-project" references the Skill "cobol", which does not exist [reference]',
    'career: the Project "side-project" references the Position "nobody", which does not exist [reference]',
  ],
  "date-range/ends-before-start": [
    'career: the Education entry "fake-degree" ends (2009-06) before it starts (2010-09) [date-range]',
  ],
  "metric-verbatim/paraphrased": [
    'career: the metric "nine services" of the Achievement "work-project-outcome" is not in its sentence, verbatim [metric-verbatim]',
  ],
  "ledger/unrecorded": [
    'identifiers.yaml: the skill "zig" is not recorded. Add: { id: zig, kind: skill } [ledger]',
  ],
  "ledger/retired-reused": [
    'identifiers.yaml: "gone-skill" is retired and can never be used again, but a skill uses it [ledger]',
  ],
  "ledger/renamed": [
    'identifiers.yaml: the education "fake-diploma" is not recorded. Add: { id: fake-diploma, kind: education } [ledger]',
    'identifiers.yaml: "fake-degree" is no longer in Career Data. An identifier is never renamed: mark the line retired: true [ledger]',
  ],
  "permanence/removed-line": [
    'identifiers.yaml: the line for "gone-skill" is on main and was removed [permanence]',
  ],
  "permanence/kind-changed": [
    'identifiers.yaml: "gone-skill" is a skill on main and cannot become a project [permanence]',
  ],
  "permanence/brought-back": [
    'identifiers.yaml: "gone-skill" is retired on main and cannot come back [permanence]',
  ],
  "selection-eligibility/ineligible": [
    'generic-resume.yaml: "side-project-outcome" is not an Achievement of the Position "new-lead", nor of a Project done under it [selection-eligibility]',
    'generic-resume.yaml: "new-lead-outcome" is listed twice [selection-eligibility]',
    'generic-resume.yaml: "new-lead-outcome" is listed twice [selection-eligibility]',
    'generic-resume.yaml: "new-lead-outcome" is not an Achievement of the Position "old-contractor", nor of a Project done under it [selection-eligibility]',
    'generic-resume.yaml: the Position "old-intern" is co-op. Only permanent and contract Positions are eligible [selection-eligibility]',
    'generic-resume.yaml: "nobody" is not a Position [selection-eligibility]',
    'generic-resume.yaml: "cobol" is not a Skill [selection-eligibility]',
    'generic-resume.yaml: the Skill "rust" is listed twice [selection-eligibility]',
  ],
  "selection-order/oldest-first": [
    "generic-resume.yaml: the Positions must be listed newest first: new-lead, old-contractor [selection-order]",
  ],
};

describe("checkDataFolder", () => {
  it("passes the base fixture", () => {
    expect(check("base")).toEqual([]);
  });

  it("passes a ledger that starts again under a new epoch", () => {
    expect(check("valid/new-epoch")).toEqual([]);
  });

  it("passes when main has no ledger yet", () => {
    const folder = path.join(fixtureFolder, "base");
    expect(checkDataFolder(folder, undefined)).toEqual([]);
  });

  it("passes the data folder of the repo", () => {
    expect(checkDataFolder(dataFolder, undefined)).toEqual([]);
  });

  it.each(Object.entries(failing))("fails %s", (name, expected) => {
    expect(check(name)).toEqual(expected);
  });

  it.each([...loaderRules, ...rules])(
    "has a failing fixture for the rule %s",
    (rule) => {
      const fixtures = Object.keys(failing).filter(
        (name) => name.split("/")[0] === rule,
      );
      expect(fixtures.length).toBeGreaterThan(0);
      for (const name of fixtures) {
        expect(failing[name]?.some((line) => line.endsWith(`[${rule}]`))).toBe(
          true,
        );
      }
    },
  );

  it("lists every fixture folder", () => {
    const onDisk = fs
      .readdirSync(fixtureFolder)
      .filter((rule) => rule !== "base" && rule !== "valid")
      .flatMap((rule) =>
        fs
          .readdirSync(path.join(fixtureFolder, rule))
          .map((name) => `${rule}/${name}`),
      );
    expect(onDisk.sort()).toEqual(Object.keys(failing).sort());
  });
});
