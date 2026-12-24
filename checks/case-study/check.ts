// The Case Study checks: `pnpm case-studies:check`. The number check
// (docs/SPEC.md section 14) and the skeleton gate (section 3), run on every
// file of data/case-studies/ against the Projects of Career Data. It runs
// inside the aggregate check.
//
// It reads the MDX and the diagrams as text. Nothing is built, so it says
// what is wrong with a Case Study before the site does.

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { parse } from "yaml";
import {
  dataFolder,
  formatProblem,
  loadCareerData,
  type Problem,
  type Project,
} from "../../src/lib/career-data/load.ts";
import { checkCaseStudy, type CaseStudySource, type Diagram } from "./rules.ts";

const frontMatter = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
const diagramImport = /^import\s+\S+\s+from\s+["']([^"']+\.svg)["'];?[ \t]*$/gm;

/** The Project a front matter names, or nothing when it names none. */
function projectOf(yaml: string): string | undefined {
  try {
    const value: unknown = parse(yaml);
    if (typeof value !== "object" || value === null) return undefined;
    const project: unknown = (value as Record<string, unknown>).project;
    return typeof project === "string" ? project : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Every Case Study of a folder, in the order of their file names, and what
 * is wrong with the files that cannot be read as one. A Case Study is
 * `<Project identifier>.mdx`: front matter, then MDX. The diagrams are the
 * SVG files it imports.
 */
export function readCaseStudies(folder: string): {
  sources: CaseStudySource[];
  problems: Problem[];
} {
  const sources: CaseStudySource[] = [];
  const problems: Problem[] = [];
  const names = fs
    .readdirSync(folder)
    .filter((name) => name.endsWith(".mdx"))
    .sort();
  for (const name of names) {
    const file = path.join(folder, name);
    const id = path.basename(name, ".mdx");
    const found: string[] = [];
    const text = fs.readFileSync(file, "utf8");
    const match = frontMatter.exec(text);
    if (match === null) {
      found.push(
        "the file must start with front matter: a line of ---, the YAML, and a line of ---",
      );
    } else {
      const project = projectOf(match[1] ?? "");
      if (project !== id) {
        found.push(
          project === undefined
            ? "the front matter must name the Project: project: <identifier>"
            : `the file must be named after its Project: ${project}.mdx`,
        );
      }
    }
    const body = match === null ? text : text.slice(match[0].length);
    const diagrams: Diagram[] = [];
    for (const [, written = ""] of body.matchAll(diagramImport)) {
      const shown = written.replace(/^\.\//, "");
      const svg = path.join(folder, ...written.split("/"));
      if (!fs.existsSync(svg)) {
        found.push(`the diagram ${shown} does not exist`);
        continue;
      }
      diagrams.push({ file: shown, svg: fs.readFileSync(svg, "utf8") });
    }
    if (found.length > 0) {
      problems.push(
        ...found.map((message) => ({ file, rule: "file", message })),
      );
      continue;
    }
    sources.push({ id, body, diagrams });
  }
  return { sources, problems };
}

/** Everything wrong with the Case Studies of a folder, file by file. */
export function checkCaseStudies(
  folder: string,
  projects: Project[],
): Problem[] {
  const { sources, problems } = readCaseStudies(folder);
  return [
    ...problems,
    ...sources.flatMap((source) =>
      checkCaseStudy(source, projects).map((finding) => ({
        ...finding,
        file: path.join(folder, `${source.id}.mdx`),
      })),
    ),
  ];
}

export interface RunOptions {
  /** The folder that holds the Case Studies. */
  caseStudies: string;
  /** Every Project of Career Data. */
  projects: Project[];
  print: (line: string) => void;
}

/** The command. Returns the exit code: 0 for a pass, 1 for a failure. */
export function run(options: RunOptions): number {
  const { caseStudies, projects, print } = options;
  const problems = checkCaseStudies(caseStudies, projects);
  if (problems.length > 0) {
    print("The Case Studies fail their checks:");
    for (const problem of problems) print(formatProblem(problem));
    return 1;
  }
  const count = readCaseStudies(caseStudies).sources.length;
  print(
    count === 0
      ? "There is no Case Study to check"
      : `The Case Studies pass their checks: ${count}`,
  );
  return 0;
}

if (import.meta.main) {
  const root = path.join(dataFolder, "..");
  process.chdir(root);
  process.exit(
    run({
      caseStudies: path.join(path.relative(root, dataFolder), "case-studies"),
      projects: loadCareerData().projects,
      print: (line) => console.log(line),
    }),
  );
}
