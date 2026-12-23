// What the site is told, as opposed to what it reads from Career Data
// (docs/SPEC.md section 3). This file is plain TypeScript with no import,
// so that the scripts under src/lib/ can read it too.

/** The canonical address of the public site (docs/SPEC.md section 18). */
export const siteUrl = "https://albinma.com";

/** The README of the repo, linked from the footer of every page. */
export const repoReadmeUrl = "https://github.com/albinma/cv-next-gen#readme";

/**
 * The collapse cutoff month. A Position that ended before it collapses to
 * its title and dates. The owner moves it by hand, and moving it is a
 * visual pull request.
 */
export const collapseCutoff = "2020-01";

/**
 * The colour modes the site ships. Each one is screenshotted and checked
 * for accessibility. Whether a second mode ships is the owner's call
 * (docs/SPEC.md section 5): on placeholder tokens both do, so that the
 * gates are proven on both.
 */
export const colourModes = ["light", "dark"] as const;

/** The address of a Case Study page, from the identifier of its Project. */
export function caseStudyPath(projectId: string): string {
  return `/case-studies/${projectId}/`;
}

/** The address of the Generic Resume. */
export const resumePath = "/resume.pdf";

/** The Agent Surface files (docs/SPEC.md section 4). */
export const resumeJsonPath = "/resume.json";
export const llmsPath = "/llms.txt";
export const llmsFullPath = "/llms-full.txt";

/** The address of the preview image of a Case Study page. */
export function caseStudyPreviewPath(projectId: string): string {
  return `${caseStudyPath(projectId)}preview.png`;
}
