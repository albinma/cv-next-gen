// What every Agent Surface generator is given (docs/SPEC.md section 4):
// Career Data, the Case Studies and the address of the site. The generators
// are pure functions of it. None of them reads a file or the clock.
//
// The honesty rule: the Agent Surface says only what a human visitor can
// see. So a generator never states a fact the pages do not show, and the
// site check compares the two (checks/site/agent-surface.ts).

import type { CareerData, Employer, Project } from "../career-data/load.ts";

export interface SurfaceCaseStudy {
  project: Project;
  /** The day it was first published, as its frontmatter gives it. */
  published: string;
  /** The MDX source below the frontmatter. */
  body: string;
}

export interface Surface {
  data: CareerData;
  /** In the order Projects are shown. */
  caseStudies: SurfaceCaseStudy[];
  /** The canonical address of the site, with no path. */
  siteUrl: string;
}

/** A path of the site as a full address. */
export function addressOf(surface: Surface, path: string): string {
  return new URL(path, surface.siteUrl).href;
}

/** The Employer a Project was done at, or none for a side project. */
export function employerOf(
  data: CareerData,
  project: Project,
): Employer | undefined {
  return data.employers.find((employer) =>
    employer.positions.some((position) => position.id === project.position),
  );
}
