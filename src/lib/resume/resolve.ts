// The resolve step: Career Data and a Selection in, one resolved document
// out (docs/SPEC.md section 6). It is a pure function. It reads no file and
// no clock, so the same input always gives the same document.
//
// It trusts its input: `pnpm career:check` is what proves that the Generic
// Resume Selection is eligible and in order, and the Tailoring check is
// what proves that a Tailoring adds no claim. It still refuses an
// identifier it cannot find, so a bad Selection never renders as a shorter
// resume.

import { schemaErrors } from "../career-data/schema.ts";
import type {
  Achievement,
  CareerData,
  GenericResumeSelection,
  ResolvedCoverLetter,
  ResolvedEmployer,
  ResolvedPrivateContact,
  ResolvedProject,
  ResolvedResume,
  ResolvedSkillGroup,
  Tailoring,
} from "../career-data/load.ts";

/** The Achievements a Position can show: its own, and those of its Projects. */
function achievementsOf(
  data: CareerData,
  position: { id: string; achievements?: Achievement[] },
): Map<string, Achievement> {
  const owners = [
    position,
    ...data.projects.filter((project) => project.position === position.id),
  ];
  return new Map(
    owners
      .flatMap((owner) => owner.achievements ?? [])
      .map((achievement) => [achievement.id, achievement]),
  );
}

/** A selected Skill: its identifier, and the alias to show if there is one. */
type SelectedSkill = Tailoring["skills"][number];

/** The selected Skills by category, categories in order of first use. */
function skillGroups(
  data: CareerData,
  entries: SelectedSkill[],
): ResolvedSkillGroup[] {
  const groups: ResolvedSkillGroup[] = [];
  for (const entry of entries) {
    const id = typeof entry === "string" ? entry : entry.id;
    const skill = data.skills.find((item) => item.id === id);
    if (skill === undefined) {
      throw new Error(`The Selection lists "${id}", which is not a Skill`);
    }
    let name = skill.name;
    if (typeof entry !== "string") {
      if (!skill.aliases?.some((alias) => alias === entry.alias)) {
        throw new Error(
          `The Selection shows the Skill "${id}" under an alias it does not have`,
        );
      }
      name = entry.alias;
    }
    const group = groups.find((item) => item.category === skill.category);
    if (group === undefined) {
      groups.push({ category: skill.category, names: [name] });
    } else {
      group.names.push(name);
    }
  }
  return groups;
}

/** The sentence a resume shows for an Achievement. */
type Wording = (achievement: Achievement) => string;

/**
 * The Employers with a selected Position, and those Positions, each with
 * its selected Achievements in the order the Selection gives.
 */
function selectedEmployers(
  data: CareerData,
  positions: { id: string; achievements: string[] }[],
  wording: Wording,
): ResolvedEmployer[] {
  const selected = new Map(
    positions.map((position) => [position.id, position]),
  );
  const found = new Set<string>();

  // Career Data is already in the computed order, newest first, so the
  // order of the Selection's list is never read.
  const employers = data.employers.flatMap((employer) => {
    const positions = employer.positions.flatMap((position) => {
      const choice = selected.get(position.id);
      if (choice === undefined) return [];
      found.add(position.id);
      const available = achievementsOf(data, position);
      return [
        {
          title: position.title,
          start: position.start,
          ...(position.end === undefined ? {} : { end: position.end }),
          location: position.location,
          employmentType: position.employmentType,
          ...(position.workArrangement === undefined
            ? {}
            : { workArrangement: position.workArrangement }),
          achievements: choice.achievements.map((id) => {
            const achievement = available.get(id);
            if (achievement === undefined) {
              throw new Error(
                `The Selection lists "${id}" under the Position "${position.id}", which has no such Achievement`,
              );
            }
            return wording(achievement);
          }),
        },
      ];
    });
    const [first, ...others] = positions;
    return first === undefined
      ? []
      : [
          {
            name: employer.name,
            description: employer.description,
            url: employer.url,
            positions: [first, ...others] satisfies [unknown, ...unknown[]],
          },
        ];
  });

  for (const id of selected.keys()) {
    if (!found.has(id)) {
      throw new Error(`The Selection lists "${id}", which is not a Position`);
    }
  }
  return employers;
}

function education(data: CareerData): ResolvedResume["education"] {
  return data.education.map((entry) => ({
    institution: entry.institution,
    programme: entry.programme,
    start: entry.start,
    ...(entry.end === undefined ? {} : { end: entry.end }),
  }));
}

/**
 * The resolved document of the Generic Resume. `site` is the address of
 * the public site, shown beside the Public Contact Channel.
 */
export function resolveGenericResume(
  data: CareerData,
  selection: GenericResumeSelection,
  site: string,
): ResolvedResume {
  const { profile } = data;
  const document: ResolvedResume = {
    kind: "generic",
    name: profile.name,
    headline: profile.headline,
    summary: profile.summary,
    location: profile.location,
    publicContact: {
      email: profile.contact.email,
      site,
      github: profile.contact.github,
      linkedin: profile.contact.linkedin,
    },
    employers: selectedEmployers(
      data,
      selection.positions,
      (achievement) => achievement.sentence,
    ),
    skills: skillGroups(data, selection.skills),
    education: education(data),
  };
  assertResolved(document);
  return document;
}

/** The Projects section of a Tailored Resume: side projects only. */
function selectedProjects(
  data: CareerData,
  projects: NonNullable<Tailoring["projects"]>,
  wording: Wording,
): ResolvedProject[] {
  return projects.map((choice) => {
    const project = data.projects.find((item) => item.id === choice.id);
    if (project === undefined) {
      throw new Error(
        `The Selection lists "${choice.id}", which is not a Project`,
      );
    }
    if (project.position !== undefined) {
      throw new Error(
        `The Selection lists "${choice.id}" in the Projects section, which holds side projects only`,
      );
    }
    return {
      name: project.name,
      description: project.description,
      ...(project.url === undefined ? {} : { url: project.url }),
      achievements: choice.achievements.map((id) => {
        const achievement = (project.achievements ?? []).find(
          (item) => item.id === id,
        );
        if (achievement === undefined) {
          throw new Error(
            `The Selection lists "${id}" under the Project "${project.id}", which has no such Achievement`,
          );
        }
        return wording(achievement);
      }),
    };
  });
}

/**
 * The resolved document of a Tailored Resume: the Tailoring's Selection,
 * each Achievement in its Rewording when it has one, and the Private
 * Contact Details in place of the alias. Titles, names, dates and
 * Education come from Career Data and from nowhere else.
 */
export function resolveTailoredResume(
  data: CareerData,
  tailoring: Tailoring,
  contact: ResolvedPrivateContact,
  site: string,
): ResolvedResume {
  const rewordings: Record<string, string> = tailoring.rewordings ?? {};
  const wording: Wording = (achievement) =>
    rewordings[achievement.id] ?? achievement.sentence;
  const projects = selectedProjects(data, tailoring.projects ?? [], wording);
  const [first, ...others] = projects;

  const { profile } = data;
  const document: ResolvedResume = {
    kind: "tailored",
    name: profile.name,
    headline: profile.headline,
    summary: tailoring.summary ?? profile.summary,
    location: profile.location,
    publicContact: {
      site,
      github: profile.contact.github,
      linkedin: profile.contact.linkedin,
    },
    contact: { email: contact.email, phone: contact.phone },
    employers: selectedEmployers(data, tailoring.positions, wording),
    ...(first === undefined ? {} : { projects: [first, ...others] }),
    skills: skillGroups(data, tailoring.skills),
    education: education(data),
  };
  assertResolved(document);
  return document;
}

/**
 * The Cover Letter text as paragraphs: a blank line ends one, and the
 * lines of one are joined. The text is plain: nothing in it is markup.
 */
export function paragraphsOf(letter: string): string[] {
  return letter
    .split(/\r?\n\s*\r?\n/)
    .map((paragraph) => paragraph.trim().split(/\s+/).join(" "))
    .filter((paragraph) => paragraph !== "");
}

/**
 * The resolved document of a Cover Letter, or nothing when the Tailoring
 * has no Cover Letter text: no text means no letter and no file. A letter
 * needs its furniture, and this throws when the Tailoring has none.
 */
export function resolveCoverLetter(
  data: CareerData,
  tailoring: Tailoring,
  letter: string,
  contact: ResolvedPrivateContact,
  site: string,
): ResolvedCoverLetter | undefined {
  const [first, ...others] = paragraphsOf(letter);
  if (first === undefined) return undefined;
  const furniture = tailoring.coverLetter;
  if (furniture === undefined) {
    throw new Error(
      "The Tailoring has Cover Letter text but no furniture: add coverLetter, with a greeting and a closing, to the front matter",
    );
  }
  const { profile } = data;
  const document: ResolvedCoverLetter = {
    name: profile.name,
    location: profile.location,
    publicContact: {
      site,
      github: profile.contact.github,
      linkedin: profile.contact.linkedin,
    },
    contact: { email: contact.email, phone: contact.phone },
    greeting: furniture.greeting,
    paragraphs: [first, ...others],
    closing: furniture.closing,
  };
  assertResolvedCoverLetter(document);
  return document;
}

/**
 * Throws unless the document matches the resolved document's schema. The
 * message names fields only, never a value: a document may hold Private
 * Contact Details.
 */
export function assertResolved(document: unknown): void {
  const errors = schemaErrors("resolvedResume", document);
  if (errors.length > 0) {
    throw new Error(
      ["The resolved document is not valid:", ...errors].join("\n  "),
    );
  }
}

/** The same, for the resolved document of a Cover Letter. */
export function assertResolvedCoverLetter(document: unknown): void {
  const errors = schemaErrors("resolvedCoverLetter", document);
  if (errors.length > 0) {
    throw new Error(
      ["The resolved Cover Letter is not valid:", ...errors].join("\n  "),
    );
  }
}
