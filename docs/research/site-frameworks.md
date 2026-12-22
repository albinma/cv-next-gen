# Site frameworks for a content-driven static site

Research for issue #4. Sources checked on 2026-12-18. This file lives on the throwaway branch `research/site-frameworks` and is not meant to be merged.

## Question

Which current frameworks suit a small, content-driven, mostly static site with a distinctive custom design, and what separates the serious candidates?

The site in question: a profile, work history, projects, long-form Case Study pages and a downloadable Generic Resume PDF. Content comes from validated structured files (Career Data). The design is custom, made in Figma and ported to code. The repo is a showcase, so the choice has to survive a skeptical senior reviewer.

## Short answer

Three serious candidates, in this order (a recommendation, not a decision):

1. **Astro 7**. The only candidate where schema-validated content collections, static output and zero client JavaScript are all the built-in default. The framework is designed for exactly this kind of site.
2. **SvelteKit 3 (Svelte 5)**. The best built-in animation and interaction story, and a clean static adapter. It has no first-party content layer, so validation of Career Data would be code the repo owns.
3. **Next.js 16 (static export)**. The largest ecosystem and the default target of the Figma tooling. For a static site it runs in a mode its own docs label "Limited", has no content layer, and always ships a React runtime.

Eleventy, Nuxt and TanStack Start were checked and set aside. Reasons are in the last section.

What separates the top three is where each one puts its effort. Astro spends it on content and static HTML. SvelteKit spends it on the component and motion model. Next.js spends it on server rendering and caching features that a static site cannot use.

## Versions and health

All versions are from the npm registry on 2026-12-18.

| Framework | Latest stable | Published | Node engine | Weekly npm downloads (2026-12-11 to 12-17) |
| --- | --- | --- | --- | --- |
| Astro | 7.5.2 | 2026-12-15 | >= 22.23.4 | 14.2M |
| Next.js | 16.5.3 | 2026-12-17 | >= 20.9.0 | 96.6M |
| SvelteKit | 3.5.3 (Svelte 5.61.1) | 2026-12-14 | >= 22.17 | 5.5M |
| Nuxt | 4.7.1 (Nuxt Content 3.17.0) | 2026-11-30 | ^22.22.3, ^24.15.0 or >= 26 | 3.9M |
| Eleventy | 3.1.8 (4.0.0-alpha.13 on canary) | 2026-11-03 | >= 18 | 0.37M |
| TanStack Start (React) | 1.170.1 | 2026-12-05 | >= 22.12.0 | 18.0M |

Sources: `https://registry.npmjs.org/<package>` and `https://api.npmjs.org/downloads/point/last-week/<package>` for `astro`, `next`, `@sveltejs/kit`, `svelte`, `nuxt`, `@nuxt/content`, `@11ty/eleventy`, `@tanstack/react-start`. Download counts include CI installs and are a weak signal of adoption. They are listed only to show that none of these is abandoned.

Related tooling, same source: Vite 8.4.4, Tailwind CSS 4.3.5.

## Criteria by candidate

### 1. Content collections with schema validation

**Astro.** Built in. Collections are declared in `src/content.config.ts` with `defineCollection()`, a loader and an optional schema. The `glob()` loader reads "directories of Markdown, MDX, Markdoc, JSON, YAML, or TOML files" and `file()` reads a single JSON, YAML or TOML file. Schemas use Zod from `astro/zod`, which "supports all of the features of Zod 4". Astro generates TypeScript types from the schema, emits JSON Schema files for editor support, and supports typed references between collections with `reference()`. If a file violates its schema, "Astro will provide a helpful error". The docs page does not spell out that the build fails, so that behaviour should be confirmed in a prototype. Source: https://docs.astro.build/en/guides/content-collections/

This maps directly onto Career Data: roles, projects and skills as YAML or JSON data collections, Case Studies as a Markdown or MDX collection that references a project entry.

**Next.js.** No content layer. The MDX guide covers `@next/mdx` only, states that it "does **not** support frontmatter by default", and suggests reading directories with Node's `fs` module or `globby` to build an index. Schema validation is not mentioned. Source: https://nextjs.org/docs/app/guides/mdx

So in Next.js the content layer is either hand-written (read files, parse, validate with a schema library, export typed data) or a third-party package. Third-party options exist on npm (`@content-collections/core` 0.15.5, published 2026-12-02, and `velite` 0.4.0, published 2026-06-17). Both are pre-1.0. Their features were not evaluated here.

**SvelteKit.** No content layer in the SvelteKit docs. The FAQ lists ten topics and none covers Markdown or content. Source: https://svelte.dev/docs/kit/faq. As with Next.js, validation would be hand-written or third-party. Not verified: the current state of community Markdown preprocessors for Svelte 5.

**Assessment.** Hand-writing the layer is roughly a hundred lines and is a legitimate choice for structured data (it also makes the same validated data easy to share with the resume renderer, which sits outside the site framework). It is still code to own and test, where Astro provides it, typed, as a documented feature. Note that the resume rendering path may want to read Career Data without going through any site framework, so the schema should probably live in a plain module either way. That is a question for the rendering ticket, not this one.

### 2. Static output

**Astro.** Static is the default. Builds go to `dist/`, and adapters are only discussed for on-demand rendering. Source: https://docs.astro.build/en/guides/deploy/

**Next.js.** Opt in with `output: 'export'`, which writes HTML per route to `out/`. The deploy docs rate static export feature support as "Limited". Unsupported in this mode: redirects, rewrites and headers from config, Proxy, ISR, Server Actions, Draft Mode, intercepting routes, and image optimization with the default loader. Also: "Cache Components and Partial Prefetching are not yet supported with static exports." Sources: https://nextjs.org/docs/app/guides/static-exports and https://nextjs.org/docs/app/getting-started/deploying

Two of those matter here. Image optimization needs a custom loader (the docs example uses a third-party image service), and headers must be set at the host instead of in the app.

**SvelteKit.** `@sveltejs/adapter-static` (4.0.1) will "prerender your entire site as a collection of static files" once `export const prerender = true` is set in the root layout. The `strict` option, on by default, fails the build if any page cannot be prerendered. Source: https://svelte.dev/docs/kit/adapter-static

### 3. Performance defaults

**Astro.** Zero client JavaScript by default. Components render to HTML and CSS, "stripping out all client-side JavaScript automatically", and only components marked with a `client:*` directive hydrate (`client:load`, `client:idle`, `client:visible`). Source: https://docs.astro.build/en/concepts/islands/

Images: built-in `<Image />` and `<Picture />` components, processed with Sharp "at build time for prerendered pages", with automatic `width` and `height` to prevent layout shift and generated `srcset` for responsive layouts. SVG files import as components and are inlined. Source: https://docs.astro.build/en/guides/images/

Fonts: a built-in Fonts API downloads and caches fonts "so they're served from your site", generates optimized fallbacks and supports local font files. The guide does not state whether the API is stable (one helper still carries an `experimental_` prefix), so its status is not verified. Source: https://docs.astro.build/en/guides/fonts/

**SvelteKit.** Hydrates by default, with a small compiled runtime. Per page or site wide, `csr = false` turns hydration off: "Disabling CSR does not ship any JavaScript to the client." The cost is that `<script>` logic in components is dropped and links become full page loads. It is all or nothing per page, where Astro is per component. Source: https://svelte.dev/docs/kit/page-options

Images: `@sveltejs/enhanced-img`, a Vite plugin that generates AVIF or WebP in a `<picture>` at build time. Source: https://svelte.dev/docs/kit/images

**Next.js.** A static export still renders "static HTML for the initial page load and a static payload for client navigation between routes", and the page hydrates as a React app. Source: https://nextjs.org/docs/app/guides/static-exports. There is no documented way to ship a page with no React runtime. As noted above, built-in image optimization is unavailable in this mode without a custom loader.

**Not measured.** No bundle sizes, Lighthouse scores or Core Web Vitals were measured for this ticket, and no vendor benchmark is quoted. A site this small can score well on any of the three. The difference is how much has to be done to get there: nothing in Astro, a page option in SvelteKit, and ongoing attention in Next.js.

### 4. Animation and interaction

**Astro.** Two levels of page transition. Native cross-document view transitions add no JavaScript at page load. The `<ClientRouter />` component adds client-side navigation with `transition:name`, `transition:animate` and `transition:persist` directives, a fallback for browsers without the View Transition API, a route announcer for screen readers, and automatic disabling of all transition animations when reduced motion is requested. Source: https://docs.astro.build/en/guides/view-transitions/

Astro has no animation primitives of its own for in-page motion. The options are CSS, a vanilla JavaScript animation library in a `<script>`, or an island written in React, Preact, Svelte, Vue or Solid (all supported, and they can be mixed on a page). Source: https://docs.astro.build/en/concepts/islands/. So an Astro site can use a Svelte or React component for the one or two places that need rich interaction, and plain HTML everywhere else.

**SvelteKit.** The strongest built-in story. Svelte ships `transition:`, `in:` and `out:` directives, `svelte/easing`, and `svelte/motion` (including a `prefersReducedMotion` helper). Transitions are "driven by the Web Animations API", and custom transitions that return a `css` function can run off the main thread. Source: https://svelte.dev/docs/svelte/transition. For page transitions, the FAQ says "SvelteKit does not have any specific integration with view transitions" and documents a manual approach. Source: https://svelte.dev/docs/kit/faq

**Next.js.** View transitions "work in the App Router with no configuration" through React 19.3's `<ViewTransition>` component, with shared element morphs and typed directional transitions via a `transitionTypes` prop on `<Link>`. Caveat from the same guide: browser back and forward navigation "do not trigger view transition animations". Source: https://nextjs.org/docs/app/guides/view-transitions. In-page motion relies on third-party React animation libraries.

**Libraries.** GSAP is framework agnostic and its standard license covers commercial use with all plugins included. Source: https://gsap.com/standard-license/. Motion's quick start documents a vanilla JavaScript API for HTML, SVG and WebGL. Source: https://motion.dev/docs/quick-start. Its React and Vue packages were not verified from that page.

### 5. Fit with a Figma to code workflow

The Figma MCP server's `get_design_context` tool "describes the design in a format that looks like React and Tailwind" by default. Figma documents this as a reference format: other targets are reached by prompting the agent or through Code Connect. Source: https://developers.figma.com/docs/figma-mcp-server/server-returning-web-code/

The Code Connect page names only React and SwiftUI as examples. Whether Code Connect supports Svelte or Astro components could not be verified from Figma's developer docs. Source: https://developers.figma.com/docs/figma-mcp-server/code-connect-integration/

Consequences:

- **Next.js** takes the output with the least translation (JSX to JSX).
- **Astro** needs a small, mechanical translation. Astro templates are HTML with JSX-like expressions, so the main changes are `className` to `class` and moving state into a script or an island. A React island can take the output as is.
- **SvelteKit** needs the largest translation (JSX to Svelte template syntax and runes).

Tailwind CSS 4.3 has official setup guides for Next.js, SvelteKit and Astro, so Tailwind classes port to all three. Source: https://tailwindcss.com/docs/installation/framework-guides

Since the map says agents do the production work through the Figma MCP, the translation cost is paid by an agent on each port. It is a real but small difference, and it is the one criterion where Next.js leads.

### 6. Deploy targets

All three produce a folder of static files that any static host can serve, which keeps the open hosting decision open.

- **Astro**: 36 deploy guides, including GitHub Pages, Cloudflare, Netlify, Vercel and AWS. Source: https://docs.astro.build/en/guides/deploy/
- **SvelteKit**: the adapter-static page documents GitHub Pages (including a GitHub Actions workflow) and zero-config on Vercel. Source: https://svelte.dev/docs/kit/adapter-static
- **Next.js**: static export deploys to "any web server that can serve HTML/CSS/JS static assets", with an official GitHub Pages template. Beyond static export, the verified adapters are Vercel and Bun, with Cloudflare and Netlify "working on verified adapters". That only matters if the site later needs a server. Source: https://nextjs.org/docs/app/getting-started/deploying

### 7. Maturity and maintenance outlook

**Astro.** The Astro Technology Company joined Cloudflare on 2026-01-16. The announcement states "Astro stays open-source and MIT-licensed", "Astro's open governance and current roadmap remain in place", and "Astro continues to support a wide set of deployment targets, not just Cloudflare". The team works on Astro full time as Cloudflare employees. Source: https://astro.build/blog/joining-cloudflare/

Astro 7 shipped on 2026-06-22 with a Rust compiler, a Rust Markdown processor and Vite 8, and reported build times improved by 15 to 61% in its own testing. Source: https://astro.build/blog/astro-7/. The upgrade guide says "you may not need to make any changes to your project at all", but the new compiler "is also stricter about invalid HTML syntax". Source: https://docs.astro.build/en/guides/upgrade-to/v7/

Policy: semantic versioning, with security fixes for one previous major. Experimental features are exempt from semver. Source: https://docs.astro.build/en/upgrade-astro/

Trade-off: two majors within 2026 (the Cloudflare post describes Astro 6 as "right around the corner" in January, and 7 shipped in June) is a fast pace, and ownership by a hosting vendor is a dependency risk a reviewer may raise. The MIT license and the multi-host commitment are the mitigations on record.

**Next.js.** The most heavily used and the most formally supported. Next.js 16 (released 2025-10-21) is Active LTS, and 15.x gets security releases through 2027-01-31. Source: https://nextjs.org/support-policy. Next.js 17 is announced for early 2027 and removes webpack, and 16 LTS is extended "through late 2028". Source: https://nextjs.org/blog/deprecating-webpack-support-as-nextjs-moves-to-turbopack

The Next.js blog shows a formal security release program since July 2026, with scheduled releases in July, August, September, November and December 2026 and out-of-band updates in September and October. Source: https://nextjs.org/blog. Most of that surface is server-side and a static export has no server at request time, so the exposure is likely lower for this site. That is an inference, not something the advisories were checked for. The cost that does apply is upgrade churn: frequent patch releases that automation has to keep applying.

The 2026 feature work (Cache Components, Instant Navigations, Partial Prefetching, cross-deployment caching, Go route handlers) targets server-rendered apps. The static export page says Cache Components and Partial Prefetching are not supported in export mode. Sources: https://nextjs.org/blog and https://nextjs.org/docs/app/guides/static-exports

**SvelteKit.** SvelteKit 3 shipped on 2026-10-01 after a release candidate in August. Source: https://svelte.dev/blog. It is about eleven weeks old. The migration guide lists breaking changes (config moved into the Vite plugin, `$lib` replaced by a `#lib` alias, `$app/stores` removed) and minimums of Node 22.17, TypeScript 6, Svelte 5.57.1 and Vite 8.0.12. A new project starts on 3 and skips the migration, but tutorials and community packages written for 2 will lag. Source: https://svelte.dev/docs/kit/migrating-to-sveltekit-3

Not verified: who funds the Svelte core team today. No primary source on governance or funding was found on svelte.dev.

## What separates the three

| | Astro 7 | SvelteKit 3 | Next.js 16 (export) |
| --- | --- | --- | --- |
| Validated content collections | Built in, typed | Own code or third party | Own code or third party |
| Static output | Default | Official adapter | Opt-in mode rated "Limited" |
| Client JS by default | None | Hydrates (can disable per page) | React runtime always |
| Image optimization when static | Built in at build time | Official Vite plugin | Needs a custom loader |
| Motion | View transitions built in, in-page via CSS, libraries or islands | Best built-in primitives | React `<ViewTransition>` plus libraries |
| Figma MCP output fit | Small translation, or React islands as is | Largest translation | Direct |
| Backing | Cloudflare (since Jan 2026), MIT | Not verified | Vercel, formal LTS |
| Main risk | Fast major cadence, vendor ownership | 3.0 is new, no content layer | Paying for unused server features |

## Recommendation

This is a recommendation for the decision ticket, not the decision.

**Astro 7, with Tailwind 4, and islands only where a design element needs real interactivity.** Reasons a skeptical reviewer would accept:

- The two hardest requirements, validated structured content and static output, are the framework's documented defaults and need no custom code.
- Zero JavaScript by default means performance is the starting state, not a project.
- It does not close doors: an island can be React (taking Figma MCP output directly) or Svelte (for its motion primitives), per component.

**When SvelteKit would be the better pick.** If the design direction turns out to be motion-heavy across most of every page (not a few set pieces), Svelte's transition and motion primitives would be used everywhere and Astro's island boundary would get in the way. The price is owning the content validation layer.

**When Next.js would be the better pick.** If the site were expected to grow server features (auth, forms with server logic, per-request rendering), or if demonstrating React and Next.js specifically were a goal of the showcase. Neither is in the current scope on the map. On the evidence above, choosing Next.js for a fully static site is the hardest of the three to defend, because the reviewer's first question is why the site carries a React runtime and gives up the framework's main features.

**Questions this research leaves for a prototype or the decision ticket:**

- Confirm that an Astro schema violation fails `astro build` with a non-zero exit code, since the docs only promise "a helpful error".
- Decide whether the Career Data schema lives in the framework's content config or in a plain module shared with the resume renderer.
- Whether the design direction needs rich in-page motion, which is the swing factor between Astro and SvelteKit.

## Considered and set aside

**Eleventy.** Stable is 3.1.8, with 4.0.0 in alpha. The docs site now carries "Build Awesome" branding and links the v4 docs to a different domain, with a crowdfunding banner for "Build Awesome Pro". Source: https://www.11ty.dev/docs/. The project is in the middle of a rename and a major version, it has no built-in schema validation or component model, and it has by far the smallest usage of the set. Credible for a pure HTML site, but a weaker base for a component-driven custom design.

**Nuxt 4 with Nuxt Content 3.** Has real collections with Zod schemas in `content.config.ts`. Source: https://content.nuxt.com/docs/collections/define. Content is stored in a SQL database (SQLite via `better-sqlite3`, `sqlite3` or Node's native module), which adds a native dependency to the build. Source: https://content.nuxt.com/docs/getting-started/installation. `nuxt generate` prerenders through a crawler into `.output/public` and ships a hydration payload. Source: https://nuxt.com/docs/4.x/getting-started/prerendering. What happens on invalid data is not documented on the collections page. It is a sound choice for a Vue team. There is no Vue background in this project to justify it over Astro, which offers the same content model with less machinery.

**TanStack Start.** At 1.170.1, with static prerendering that crawls links. The prerendering guide describes no content layer. Source: https://tanstack.com/start/latest/docs/framework/react/guide/static-prerendering. It is an application framework first, so it has the same gaps as Next.js for this site without the ecosystem advantage.
