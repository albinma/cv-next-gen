// /resume.json: the public Career Data in JSON Resume shape (docs/SPEC.md
// section 4). Generated, never edited by hand.
import type { APIRoute } from "astro";
import { jsonResumeFile } from "../../lib/agent-surface/json-resume.ts";
import { loadSurface } from "../case-studies.ts";

export const GET: APIRoute = async () =>
  new Response(jsonResumeFile(await loadSurface()), {
    headers: { "Content-Type": "application/json" },
  });
