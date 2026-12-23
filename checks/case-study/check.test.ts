import path from "node:path";
import { describe, expect, it } from "vitest";
import { dataFolder, loadCareerData } from "../../src/lib/career-data/load.ts";
import { checkCaseStudies, readCaseStudies, run } from "./check.ts";
import { fixtureFolder, kite, probe } from "./fixtures.ts";

const studies = path.join(fixtureFolder, "studies");
const broken = path.join(fixtureFolder, "broken");

/** What a run prints, and the exit code it gives. */
function ran(caseStudies: string, projects = [probe, kite]) {
  const lines: string[] = [];
  const code = run({
    caseStudies,
    projects,
    print: (line) => lines.push(line),
  });
  return { code, lines };
}

describe("readCaseStudies", () => {
  it("reads each Case Study without its front matter, and its diagrams", () => {
    const { sources, problems } = readCaseStudies(studies);
    expect(problems).toEqual([]);
    expect(sources.map((source) => source.id)).toEqual(["probe"]);
    const [source] = sources;
    expect(source?.body.startsWith("\nimport Figure")).toBe(true);
    expect(source?.body).not.toContain("published");
    expect(source?.diagrams.map((diagram) => diagram.file)).toEqual([
      "diagrams/probe.svg",
    ]);
    expect(source?.diagrams[0]?.svg).toContain("<text");
  });

  it("refuses a file it cannot read as a Case Study", () => {
    const { sources, problems } = readCaseStudies(broken);
    expect(sources).toEqual([]);
    expect(
      problems.map(
        (problem) =>
          `${path.basename(problem.file)}: ${problem.message} [${problem.rule}]`,
      ),
    ).toEqual([
      "kite.mdx: the file must be named after its Project: probe.mdx [file]",
      "kite.mdx: the diagram diagrams/missing.svg does not exist [file]",
      "no-front-matter.mdx: the file must start with front matter: a line of ---, the YAML, and a line of --- [file]",
    ]);
  });

  it("finds no Case Study in a folder that holds none", () => {
    expect(
      readCaseStudies(path.join(fixtureFolder, "studies", "diagrams")),
    ).toEqual({ sources: [], problems: [] });
  });
});

describe("checkCaseStudies", () => {
  it("gives each finding the file it is about", () => {
    const problems = checkCaseStudies(studies, [probe]);
    expect(problems.map((problem) => problem.rule)).toEqual([
      "headings",
      "length",
    ]);
    expect(new Set(problems.map((problem) => problem.file))).toEqual(
      new Set([path.join(studies, "probe.mdx")]),
    );
  });
});

describe("run", () => {
  it("fails with one line per problem", () => {
    const { code, lines } = ran(studies);
    expect(code).toBe(1);
    expect(lines[0]).toBe("The Case Studies fail their checks:");
    expect(lines).toHaveLength(3);
    expect(lines[2]).toContain("It must be 600 to 900 words [length]");
  });

  it("passes a folder with no Case Study, and says so", () => {
    expect(ran(path.join(studies, "diagrams"))).toEqual({
      code: 0,
      lines: ["There is no Case Study to check"],
    });
  });

  it("passes the Case Studies of the repo", () => {
    const { code } = ran(
      path.join(dataFolder, "case-studies"),
      loadCareerData().projects,
    );
    expect(code).toBe(0);
  });
});
