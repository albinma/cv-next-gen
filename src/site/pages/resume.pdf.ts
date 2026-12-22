// The Generic Resume, rendered into the site output at build time
// (docs/SPEC.md section 6). A build artifact, never committed.
import type { APIRoute } from "astro";
import { genericResumePdf } from "../../lib/site/files.ts";

export const GET: APIRoute = () =>
  new Response(genericResumePdf(), {
    headers: { "Content-Type": "application/pdf" },
  });
