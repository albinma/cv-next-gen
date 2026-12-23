// /llms-full.txt: the whole public site as one Markdown document
// (docs/SPEC.md section 4).
import type { APIRoute } from "astro";
import { llmsFullTxt } from "../../lib/agent-surface/llms.ts";
import { loadSurface } from "../case-studies.ts";

export const GET: APIRoute = async () =>
  new Response(llmsFullTxt(await loadSurface()), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
