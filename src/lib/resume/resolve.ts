// The resolve step: Career Data and a Selection in, one resolved document
// out (docs/SPEC.md section 6). It is a pure function. It reads no file and
// no clock, so the same input always gives the same document.
//
// It trusts its input: `pnpm career:check` is what proves that a Selection
// is eligible and in order. It still refuses an identifier it cannot find,
// so a bad Selection never renders as a shorter resume.

import { schemaErrors } from "../career-data/schema.ts";
import type {
  Achievement,
  CareerData,
  GenericResumeSelection,
  ResolvedResume,
  ResolvedSkillGroup,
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

/** The selected Skills by category, categories in order of first use. */
function skillGroups(data: CareerData, ids: string[]): ResolvedSkillGroup[] {
  const groups: ResolvedSkillGroup[] = [];
  for (const id of ids) {
    const skill = data.skills.find((item) => item.id === id);
    if (skill === undefined) {
      throw new Error(`The Selection lists "${id}", which is not a Skill`);
    }
    const group = groups.find((item) => item.category === skill.category);
    if (group === undefined) {
      groups.push({ category: skill.category, names: [skill.name] });
    } else {
      group.names.push(skill.name);
    }
  }
  return groups;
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
  const selected = new Map(
    selection.positions.map((position) => [position.id, position]),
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
            return achievement.sentence;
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
    employers,
    skills: skillGroups(data, selection.skills),
    education: data.education.map((entry) => ({
      institution: entry.institution,
      programme: entry.programme,
      start: entry.start,
      ...(entry.end === undefined ? {} : { end: entry.end }),
    })),
  };
  assertResolved(document);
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
