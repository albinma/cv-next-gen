// The preview image of the main page.
import type { APIRoute } from "astro";
import { loadCareerData } from "../../lib/career-data/load.ts";
import { previewPng } from "../../lib/site/files.ts";
import { mainPreview } from "../case-studies.ts";

export const GET: APIRoute = () =>
  new Response(previewPng(mainPreview(loadCareerData())), {
    headers: { "Content-Type": "image/png" },
  });
