// The one content collection: Case Study prose, one MDX file per Case Study
// at data/case-studies/<Project identifier>.mdx. Career Data is not a
// collection: it has its own JSON Schema and loader (ADR 0003).

import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const caseStudies = defineCollection({
  loader: glob({ pattern: "*.mdx", base: "./data/case-studies" }),
  schema: z.strictObject({
    /** The identifier of the Project the Case Study is about. */
    project: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    /** The day it was first published, typed and never read from a clock. */
    published: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
});

export const collections = { caseStudies };
