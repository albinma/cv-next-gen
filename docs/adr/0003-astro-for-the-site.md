# Astro for the site, built as pure static output

The site is built with Astro, as static files with no server and no component framework. It is one scrolling page plus at most four Case Study pages, read mostly on a phone by someone who gives it 90 seconds. Astro emits HTML with no client JavaScript unless a page asks for it, optimizes images at build time, and handles Markdown and MDX without extra tooling. The other candidates ship a runtime that this site would have to work to remove.

The choice rests on a constraint the design accepts: motion is the exception, not the rule. Scroll reveals, page transitions and a few showpiece moments are in. Choreography on every element is out.

Astro's content collections are not a reason for the choice. Career Data is validated by its own JSON Schema (see ADR 0002), because the resume renderer reads the same files without the site. The site reads Career Data through a typed loader and never defines a second schema for it. Case Study prose is site content, not Career Data, so it lives in an Astro content collection as one MDX file per Case Study.

## Considered Options

- **SvelteKit**: rejected. It has the best built-in motion primitives, which the motion constraint makes unnecessary, and it always ships a client runtime.
- **Next.js in static export mode**: rejected. Its own documentation rates static export as limited (no default image optimization, no headers or redirects), and a React runtime ships with every page. Its strengths are server features a static site cannot use.
- **Eleventy, Nuxt Content, TanStack Start**: set aside in research, before the decision.

## Consequences

- The build emits a folder of files. There is no hosting adapter, no server endpoint and no on-demand rendering. Anything that needs a server has to justify itself in its own decision.
- Version 1 uses Astro components and CSS only. Client JavaScript is limited to small inline scripts. Adding a component framework as an island needs a decision record that says what it is for.
- If the motion constraint is ever dropped, islands allow a component framework to be added per component without a rewrite.

Research: `docs/research/site-frameworks.md` on the `research/site-frameworks` branch.
