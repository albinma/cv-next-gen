// The preview image of a Case Study, generated from its at a glance block.
import type { APIRoute, GetStaticPaths } from "astro";
import { previewPng } from "../../../../lib/site/files.ts";
import { caseStudyPreview, loadSite } from "../../../case-studies.ts";

export const getStaticPaths: GetStaticPaths = async () => {
  const { data, caseStudies } = await loadSite();
  return caseStudies.map(({ project }) => ({
    params: { id: project.id },
    props: { card: caseStudyPreview(data, project) },
  }));
};

export const GET: APIRoute = ({ props }) =>
  new Response(previewPng(props.card), {
    headers: { "Content-Type": "image/png" },
  });
