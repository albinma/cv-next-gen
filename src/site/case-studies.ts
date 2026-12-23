// The Case Studies: the prose of the content collection, joined to the
// Projects of Career Data (docs/SPEC.md section 3).

import { getCollection, type CollectionEntry } from "astro:content";
import { loadCareerData } from "../lib/career-data/load.ts";
import type { CareerData, Project } from "../lib/career-data/load.ts";
import type { Surface } from "../lib/agent-surface/surface.ts";
import type { PreviewCard } from "../lib/site/files.ts";
import { atAGlance, caseStudyProjects } from "../lib/site/view.ts";
import { siteUrl } from "./config.ts";

export interface CaseStudy {
  project: Project;
  entry: CollectionEntry<"caseStudies">;
}

/** Career Data and every Case Study, in the order Projects are shown. */
export async function loadSite(): Promise<{
  data: CareerData;
  caseStudies: CaseStudy[];
}> {
  const data = loadCareerData();
  const entries = await getCollection("caseStudies");
  for (const entry of entries) {
    if (entry.id !== entry.data.project) {
      throw new Error(
        `data/case-studies/${entry.id}.mdx must be named after its Project: ${entry.data.project}.mdx`,
      );
    }
  }
  const projects = caseStudyProjects(
    data,
    entries.map((entry) => entry.data.project),
  );
  return {
    data,
    caseStudies: projects.flatMap((project) => {
      const entry = entries.find((item) => item.data.project === project.id);
      return entry === undefined ? [] : [{ project, entry }];
    }),
  };
}

/** What the Agent Surface generators are given (docs/SPEC.md section 4). */
export async function loadSurface(): Promise<Surface> {
  const { data, caseStudies } = await loadSite();
  return {
    data,
    siteUrl,
    caseStudies: caseStudies.map(({ project, entry }) => {
      if (entry.body === undefined) {
        throw new Error(`data/case-studies/${entry.id}.mdx has no prose`);
      }
      return { project, published: entry.data.published, body: entry.body };
    }),
  };
}

/** The site's address as a reader would type it. */
const siteName = new URL(siteUrl).host;

/** The preview image of the main page. */
export function mainPreview(data: CareerData): PreviewCard {
  return {
    title: data.profile.name,
    lines: [data.profile.headline],
    site: siteName,
  };
}

/** The preview image of a Case Study, from its at a glance block. */
export function caseStudyPreview(
  data: CareerData,
  project: Project,
): PreviewCard {
  const glance = atAGlance(data, project);
  return {
    title: project.name,
    lines: [
      glance.role,
      ...(glance.period === undefined ? [] : [glance.period]),
      ...(glance.outcome === undefined ? [] : [glance.outcome.sentence]),
    ],
    site: siteName,
  };
}
