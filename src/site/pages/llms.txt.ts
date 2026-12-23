// /llms.txt: a short orientation and the links an agent needs (docs/SPEC.md
// section 4).
import type { APIRoute } from "astro";
import { llmsTxt } from "../../lib/agent-surface/llms.ts";
import { loadSurface } from "../case-studies.ts";

export const GET: APIRoute = async () =>
  new Response(llmsTxt(await loadSurface()), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
