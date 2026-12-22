import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  composeFixture,
  fixtureFolder,
} from "../../../checks/career-data/fixtures.ts";
import { generateTypes, typesFile } from "./generate-types.ts";
import {
  CareerDataError,
  loadCareerData,
  loadGenericResumeSelection,
} from "./load.ts";

const base = path.join(fixtureFolder, "base");

describe("loadCareerData", () => {
  it("loads the Career Data of the repo", () => {
    expect(loadCareerData().profile.name).not.toBe("");
  });

  it("returns every kind of entry", () => {
    const data = loadCareerData(path.join(base, "career"));
    expect(data.profile.name).toBe("Base Fixture");
    expect(data.skills.map((skill) => skill.id)).toEqual(["rust", "sql"]);
    expect(data.education.map((entry) => entry.id)).toEqual(["fake-degree"]);
    expect(data.employers[0]?.positions[0]?.achievements?.[0]).toEqual({
      id: "new-lead-outcome",
      sentence: "Cut build time by 30% for 4 teams.",
      metrics: ["30%", "4 teams"],
    });
  });

  it("orders Employers and Positions newest first, a current one ahead", () => {
    const data = loadCareerData(path.join(base, "career"));
    // old-co comes first in file name order, and its file lists the intern
    // Position first.
    expect(
      data.employers.map((employer) => [
        employer.id,
        employer.positions.map((position) => position.id),
      ]),
    ).toEqual([
      ["new-co", ["new-lead", "new-engineer"]],
      ["old-co", ["old-contractor", "old-intern"]],
    ]);
  });

  it("orders Projects as projects.yaml lists them", () => {
    const data = loadCareerData(path.join(base, "career"));
    // The other way round from file name order.
    expect(data.projects.map((project) => project.id)).toEqual([
      "work-project",
      "side-project",
    ]);
  });

  it("says what is wrong with a broken file, and where", () => {
    const data = composeFixture(["schema", "unknown-field"]);
    const file = path.join(data, "career", "skills.yaml");
    let thrown: unknown;
    try {
      loadCareerData(path.join(data, "career"));
    } catch (error) {
      thrown = error;
    } finally {
      fs.rmSync(data, { recursive: true });
    }
    expect(thrown).toBeInstanceOf(CareerDataError);
    expect((thrown as CareerDataError).message).toBe(
      `Career Data is not valid:\n  ${file}: [0] has an unknown field "level" [schema]`,
    );
  });
});

describe("loadGenericResumeSelection", () => {
  it("loads the Selection of the repo", () => {
    expect(loadGenericResumeSelection().positions.length).toBeGreaterThan(0);
  });

  it("returns Positions with their Achievements in order", () => {
    const selection = loadGenericResumeSelection(
      path.join(base, "generic-resume.yaml"),
    );
    expect(selection.skills).toEqual(["sql", "rust"]);
    expect(selection.positions).toEqual([
      {
        id: "new-lead",
        achievements: ["work-project-outcome", "new-lead-outcome"],
      },
      { id: "old-contractor", achievements: [] },
    ]);
  });
});

describe("types.gen.ts", () => {
  it("matches the schemas: run `pnpm career:types`", async () => {
    expect(fs.readFileSync(typesFile, "utf8")).toBe(await generateTypes());
  });
});
