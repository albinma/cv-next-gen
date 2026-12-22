// The sitemap: every page on its apex address, with no lastmod, because
// nothing the build emits depends on when it ran (docs/SPEC.md section 11).
import type { APIRoute } from "astro";
import { loadSite } from "../case-studies.ts";
import { caseStudyPath, siteUrl } from "../config.ts";

export const GET: APIRoute = async () => {
  const { caseStudies } = await loadSite();
  const paths = [
    "/",
    ...caseStudies.map(({ project }) => caseStudyPath(project.id)),
  ];
  const urls = paths.map(
    (path) => `  <url><loc>${new URL(path, siteUrl).href}</loc></url>`,
  );
  return new Response(
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls,
      "</urlset>",
      "",
    ].join("\n"),
    { headers: { "Content-Type": "application/xml" } },
  );
};
