// /llms.txt and /llms-full.txt (docs/SPEC.md section 4). Both are Markdown.
//
// /llms-full.txt is the whole public site as one document. Every statement
// in it is written the way a page writes it: a heading is a page's heading,
// a bullet is a page's list item, a "Label: value" line is a label and a
// value that a page shows. The site check holds it to that.
//
// /llms.txt is a short orientation and a list of links. Its first paragraph
// is the one allowance of the honesty rule, and it states only who the site
// is about and which files exist.

import type { Achievement, Project } from "../career-data/load.ts";
import {
  caseStudyPath,
  llmsFullPath,
  resumeJsonPath,
  resumePath,
} from "../../site/config.ts";
import {
  atAGlance,
  formatPeriod,
  positionFacts,
  sideProjects,
  skillGroups,
  skillsOf,
  workView,
} from "../site/view.ts";
import { addressOf, type Surface } from "./surface.ts";

const link = (text: string, address: string) => `[${text}](${address})`;

const bullets = (achievements: Achievement[] = []) =>
  achievements.map((achievement) => `- ${achievement.sentence}`).join("\n");

/** Blocks as one document: a blank line between them, one line end last. */
const document = (blocks: (string | undefined)[]) =>
  `${blocks.filter((block) => block !== undefined && block !== "").join("\n\n")}\n`;

/**
 * The prose of a Case Study as Markdown, from its MDX source, with its
 * headings moved down to sit under the heading of the Case Study.
 *
 * MDX is Markdown plus what Markdown cannot say. Only the parts this
 * function knows are let through: an import line and a comment are
 * dropped, and a Figure becomes the diagram's label and then its caption.
 * Anything else throws, so that nothing reaches the file half translated.
 */
export function caseStudyMarkdown(body: string, projectId: string): string {
  const refuse = (what: string): never => {
    throw new Error(
      `data/case-studies/${projectId}.mdx: the Agent Surface cannot write ${what} as Markdown. Teach caseStudyMarkdown in src/lib/agent-surface/llms.ts how`,
    );
  };
  const text = body
    .replaceAll("\r\n", "\n")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(
      /<Figure\s+caption="([^"]*)"\s*>([\s\S]*?)<\/Figure>/g,
      (_, caption: string, inside: string) => {
        const labels = [...inside.matchAll(/\saria-label="([^"]*)"/g)];
        const label = labels[0]?.[1];
        if (labels.length !== 1 || label === undefined) {
          return refuse("a Figure without exactly one aria-label");
        }
        return `${label}\n\n${caption}`;
      },
    );
  const lines = text
    .split("\n")
    .filter((line) => !/^import\s.+\sfrom\s+["'][^"']+["'];?\s*$/.test(line));
  for (const line of lines) {
    if (/[<{}]/.test(line)) refuse(`the line "${line.trim()}"`);
  }
  return lines
    .map((line) => (/^#{1,4}\s/.test(line) ? `##${line}` : line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** One Project in its normal place, under a heading of the given level. */
function projectBlocks(
  surface: Surface,
  project: Project,
  level: number,
): string[] {
  const skills = skillsOf(surface.data, project.skills);
  const hasCaseStudy = surface.caseStudies.some(
    (study) => study.project.id === project.id,
  );
  return [
    `${"#".repeat(level)} ${project.name}`,
    project.description,
    skills.length === 0
      ? ""
      : `Skills: ${skills.map((skill) => skill.name).join(", ")}`,
    bullets(project.achievements),
    hasCaseStudy
      ? link(
          `Case Study: ${project.name}`,
          addressOf(surface, caseStudyPath(project.id)),
        )
      : "",
    project.url === undefined ? "" : link(`Visit ${project.name}`, project.url),
  ];
}

/** /llms-full.txt: everything the pages show, as one Markdown document. */
export function llmsFullTxt(surface: Surface): string {
  const { data } = surface;
  const { profile } = data;
  // Every Position is written in full, the collapsed ones too, so the
  // cutoff month is not needed here.
  const work = workView(data, "").flatMap(({ employer, positions }) => [
    `### ${link(employer.name, employer.url)}`,
    employer.description,
    ...positions.flatMap(({ position, projects }) => {
      const skills = skillsOf(data, position.skills);
      return [
        `#### ${position.title}`,
        formatPeriod(position.start, position.end),
        positionFacts(position),
        skills.length === 0
          ? ""
          : `Skills: ${skills.map((skill) => skill.name).join(", ")}`,
        bullets(position.achievements),
        ...projects.flatMap((project) => projectBlocks(surface, project, 5)),
      ];
    }),
  ]);
  const caseStudies = surface.caseStudies.flatMap((study) => {
    const glance = atAGlance(data, study.project);
    return [
      `### ${study.project.name}`,
      study.project.description,
      [
        `- Role: ${glance.role}`,
        ...(glance.period === undefined ? [] : [`- Dates: ${glance.period}`]),
        ...(glance.outcome === undefined
          ? []
          : [`- Outcome: ${glance.outcome.sentence}`]),
        ...(glance.skills.length === 0
          ? []
          : [
              `- Skills: ${glance.skills.map((skill) => skill.name).join(", ")}`,
            ]),
      ].join("\n"),
      caseStudyMarkdown(study.body, study.project.id),
    ];
  });
  return document([
    `# ${profile.name}`,
    profile.headline,
    profile.summary,
    "## Work",
    ...work,
    "## Projects",
    ...sideProjects(data).flatMap((project) =>
      projectBlocks(surface, project, 3),
    ),
    "## Skills",
    skillGroups(data)
      .map(
        (group) =>
          `- ${group.name}: ${group.skills.map((skill) => skill.name).join(", ")}`,
      )
      .join("\n"),
    ...(data.education.length === 0 ? [] : ["## Education"]),
    ...data.education.flatMap((entry) => [
      `### ${entry.programme}`,
      entry.institution,
      formatPeriod(entry.start, entry.end),
    ]),
    ...(caseStudies.length === 0 ? [] : ["## Case Studies", ...caseStudies]),
    "## Contact",
    [
      `- ${link(profile.contact.email, `mailto:${profile.contact.email}`)}`,
      `- ${link("GitHub", profile.contact.github)}`,
      `- ${link("LinkedIn", profile.contact.linkedin)}`,
    ].join("\n"),
    link("Resume (PDF)", addressOf(surface, resumePath)),
  ]);
}

/** /llms.txt: who the site is about, and which files exist. */
export function llmsTxt(surface: Surface): string {
  const { profile } = surface.data;
  return document([
    `# ${profile.name}`,
    `> This site is about ${profile.name}. The files below hold what its pages show.`,
    "## Files",
    [
      `- ${link("The whole site as one Markdown document", addressOf(surface, llmsFullPath))}`,
      `- ${link("The career history in JSON Resume shape", addressOf(surface, resumeJsonPath))}`,
      `- ${link("The resume as a PDF", addressOf(surface, resumePath))}`,
    ].join("\n"),
    ...(surface.caseStudies.length === 0
      ? []
      : [
          "## Case Studies",
          surface.caseStudies
            .map(
              ({ project }) =>
                `- ${link(project.name, addressOf(surface, caseStudyPath(project.id)))}`,
            )
            .join("\n"),
        ]),
  ]);
}
