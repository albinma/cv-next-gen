// /resume.json: the public Career Data in JSON Resume shape (docs/SPEC.md
// section 4). It holds everything the pages show and not only the Generic
// Resume's Selection, and it is never edited by hand.
//
// The pinned schema is json-resume.schema.json beside this file: version
// 1.0.0 of https://github.com/jsonresume/resume-schema, unchanged.
//
// The mapping rules. Only fields the pinned schema defines are written.
// What has no field is dropped: the export is lossy on purpose, and
// /llms-full.txt holds the rest.
//
//   basics     name, label (the headline), summary, email (the alias), url
//              (the site) and one profile each for GitHub and LinkedIn.
//              No location: the pages do not show the Profile's. No phone.
//   work       one entry per Position, in the order the pages show them.
//              name, description and url are the Employer's. position is
//              the title, location the place as the pages write it,
//              highlights the Position's own Achievement sentences.
//              Dropped: employment type, work arrangement, Skills.
//   projects   every Project, in the order Projects are shown. keywords are
//              its Skill names and highlights its Achievement sentences.
//              entity is the Employer of one done under a Position, and a
//              side project has none. Dropped: its dates, which the pages
//              show only on a Case Study.
//   skills     one entry per category: name is the category's heading and
//              keywords the Skill names. Dropped: aliases.
//   education  institution, area (the programme, whole), startDate, endDate.
//
// A date is the month as Career Data holds it, and a current Position has
// no endDate (docs/SPEC.md section 11).

import { resumeJsonPath } from "../../site/config.ts";
import { skillGroups, formatPlace, skillsOf } from "../site/view.ts";
import { addressOf, employerOf, type Surface } from "./surface.ts";

/** The address of the pinned schema: version 1.0.0. */
export const jsonResumeSchemaUrl =
  "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json";

/** The part of the JSON Resume shape that the export writes. */
export interface JsonResume {
  $schema: string;
  basics: {
    name: string;
    label: string;
    email: string;
    url: string;
    summary: string;
    profiles: { network: string; url: string }[];
  };
  work: {
    name: string;
    description: string;
    url: string;
    position: string;
    location: string;
    startDate: string;
    endDate?: string;
    highlights?: string[];
  }[];
  education: {
    institution: string;
    area: string;
    startDate: string;
    endDate?: string;
  }[];
  skills: { name: string; keywords: string[] }[];
  projects: {
    name: string;
    description: string;
    url?: string;
    entity?: string;
    keywords?: string[];
    highlights?: string[];
  }[];
  meta: { canonical: string };
}

/** A list as a field, or no field at all when it is empty. */
const listed = <K extends string>(key: K, values: string[]) =>
  (values.length === 0 ? {} : { [key]: values }) as { [P in K]?: string[] };

export function jsonResume(surface: Surface): JsonResume {
  const { data } = surface;
  const { profile } = data;
  return {
    $schema: jsonResumeSchemaUrl,
    basics: {
      name: profile.name,
      label: profile.headline,
      email: profile.contact.email,
      url: addressOf(surface, "/"),
      summary: profile.summary,
      profiles: [
        { network: "GitHub", url: profile.contact.github },
        { network: "LinkedIn", url: profile.contact.linkedin },
      ],
    },
    work: data.employers.flatMap((employer) =>
      employer.positions.map((position) => ({
        name: employer.name,
        description: employer.description,
        url: employer.url,
        position: position.title,
        location: formatPlace(position.location),
        startDate: position.start,
        ...(position.end === undefined ? {} : { endDate: position.end }),
        ...listed(
          "highlights",
          (position.achievements ?? []).map((item) => item.sentence),
        ),
      })),
    ),
    education: data.education.map((entry) => ({
      institution: entry.institution,
      area: entry.programme,
      startDate: entry.start,
      ...(entry.end === undefined ? {} : { endDate: entry.end }),
    })),
    skills: skillGroups(data).map((group) => ({
      name: group.name,
      keywords: group.skills.map((skill) => skill.name),
    })),
    projects: data.projects.map((project) => {
      const employer = employerOf(data, project);
      return {
        name: project.name,
        description: project.description,
        ...(project.url === undefined ? {} : { url: project.url }),
        ...(employer === undefined ? {} : { entity: employer.name }),
        ...listed(
          "keywords",
          skillsOf(data, project.skills).map((skill) => skill.name),
        ),
        ...listed(
          "highlights",
          (project.achievements ?? []).map((item) => item.sentence),
        ),
      };
    }),
    meta: { canonical: addressOf(surface, resumeJsonPath) },
  };
}

/** The export as the bytes of the file. */
export function jsonResumeFile(surface: Surface): string {
  return `${JSON.stringify(jsonResume(surface), null, 2)}\n`;
}
