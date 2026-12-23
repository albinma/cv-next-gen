import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  loadCareerData,
  readCareerData,
} from "../../src/lib/career-data/load.ts";
import {
  metricsVerbatim,
  references,
  uniqueIdentifiers,
} from "../career-data/rules.ts";
import { checkTailoringFile, run } from "./check.ts";
import {
  fixtureCareer,
  fixtureFile,
  fixtureFolder,
  fixtureMonth,
} from "./fixtures.ts";
import { rules } from "./rules.ts";

/** The rules the reader applies before any rule of rules.ts can run. */
const readerRules = ["file", "yaml", "schema"];

const data = loadCareerData(fixtureCareer);

/** What the check says about a fixture, one line per problem. */
function check(name: string): string[] {
  return checkTailoringFile(fixtureFile(name), data, fixtureMonth).map(
    (problem) => `${problem.message} [${problem.rule}]`,
  );
}

/** Every failing fixture, and exactly what the check says about it. */
const failing: Record<string, string[]> = {
  "file/no-front-matter": [
    "the file must start with front matter: a line of ---, the YAML, and a line of --- [file]",
  ],
  "file/unclosed": [
    "the front matter never ends: there is no closing line of --- [file]",
  ],
  "yaml/broken": [
    "not valid YAML: Flow sequence in block collection must be sufficiently indented and end with a ] at line 4, column 1: [yaml]",
  ],
  "schema/unknown-field": [
    'the file has an unknown field "headline" [schema]',
    'positions[0] has an unknown field "title" [schema]',
    "rewordings.new-lead-builds must be string [schema]",
  ],
  "schema/furniture": [
    'coverLetter is missing the field "closing" [schema]',
    'coverLetter has an unknown field "date" [schema]',
  ],
  "identifiers/unknown": [
    '"new-chief" is not a Position [identifiers]',
    '"new-chief-ipo" is not an Achievement [identifiers]',
    '"new-lead-ipo" is not an Achievement [identifiers]',
    '"rust" is not an Achievement [identifiers]',
    '"moon-project" is not a Project [identifiers]',
    '"new-co" is not a Project [identifiers]',
    '"cobol" is not a Skill [identifiers]',
    '"Sequel" is not an alias of the Skill "sql" [identifiers]',
    '"new-lead" is not a Skill [identifiers]',
    'the Rewording of "new-lead-ipo" is for no Achievement [identifiers]',
  ],
  "selection/moved": [
    '"new-engineer-billing" is not an Achievement of the Position "new-lead", nor of a Project done under it [selection]',
    '"new-lead-builds" is listed twice [selection]',
    '"work-project-services" is not an Achievement of the Position "new-engineer", nor of a Project done under it [selection]',
    '"new-engineer" is listed twice [selection]',
    'the Project "work-project" was done under the Position "new-lead". The Projects section holds side projects only [selection]',
    '"new-lead-reviews" is not an Achievement of the Project "side-project" [selection]',
    'the Skill "sql" is listed twice [selection]',
  ],
  "position-order/oldest-first": [
    "the Positions must be listed newest first: new-lead, new-engineer, old-contractor [position-order]",
  ],
  "metrics/dropped": [
    'the Rewording of "new-lead-builds" is missing the metric "30%", verbatim [metrics]',
    'the Rewording of "old-contractor-reports" is missing the metric "two weekly reports", verbatim [metrics]',
  ],
  "quantities/added": [
    'the Rewording of "new-lead-builds" adds the quantity "6", which is not in the canonical sentence [quantities]',
    'the Rewording of "new-lead-builds" adds the quantity "three", which is not in the canonical sentence [quantities]',
    'the Rewording of "new-lead-reviews" adds the quantity "half", which is not in the canonical sentence [quantities]',
  ],
  "quantities/inflected": [
    'the Rewording of "new-lead-builds" adds the quantity "doubled", which is not in the canonical sentence [quantities]',
    'the Rewording of "new-lead-builds" adds the quantity "hundreds", which is not in the canonical sentence [quantities]',
    'the Rewording of "new-lead-reviews" adds the quantity "twice", which is not in the canonical sentence [quantities]',
    'the Rewording of "new-lead-reviews" adds the quantity "halving", which is not in the canonical sentence [quantities]',
    'the Rewording of "new-lead-reviews" adds the quantity "tenfold", which is not in the canonical sentence [quantities]',
  ],
  "skills/unreferenced": [
    'the Rewording of "new-lead-builds" names the Skill "kubernetes" (K8s), which is neither in the canonical sentence nor referenced by the Position "new-lead" [skills]',
    'the Rewording of "work-project-services" names the Skill "sql" (Structured Query Language), which is neither in the canonical sentence nor referenced by the Project "work-project" [skills]',
    'the Rewording of "new-engineer-billing" names the Skill "go" (Go), which is neither in the canonical sentence nor referenced by the Position "new-engineer" [skills]',
  ],
  "names/invented": [
    'the Rewording of "new-lead-builds" adds the name "Initech", which is neither in the canonical sentence nor in the name of its Employer [names]',
    'the Rewording of "new-lead-reviews" adds the name "Work", which is neither in the canonical sentence nor in the name of its Employer [names]',
    'the Rewording of "new-lead-reviews" adds the name "Project", which is neither in the canonical sentence nor in the name of its Employer [names]',
    'the Rewording of "work-project-services" adds the name "Tech", which is neither in the canonical sentence nor in the name of its Employer or Project [names]',
    'the Rewording of "work-project-services" adds the name "Lead", which is neither in the canonical sentence nor in the name of its Employer or Project [names]',
  ],
  "summary/numbers": [
    'the summary claims "10+ years", but the Position dates give 9 years [summary]',
    'the summary has the number "40%", which is not a listed metric of an Achievement in this Selection [summary]',
    'the summary has the number "9", which is not a listed metric of an Achievement in this Selection [summary]',
    'the summary has the number "dozen", which is not a listed metric of an Achievement in this Selection [summary]',
  ],
  "summary/names": [
    'the summary has the name "Initech", which is not an Employer, Project, Skill, alias or Position title in Career Data, nor in the canonical summary [summary]',
    'the summary has the name "Haskell", which is not an Employer, Project, Skill, alias or Position title in Career Data, nor in the canonical summary [summary]',
    'the summary has the name "Certified", which is not an Employer, Project, Skill, alias or Position title in Career Data, nor in the canonical summary [summary]',
    'the summary has the name "Architect", which is not an Employer, Project, Skill, alias or Position title in Career Data, nor in the canonical summary [summary]',
  ],
  "summary/not-in-career-data": [
    'the summary has the name "ML", which is not an Employer, Project, Skill, alias or Position title in Career Data, nor in the canonical summary [summary]',
    'the summary has the name "Principal", which is not an Employer, Project, Skill, alias or Position title in Career Data, nor in the canonical summary [summary]',
    'the summary has the name "Initech", which is not an Employer, Project, Skill, alias or Position title in Career Data, nor in the canonical summary [summary]',
    'the summary has the name "Id", which is not an Employer, Project, Skill, alias or Position title in Career Data, nor in the canonical summary [summary]',
  ],
  "summary/hidden-start": [
    'the summary has the name "Initech", which is not an Employer, Project, Skill, alias or Position title in Career Data, nor in the canonical summary [summary]',
    'the summary has the name "Globex", which is not an Employer, Project, Skill, alias or Position title in Career Data, nor in the canonical summary [summary]',
    'the summary has the name "Hooli", which is not an Employer, Project, Skill, alias or Position title in Career Data, nor in the canonical summary [summary]',
  ],
  "summary/inflected": [
    'the summary has the number "tripled", which is not a listed metric of an Achievement in this Selection [summary]',
    'the summary has the number "dozens", which is not a listed metric of an Achievement in this Selection [summary]',
  ],
  "cover-letter/inflected": [
    'the Cover Letter has the number "doubled", which is not a listed metric of an Achievement in this Selection [cover-letter]',
    'the Cover Letter has the number "thousands", which is not a listed metric of an Achievement in this Selection [cover-letter]',
  ],
  "cover-letter/numbers": [
    'the Cover Letter claims "15 years", but the Position dates give 9 years [cover-letter]',
    'the Cover Letter has the number "$2M", which is not a listed metric of an Achievement in this Selection [cover-letter]',
    'the Cover Letter has the number "9", which is not a listed metric of an Achievement in this Selection [cover-letter]',
    'the Cover Letter has the number "half", which is not a listed metric of an Achievement in this Selection [cover-letter]',
  ],
};

/** The fixture Tailorings on disk in a folder, as fixture names. */
function onDisk(folder: string): string[] {
  return fs
    .readdirSync(path.join(fixtureFolder, folder))
    .map((file) => `${folder}/${path.basename(file, ".md")}`);
}

describe("the fixture Career Data", () => {
  it("is valid Career Data", () => {
    expect(readCareerData(fixtureCareer).problems).toEqual([]);
    expect([
      ...uniqueIdentifiers(data),
      ...references(data),
      ...metricsVerbatim(data),
    ]).toEqual([]);
  });
});

describe("checkTailoringFile", () => {
  it.each(onDisk("clean"))("passes %s", (name) => {
    expect(check(name)).toEqual([]);
  });

  it("has a clean pass", () => {
    expect(onDisk("clean").length).toBeGreaterThan(0);
  });

  it.each(Object.entries(failing))("fails %s", (name, expected) => {
    expect(check(name)).toEqual(expected);
  });

  it.each(Object.keys(failing))(
    "fails %s for its own rule and no other",
    (name) => {
      const rule = name.split("/")[0];
      for (const line of failing[name] ?? []) {
        expect(line.endsWith(`[${rule}]`)).toBe(true);
      }
    },
  );

  it.each([...readerRules, ...rules])(
    "has a failing fixture for the rule %s",
    (rule) => {
      const fixtures = Object.keys(failing).filter(
        (name) => name.split("/")[0] === rule,
      );
      expect(fixtures.length).toBeGreaterThan(0);
      for (const name of fixtures) {
        expect(failing[name]?.length).toBeGreaterThan(0);
      }
    },
  );

  it("lists every fixture folder", () => {
    const folders = fs
      .readdirSync(fixtureFolder)
      .filter((folder) => folder !== "career" && folder !== "clean");
    expect(folders.flatMap(onDisk).sort()).toEqual(Object.keys(failing).sort());
  });

  it("gives the same answer for the same input", () => {
    const names = [...onDisk("clean"), ...Object.keys(failing)];
    const once = names.map(check);
    const again = names.map(check);
    expect(again).toEqual(once);
  });

  it("fails a file that is missing", () => {
    expect(check("clean/no-such-file")).toEqual(["the file is missing [file]"]);
  });

  it("reads a file with Windows line endings the same way", () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "tailoring-"));
    try {
      const file = path.join(folder, "tailoring.md");
      const text = fs.readFileSync(fixtureFile("summary/names"), "utf8");
      fs.writeFileSync(file, text.replaceAll("\n", "\r\n"));
      expect(
        checkTailoringFile(file, data, fixtureMonth).map(
          (problem) => `${problem.message} [${problem.rule}]`,
        ),
      ).toEqual(failing["summary/names"]);
    } finally {
      fs.rmSync(folder, { recursive: true });
    }
  });
});

describe("the month the check runs in", () => {
  it("only moves the years a current Position gives", () => {
    const file = fixtureFile("summary/numbers");
    const lines = (month: string) =>
      checkTailoringFile(file, data, month).map((problem) => problem.message);
    expect(lines("2025-07")[0]).toBe(
      'the summary claims "10+ years", but the Position dates give 9 years',
    );
    expect(lines("2025-08")[0]).toBe(
      'the summary has the number "40%", which is not a listed metric of an Achievement in this Selection',
    );
  });
});

describe("run", () => {
  const lines: string[] = [];
  const print = (line: string) => lines.push(line);
  const options = { career: fixtureCareer, month: fixtureMonth, print };

  it("passes a clean Tailoring", () => {
    lines.length = 0;
    expect(run([fixtureFile("clean/full")], options)).toBe(0);
    expect(lines).toEqual(["The Tailoring passes the check"]);
  });

  it("fails a Tailoring that adds a claim, and says what it adds", () => {
    lines.length = 0;
    const file = fixtureFile("metrics/dropped");
    expect(run([file], options)).toBe(1);
    expect(lines).toEqual([
      "The Tailoring fails the check:",
      `  ${file}: the Rewording of "new-lead-builds" is missing the metric "30%", verbatim [metrics]`,
      `  ${file}: the Rewording of "old-contractor-reports" is missing the metric "two weekly reports", verbatim [metrics]`,
    ]);
  });

  it("reads tailoring.md when given a folder", () => {
    lines.length = 0;
    expect(run([path.join(fixtureFolder, "clean")], options)).toBe(1);
    expect(lines[1]).toContain("tailoring.md: the file is missing");
  });

  it("refuses anything but one path", () => {
    lines.length = 0;
    expect(run([], options)).toBe(2);
    expect(lines).toEqual([
      "Usage: pnpm app check <tailoring.md, or the folder that holds it>",
    ]);
  });
});
