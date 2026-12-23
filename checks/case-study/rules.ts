// The rules of a Case Study: the number check (docs/SPEC.md section 14) and
// the skeleton gate (section 3). Each is a function from one Case Study, as
// its MDX source and the text of its diagrams, to findings. check.ts in this
// folder reads the files and runs them.
//
// Every rule has a failing fixture in rules.test.ts, and that test fails for
// a rule that has none.

import type { Project } from "../../src/lib/career-data/load.ts";
import { caseStudyMarkdown } from "../../src/lib/agent-surface/llms.ts";
import { quantities } from "../tailoring/quantities.ts";

/** The rules of this folder, by the name a problem carries. */
export const rules = [
  "file",
  "project",
  "numbers",
  "headings",
  "length",
  "figure",
] as const;

/** What a rule reports: a problem that has yet to be given its file. */
export interface Finding {
  rule: (typeof rules)[number];
  message: string;
}

/** A diagram a Case Study imports: its path as the import writes it. */
export interface Diagram {
  file: string;
  svg: string;
}

/** One Case Study, read from disk. */
export interface CaseStudySource {
  /** The identifier of its Project: the name of the file. */
  id: string;
  /** The MDX, without the front matter. */
  body: string;
  diagrams: Diagram[];
}

/**
 * The sections of the fixed skeleton, in order, as the second-level
 * headings of the file. The at a glance block comes before them and is not
 * typed: a component reads it from Career Data.
 */
export const skeleton = [
  "Context",
  "The problem",
  "My role",
  "Constraints",
  "Decisions",
  "Outcome",
  "What I would do differently",
];

/** The length of a Case Study, in words. */
export const wordRange = { least: 600, most: 900 };

// A fenced code block: a line of three or more backticks or tildes, and
// everything up to the next line that starts with the same fence.
const codeBlock = /^(`{3,}|~{3,})[^\n]*\n(?:[\s\S]*?\n)?\1[^\n]*$/gm;

/** The MDX with its code blocks taken out: they are exempt from every rule. */
function withoutCodeBlocks(body: string): string {
  return body.replaceAll("\r\n", "\n").replace(codeBlock, "");
}

/**
 * What a reader sees of the prose: the headings, the paragraphs, the label
 * of each diagram and each caption, in that order, with the markup of a
 * heading and the address of a link taken out. It is written from the MDX
 * the same way /llms-full.txt is, so it refuses what that file refuses.
 */
function visibleText(source: CaseStudySource): string {
  return caseStudyMarkdown(withoutCodeBlocks(source.body), source.id)
    .replace(/\]\([^)\s]*\)/g, "]")
    .replace(/^#+[ \t]+/gm, "");
}

/**
 * The text a reader, or a screen reader, gets from a diagram: its labels
 * and what its elements hold. A coordinate or a size is an attribute, and
 * is not text.
 */
export function diagramText(svg: string): string {
  const labels = [...svg.matchAll(/\saria-label="([^"]*)"/g)].map(
    (match) => match[1] ?? "",
  );
  const text = svg
    .replace(/<(style|script)\b[\s\S]*?<\/\1>/g, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]*>/g, " ");
  return [...labels, text].join(" ").replace(/\s+/g, " ").trim();
}

/** The words of a Case Study: every run of its visible text with a letter or a digit in it. */
export function wordCount(source: CaseStudySource): number {
  return visibleText(source)
    .split(/\s+/)
    .filter((run) => /[\p{L}\p{N}]/u.test(run)).length;
}

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

// A year: four digits that stand alone and start with 19 or 20.
const year = /^(?:19|20)[0-9]{2}$/;

/**
 * The number check. A quantity is a digit token or a magnitude word, as the
 * Tailoring check's extractor finds them with the words two through twelve
 * off. It passes when it is written, as that same token, in a metric of an
 * Achievement of the Case Study's own Project. A year passes.
 */
function numbers(
  project: Project,
  prose: string | undefined,
  diagrams: Diagram[],
): Finding[] {
  const listed = new Set(
    (project.achievements ?? [])
      .flatMap((achievement) => achievement.metrics ?? [])
      .flatMap((metric) => quantities(metric, { numberWords: false })),
  );
  const findings = (what: string, text: string): Finding[] =>
    unique(quantities(text, { numberWords: false }))
      .filter((quantity) => !year.test(quantity) && !listed.has(quantity))
      .map((quantity) => ({
        rule: "numbers",
        message: `${what} has the quantity "${quantity}", which is in no metric of an Achievement of the Project "${project.id}"`,
      }));
  return [
    ...(prose === undefined ? [] : findings("the Case Study", prose)),
    ...diagrams.flatMap((diagram) =>
      findings(`the diagram ${diagram.file}`, diagramText(diagram.svg)),
    ),
  ];
}

/** The second-level headings are the skeleton, in order, and nothing else. */
function headings(source: CaseStudySource): Finding[] {
  const found = [
    ...withoutCodeBlocks(source.body).matchAll(/^##[ \t]+(.+?)[ \t]*$/gm),
  ].map((match) => match[1] ?? "");
  if (found.join("\n") === skeleton.join("\n")) return [];
  return [
    {
      rule: "headings",
      message: `the sections must be, in order: ${skeleton.join(", ")}. The file has: ${found.length === 0 ? "none" : found.join(", ")}`,
    },
  ];
}

/** At least one diagram, in a Figure. */
function figure(source: CaseStudySource): Finding[] {
  if (/<Figure[\s>]/.test(withoutCodeBlocks(source.body))) return [];
  return [
    {
      rule: "figure",
      message: "the Case Study has no Figure. It needs at least one diagram",
    },
  ];
}

/**
 * Everything wrong with one Case Study, in a fixed order. `projects` is
 * every Project of Career Data: only the one the Case Study is about gives
 * it metrics.
 */
export function checkCaseStudy(
  source: CaseStudySource,
  projects: Project[],
): Finding[] {
  const project = projects.find((item) => item.id === source.id);
  if (project === undefined) {
    return [{ rule: "project", message: `"${source.id}" is not a Project` }];
  }
  const findings: Finding[] = [];
  let prose: string | undefined;
  try {
    prose = visibleText(source);
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    findings.push({
      rule: "file",
      message: error.message.replace(/^data\/case-studies\/[^:]+: /, ""),
    });
  }
  findings.push(...numbers(project, prose, source.diagrams));
  findings.push(...headings(source));
  if (prose !== undefined) {
    const words = wordCount(source);
    if (words < wordRange.least || words > wordRange.most) {
      findings.push({
        rule: "length",
        message: `the Case Study is ${words} words long. It must be ${wordRange.least} to ${wordRange.most} words`,
      });
    }
  }
  findings.push(...figure(source));
  return findings;
}
