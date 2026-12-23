// What the pages show, worked out from Career Data (docs/SPEC.md section
// 3). The components format what these functions return and decide nothing:
// which Position collapses, where a Project appears and what a Case Study's
// at a glance block holds are all settled here, where a unit test can see
// them.
//
// Nothing here reads a file or the clock.

import type {
  Achievement,
  CareerData,
  Employer,
  Location,
  Position,
  Project,
  Skill,
  SkillCategory,
} from "../career-data/load.ts";

/** The heading of each Skill category. */
export const categoryNames: Record<SkillCategory, string> = {
  language: "Languages",
  framework: "Frameworks",
  data: "Data",
  infrastructure: "Infrastructure",
  ai: "AI",
  practice: "Practices",
};

const monthNames = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "2022-01" as "Jan 2022". */
export function formatMonth(month: string): string {
  const [year, number] = month.split("-");
  const name = monthNames[Number(number) - 1];
  if (year === undefined || name === undefined) {
    throw new Error(`Not a month: "${month}"`);
  }
  return `${name} ${year}`;
}

/** A date range in words. An absent end means current: the word "Present". */
export function formatPeriod(start: string, end?: string): string {
  return `${formatMonth(start)} to ${end === undefined ? "Present" : formatMonth(end)}`;
}

/** A location, no finer than city and country. */
export function formatPlace(location: Location): string {
  return location.city === undefined
    ? location.country
    : `${location.city}, ${location.country}`;
}

/** The Skills with the given identifiers, in the order given. */
export function skillsOf(data: CareerData, ids: string[] = []): Skill[] {
  return ids.map((id) => {
    const skill = data.skills.find((item) => item.id === id);
    if (skill === undefined) throw new Error(`"${id}" is not a Skill`);
    return skill;
  });
}

/**
 * A Position shows its Achievements in full when it is current or ended on
 * or after the cutoff month. An older one collapses.
 */
export function isCollapsed(position: Position, cutoff: string): boolean {
  return position.end !== undefined && position.end < cutoff;
}

const arrangementNames = {
  "on-site": "On-site",
  hybrid: "Hybrid",
  remote: "Remote",
};

/**
 * The line under a Position's dates: its place, its work arrangement, and
 * its employment type unless it is permanent.
 */
export function positionFacts(position: Position): string {
  return [
    formatPlace(position.location),
    ...(position.workArrangement === undefined
      ? []
      : [arrangementNames[position.workArrangement]]),
    ...(position.employmentType === "permanent"
      ? []
      : [position.employmentType]),
  ].join(", ");
}

export interface PositionView {
  position: Position;
  collapsed: boolean;
  /** The Projects done under the Position, in the order Projects are shown. */
  projects: Project[];
}

export interface EmployerView {
  employer: Employer;
  positions: PositionView[];
}

/** The Work section: every Employer and Position, newest first. */
export function workView(data: CareerData, cutoff: string): EmployerView[] {
  return data.employers.map((employer) => ({
    employer,
    positions: employer.positions.map((position) => ({
      position,
      collapsed: isCollapsed(position, cutoff),
      projects: data.projects.filter(
        (project) => project.position === position.id,
      ),
    })),
  }));
}

/** One link of the pinned header: a section of the main page. */
export interface SectionAnchor {
  href: string;
  label: string;
}

/**
 * The sections the pinned header links, in page order. Education is left
 * out when Career Data has no Education entry: the page has no such section
 * then, and a link to it would land nowhere.
 */
export function sectionAnchors(data: CareerData): SectionAnchor[] {
  return [
    { href: "/#work", label: "Work" },
    { href: "/#projects", label: "Projects" },
    { href: "/#skills", label: "Skills" },
    ...(data.education.length === 0
      ? []
      : [{ href: "/#education", label: "Education" }]),
    { href: "/#contact", label: "Contact" },
  ];
}

/** The Projects section: the Projects done under no Position. */
export function sideProjects(data: CareerData): Project[] {
  return data.projects.filter((project) => project.position === undefined);
}

export interface SkillGroup {
  category: SkillCategory;
  name: string;
  skills: Skill[];
}

/** Every Skill by category, categories in order of first use. */
export function skillGroups(data: CareerData): SkillGroup[] {
  const groups: SkillGroup[] = [];
  for (const skill of data.skills) {
    const group = groups.find((item) => item.category === skill.category);
    if (group === undefined) {
      groups.push({
        category: skill.category,
        name: categoryNames[skill.category],
        skills: [skill],
      });
    } else {
      group.skills.push(skill);
    }
  }
  return groups;
}

/** A Case Study is told in at most this many cards and pages. */
export const maxCaseStudies = 4;

/**
 * The Projects that have a Case Study, in the order Projects are shown.
 * Throws on a Case Study of no Project, on two of one Project, and on more
 * Case Studies than the cap.
 */
export function caseStudyProjects(
  data: CareerData,
  projectIds: string[],
): Project[] {
  for (const id of projectIds) {
    if (!data.projects.some((project) => project.id === id)) {
      throw new Error(`A Case Study names "${id}", which is not a Project`);
    }
    if (projectIds.indexOf(id) !== projectIds.lastIndexOf(id)) {
      throw new Error(`The Project "${id}" has more than one Case Study`);
    }
  }
  if (projectIds.length > maxCaseStudies) {
    throw new Error(
      `There are ${projectIds.length} Case Studies. The cap is ${maxCaseStudies}`,
    );
  }
  return data.projects.filter((project) => projectIds.includes(project.id));
}

/** The Case Study after this one, wrapping around to the first. */
export function nextCaseStudy(projects: Project[], id: string): Project {
  const index = projects.findIndex((project) => project.id === id);
  const next = projects[(index + 1) % projects.length];
  if (index === -1 || next === undefined) {
    throw new Error(`The Project "${id}" has no Case Study`);
  }
  return next;
}

/** What a Case Study's at a glance block shows, all of it Career Data. */
export interface AtAGlance {
  project: Project;
  /** The Position's title and Employer, or that it is a side project. */
  role: string;
  /** The Project's own dates, or else those of its Position. */
  period?: string;
  skills: Skill[];
  /** The headline outcome: the Project's first Achievement. */
  outcome?: Achievement;
}

export function atAGlance(data: CareerData, project: Project): AtAGlance {
  const employer = data.employers.find((item) =>
    item.positions.some((position) => position.id === project.position),
  );
  const position = employer?.positions.find(
    (item) => item.id === project.position,
  );
  const dated = project.start !== undefined ? project : position;
  return {
    project,
    role:
      position === undefined || employer === undefined
        ? "Side project"
        : `${position.title}, ${employer.name}`,
    period:
      dated?.start === undefined
        ? undefined
        : formatPeriod(dated.start, dated.end),
    skills: skillsOf(data, project.skills),
    outcome: project.achievements?.[0],
  };
}
