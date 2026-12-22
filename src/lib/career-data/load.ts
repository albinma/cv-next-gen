// The typed loader of Career Data. The site, the resume and the checks all
// read Career Data through it, and it validates against the JSON Schemas of
// data/schemas/ and nothing else: docs/SPEC.md section 2.
//
// The files under data/career/:
//
//   profile.yaml               the Profile
//   skills.yaml                every Skill
//   education.yaml             every Education entry
//   employers/<id>.yaml        one Employer, with its Positions and their
//                              Achievements nested
//   projects/<id>.yaml         one Project, with its Achievements nested
//   projects.yaml              the Project identifiers, in the order Projects
//                              are shown
//
// Any other file is a problem, so that a misnamed file never goes unread.

import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { schemaErrors, type SchemaTarget } from "./schema.ts";
import type {
  CareerData,
  EducationList,
  Employer,
  GenericResumeSelection,
  Position,
  Profile,
  Project,
  ProjectOrder,
  Skills,
} from "./types.gen.ts";

export type * from "./types.gen.ts";

/** The data/ folder of the repo. */
export const dataFolder = path.join(
  import.meta.dirname,
  "..",
  "..",
  "..",
  "data",
);

/** The Career Data folder of the repo. */
export const careerFolder = path.join(dataFolder, "career");

/** The Generic Resume Selection of the repo. */
export const genericResumeFile = path.join(dataFolder, "generic-resume.yaml");

/** One thing that is wrong, and the file it is wrong in. */
export interface Problem {
  /** The rule that was broken. */
  rule: string;
  /** The file, as given to the function that read it. */
  file: string;
  message: string;
}

/** Thrown when Career Data, or a file beside it, cannot be loaded. */
export class CareerDataError extends Error {
  readonly problems: Problem[];

  constructor(problems: Problem[]) {
    super(
      ["Career Data is not valid:", ...problems.map(formatProblem)].join("\n"),
    );
    this.name = "CareerDataError";
    this.problems = problems;
  }
}

/** A problem as one line of output. */
export function formatProblem(problem: Problem): string {
  return `  ${problem.file}: ${problem.message} [${problem.rule}]`;
}

/**
 * One YAML file, validated. Returns the value, or undefined after adding
 * to the problems what is wrong with it.
 */
export function readYaml<T>(
  file: string,
  target: SchemaTarget,
  problems: Problem[],
): T | undefined {
  let text: string;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    problems.push({ rule: "layout", file, message: "the file is missing" });
    return undefined;
  }
  let value: unknown;
  try {
    value = parse(text, { logLevel: "error" });
  } catch (error) {
    const reason = error instanceof Error ? error.message.split("\n")[0] : "";
    problems.push({ rule: "yaml", file, message: `not valid YAML: ${reason}` });
    return undefined;
  }
  const errors = schemaErrors(target, value);
  for (const message of errors)
    problems.push({ rule: "schema", file, message });
  return errors.length === 0 ? (value as T) : undefined;
}

/** The entries of a folder, sorted, or none when it does not exist. */
function list(folder: string): fs.Dirent[] {
  if (!fs.existsSync(folder)) return [];
  return fs
    .readdirSync(folder, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

/**
 * Every file of a folder that holds one entry per file, each named after
 * the identifier of its entry.
 */
function readEntries<T extends { id: string }>(
  folder: string,
  target: SchemaTarget,
  problems: Problem[],
): T[] {
  const entries: T[] = [];
  for (const item of list(folder)) {
    const file = path.join(folder, item.name);
    if (!item.isFile() || path.extname(item.name) !== ".yaml") {
      problems.push({
        rule: "layout",
        file,
        message: "only <identifier>.yaml files belong in this folder",
      });
      continue;
    }
    const entry = readYaml<T>(file, target, problems);
    if (entry === undefined) continue;
    if (`${entry.id}.yaml` !== item.name) {
      problems.push({
        rule: "layout",
        file,
        message: `the file must be named after its identifier: ${entry.id}.yaml`,
      });
    }
    entries.push(entry);
  }
  return entries;
}

/** The single files and folders that make up Career Data. */
const layout = [
  "profile.yaml",
  "skills.yaml",
  "education.yaml",
  "projects.yaml",
  "employers",
  "projects",
];

/** A month that sorts after every real one: an absent end means current. */
const current = "9999-12";

/**
 * Newest first: a current Position, then the latest end, then the latest
 * start. The identifier settles a tie, so the order never depends on the
 * file order.
 */
export function comparePositions(a: Position, b: Position): number {
  const keyA = `${a.end ?? current} ${a.start}`;
  const keyB = `${b.end ?? current} ${b.start}`;
  if (keyA !== keyB) return keyA < keyB ? 1 : -1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Projects in the order projects.yaml gives, and what the two disagree on. */
function orderProjects(
  projects: Project[],
  order: ProjectOrder,
  orderFile: string,
  problems: Problem[],
): Project[] {
  const byId = new Map(projects.map((project) => [project.id, project]));
  for (const id of order) {
    if (!byId.has(id)) {
      problems.push({
        rule: "project-order",
        file: orderFile,
        message: `lists "${id}", but there is no projects/${id}.yaml`,
      });
    }
  }
  for (const project of projects) {
    if (!order.includes(project.id)) {
      problems.push({
        rule: "project-order",
        file: orderFile,
        message: `does not list the Project "${project.id}"`,
      });
    }
  }
  return order.flatMap((id) => byId.get(id) ?? []);
}

/**
 * Career Data read from a folder, with everything that is wrong with it.
 * The data is absent when there is any problem.
 */
export function readCareerData(folder: string): {
  data?: CareerData;
  problems: Problem[];
} {
  const problems: Problem[] = [];
  if (!fs.existsSync(folder)) {
    problems.push({
      rule: "layout",
      file: folder,
      message: "the Career Data folder is missing",
    });
    return { problems };
  }
  for (const item of list(folder)) {
    if (!layout.includes(item.name)) {
      problems.push({
        rule: "layout",
        file: path.join(folder, item.name),
        message: `not a Career Data file. The files are: ${layout.join(", ")}`,
      });
    }
  }
  const at = (name: string) => path.join(folder, name);
  const profile = readYaml<Profile>(at("profile.yaml"), "profile", problems);
  const skills = readYaml<Skills>(at("skills.yaml"), "skills", problems);
  const education = readYaml<EducationList>(
    at("education.yaml"),
    "educationList",
    problems,
  );
  const order = readYaml<ProjectOrder>(
    at("projects.yaml"),
    "projectOrder",
    problems,
  );
  const employers = readEntries<Employer>(
    at("employers"),
    "employer",
    problems,
  );
  const unordered = readEntries<Project>(at("projects"), "project", problems);
  const projects =
    order === undefined
      ? []
      : orderProjects(unordered, order, at("projects.yaml"), problems);

  if (
    problems.length > 0 ||
    profile === undefined ||
    skills === undefined ||
    education === undefined
  ) {
    return { problems };
  }
  for (const employer of employers) employer.positions.sort(comparePositions);
  employers.sort((a, b) => comparePositions(a.positions[0], b.positions[0]));
  return {
    data: { profile, employers, projects, skills, education },
    problems,
  };
}

/** Career Data, or a CareerDataError that says everything wrong with it. */
export function loadCareerData(folder: string = careerFolder): CareerData {
  const { data, problems } = readCareerData(folder);
  if (data === undefined) throw new CareerDataError(problems);
  return data;
}

/** The Generic Resume Selection, or a CareerDataError. */
export function loadGenericResumeSelection(
  file: string = genericResumeFile,
): GenericResumeSelection {
  const problems: Problem[] = [];
  const selection = readYaml<GenericResumeSelection>(
    file,
    "genericResume",
    problems,
  );
  if (selection === undefined) throw new CareerDataError(problems);
  return selection;
}
