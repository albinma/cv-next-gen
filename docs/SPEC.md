# Version 1 spec

The document version 1 of the next albinma.com is built from. It states everything decided on [Map: build-ready spec for next-gen albinma.com](https://github.com/albinma/cv-next-gen/issues/1), in the present tense and with no history.

## 0. How to read this

- **Status**: a build input. It is frozen at cutover and never kept up to date after that. From then on the code, the decision records, the runbook and the agent instructions are the truth.
- **Precedence**: this spec outranks every ticket. The decision records in `docs/adr/` stay the authority for reasons, and `GLOSSARY.md` for vocabulary. Closed tickets are history and are not edited to match.
- **Reasons**: each section ends with a "Why" line linking the tickets and decision records that hold the reasoning. The spec restates the decision, never the argument.
- **Vocabulary**: capitalised terms (Career Data, Position, Achievement, Selection, Tailoring, Rewording, Application, Sent Documents, Private Material, Agent Surface, Audit and the rest) are defined in `GLOSSARY.md`. Three glossary changes this spec relies on may still be in open pull requests when it merges: the Agent Surface term, the Audit term, and the Case Study number rule narrowed to the Case Study's own Project. Where `main` lags, this spec is right.
- **Build work** is tracked as GitHub issues. Each issue points into this spec and restates nothing. Creating those issues is the first act of the build effort.
- **Undecided things** are listed in section 22. If building exposes a question that is not there and is not answered here, stop and ask the owner. Do not choose quietly.

## 1. What version 1 is

Four things, built in this one public repo:

1. **The public site** at `https://albinma.com`: profile, work history and projects, with a Case Study for the strongest Projects. It publishes the Generic Resume and an Agent Surface.
2. **This repo as an exhibit** of an agentic development process: the owner decides, agents produce, checks enforce.
3. **The local Tailoring workflow**: a model drafts a Tailoring, a deterministic check gates it, the owner reviews and approves on their own machine.
4. **Private Application tracking**: one private record per Application, with frozen Sent Documents.

### Standing constraints

- **Primary reader**: a hiring manager or senior engineer who gives the site 90 seconds and the repo 5 minutes. Judge every choice by whether that reader would notice it.
- **Rewrite, not migration**: nothing from the old `albinma/cv` codebase is carried over except the content. Nothing changes in the old repo before cutover.
- **No deadline**: sequence for doing it properly.
- **Rendering is a pure function**: the same commit and the pinned toolchain always give the same bytes. No model is in any rendering path, and the Generic Resume has no model anywhere in its path.
- **A model may only draft**: a Tailoring may select, reorder and reword Career Data but never add a claim, and a check enforces that.
- **No model runs on or behind the site.**
- **Running cost stays near zero**: the domain renewal is the only recurring cost. If a free tier is withdrawn or a limit is hit, the answer is to move or adapt, never to start paying a monthly plan.
- **No infrastructure as code tool**: configuration lives in the repo where the platform reads it natively, and the rest is set by hand and recorded in the runbook.
- **Nothing runs on a schedule**: staying current is the Audit, done by hand.
- **The site measures nothing.**

### Out of scope for version 1

- A blog.
- A chatbot or any model on or behind the site.
- WebMCP. Revisit when a stable browser ships it.
- A remote MCP server. It cannot be static.
- Interview pipeline tracking beyond one Application Status.
- Any automation that keeps the codebase current: update bots, a scheduled audit, scheduled workflows.
- Analytics of any kind, and tracked links: no per-Application tagged URL, campaign parameter or tracking link in a Tailored Resume, a Cover Letter or an email.
- A contact form, and send-as for the email alias.
- A private repository, private pull requests or private CI.
- Backup of Private Material. It is the owner's own responsibility and the spec promises nothing.
- Choosing the visual direction, and writing the content. Both are inputs (section 23).

Why: the Notes and Out of scope sections of [the map](https://github.com/albinma/cv-next-gen/issues/1), [Analytics](https://github.com/albinma/cv-next-gen/issues/38), [Agent interface on the site](https://github.com/albinma/cv-next-gen/issues/41), [Automation that keeps the codebase current](https://github.com/albinma/cv-next-gen/issues/34).

## 2. Career Data

Career Data is an own schema, held as YAML under `data/career/`, public, and validated by a JSON Schema.

### Kinds of entry

| Kind | Fields |
| --- | --- |
| **Profile** | name, headline, one summary, location (no finer than city and country), and the Public Contact Channel: the email alias, the GitHub URL and the LinkedIn URL |
| **Employer** | name, one-line description, link. Has one or more Positions |
| **Position** | title, start and end month, location, employment type (`permanent`, `contract`, `part-time`, `co-op`), optional work arrangement (`on-site`, `hybrid`, `remote`), Skill references |
| **Project** | name, one-line description, optional link, optional date range, optional reference to the Position it was done under, Skill references. No Position reference means a side project |
| **Achievement** | one canonical sentence, and its metrics listed beside it as literal strings |
| **Skill** | identifier, display name, one category from a fixed list, optional `aliases` list |
| **Education** | institution, programme, start and end |

- There are no kinds for certifications, awards, publications, volunteering or languages, no self-rated skill levels and no team size field.
- An Achievement belongs to exactly one Position or one Project. A claim that fits both lives on the Project. Achievements are not tagged with Skills.
- Paid work under a title is a Position, never a Project. Client work the owner delivered through their own company, with no title held, is a Project. A promotion starts a new Position at the same Employer.
- One canonical wording per Achievement. There is no alternate wordings field.

### Identifiers

Every entry has a hand-written, readable identifier, unique across Career Data, never renamed and never reused once merged. A check enforces it.

### Hiding and ordering

- Career Data carries no presentation flags and no hidden flag. An entry that should appear nowhere does not belong in Career Data.
- Employers and Positions are ordered by date, newest first, computed. Achievements within an entry, and Projects among themselves, use file order.
- An entry with no Achievements is valid and renders as title and dates only. That every Position has Achievements before launch is a manual cutover condition, not a schema rule.

### Files and validation

- One file per Employer with its Positions and their Achievements nested, one file per Project, and single files for the Profile, Skills and Education.
- The JSON Schemas live in `data/schemas/` and reject unknown fields. Dates are `YYYY-MM`. An absent end date means current.
- The JSON Schema is the only validator. The site reads Career Data through a typed loader, with types generated from the schema, and never defines a second schema for it.

### The Generic Resume Selection

- `data/generic-resume.yaml` lists Position identifiers, each with its ordered Achievement identifiers. It is data, not Career Data.
- Position order is computed by date. The order Positions are listed in carries no meaning, and a check rejects a list that does not match the computed order.
- The Generic Resume shows Employers and full-time Positions only (`permanent` or `contract`), with no Projects section. An Achievement owned by a Project done under a Position is eligible and renders as a flat bullet under that Position, with no Project name. Achievements of side projects are not eligible. A check enforces eligibility.

Why: [Career Data model](https://github.com/albinma/cv-next-gen/issues/11), [Tailoring workflow and the no invented facts check](https://github.com/albinma/cv-next-gen/issues/20), [Public Contact Channel](https://github.com/albinma/cv-next-gen/issues/37), [Agent interface on the site](https://github.com/albinma/cv-next-gen/issues/41), [Which existing career data standards are worth adopting?](https://github.com/albinma/cv-next-gen/issues/7), `docs/adr/0002-own-career-data-schema.md`.

## 3. The site

### Framework

- Astro, as pure static output: no hosting adapter, no server endpoints, no on-demand rendering and no Worker code.
- No component framework in version 1: Astro components and CSS only. Adding a framework as an island needs a decision record.
- Client JavaScript is the exception and is always an external file, never inline (section 11). The budget is 10 KB per page.
- Motion is the exception, not the rule. Scroll reveals, page transitions and a few showpiece moments are in (CSS, View Transitions, at most an island). Choreography on every element is out, and `prefers-reduced-motion` turns motion off.
- Astro is driven through its own CLI. Vite is never called directly, and its settings go under the `vite` key of the Astro configuration.

### Page inventory

| Address | What |
| --- | --- |
| `/` | The main page, with section anchors |
| `/case-studies/<project identifier>/` | One page per Case Study |
| 404 | A real 404 page with a link home |
| `/resume.pdf` | The Generic Resume, a build artifact |
| `/resume.json`, `/llms.txt`, `/llms-full.txt` | The Agent Surface files (section 4) |
| `/robots.txt` | Committed, allows everything, names the sitemap |
| The sitemap | Apex addresses only, no `lastmod` |

There is no HTML resume page, no Skills page and no colophon page.

Every page has its own title, description, preview image and a canonical link on the apex address. A Case Study's title and description derive from its Project, and its preview image is generated from its at a glance block.

### The main page, in order

1. **Hero**: name, headline, a two or three sentence summary.
2. **Featured Case Study cards**. The section works with 1 to 4 cards.
3. **Work**: Employers and Positions, newest first.
4. **Projects**: side projects only, as cards (name, one-line description, Skills, Achievements, link if any).
5. **Skills**: one compact grouped list. Skills also show as tags on Positions and Projects. No levels.
6. **Education**, when Career Data has an Education entry. With none, the section and its header link are left out.
7. **Contact footer**, using the Public Contact Channel.

- A pinned header carries the section anchors and the Generic Resume PDF. On small screens it collapses to the name plus the resume link. Case Study pages use the same header.
- A footer line links the repo README. The site also links the agent files. Where that link sits is a design decision.
- The section identifiers `work`, `projects` and `contact` are stable, so old anchor links still land. Every Position and Project has an anchor equal to its Career Data identifier.
- Designed mobile-first, with no horizontal scroll down to a 320px viewport.

### How Work shows Career Data

- The site shows all of Career Data. Everything is in the served HTML.
- A Position shows its Achievements in full if it is current or ended on or after one committed cutoff month, held in `src/site/config.ts`. Older Positions collapse to Employer, title and dates behind a native disclosure element, with no JavaScript. The owner moves the cutoff by hand, and moving it is a visual pull request.
- A current Position renders the literal word "Present".
- A Project done under a Position appears under that Position as a named sub-group with its own Achievements, and links its Case Study if it has one. It does not also appear in the Projects section.
- A Project with a Case Study appears twice on purpose: as a featured card, and in its normal place.

### The 90 second path

The primary action is opening one Case Study. The Generic Resume PDF is second, one click away on every page. Contact is third.

### Case Studies

A Project qualifies only if all four hold: the owner made the key decisions, it has at least one outcome with a number or a hard before and after, it can be told publicly, and it shows a different strength from the Case Studies already chosen. At most one Case Study is a side project. The target is three, the cap is four, and version 1 can launch with one.

Initial selection, changeable by pull request:

- **Wrench Pad** (side project): one person taking a product from idea to the App Store, as a mobile app, API, web site and infrastructure. How the work was run with coding agents is the spine of the story, and its decisions section. It links the live product and does not depend on the source repo being public.
- **TouchBistro legacy modernization**: leading a migration of production systems, with the CI/CD work as one of its decisions.
- **Hallcon B2B order infrastructure**: architecture designed from the ground up. The message queue rollout at the same Employer was built for this system, so the two are one Project and one Case Study.
- The fourth slot is empty at launch. It is reserved for the Hallcon vehicle route detection work, if the owner can reconstruct the story and stand behind its outcome.

The fixed skeleton, in order:

1. At a glance: role, dates, Skills, headline outcome. Read from Career Data by a component, never retyped.
2. Context: what it was and for whom.
3. The problem.
4. The owner's role.
5. Constraints.
6. The two or three decisions that mattered, with their trade-offs.
7. Outcome.
8. What the owner would do differently.

- 600 to 900 words, with at least one diagram. Diagrams are committed as SVG with text kept as text: no outlined paths and no raster images of text.
- A gate holds every Case Study to the sections, the length and the diagram (section 14).
- Prose is one MDX file per Case Study at `data/case-studies/<slug>.mdx`, loaded as an Astro content collection. The frontmatter holds the Project identifier and the first publish date, validated by the collection's own schema.
- Case Study prose is outside Career Data. A Tailoring can never draw a claim from it.
- Every quantity a reader can see must already exist as a metric of an Achievement of the Case Study's own Project (section 14).
- Navigation: the pinned header, and a footer link to the next Case Study, wrapping around. No sidebar and no table of contents.

Why: [Site structure and which projects get a Case Study](https://github.com/albinma/cv-next-gen/issues/12), [Site framework](https://github.com/albinma/cv-next-gen/issues/15), [Which site frameworks suit a content-driven static site today?](https://github.com/albinma/cv-next-gen/issues/4), [Quality gates and which of them block a merge](https://github.com/albinma/cv-next-gen/issues/33), [Build determinism: time, content security policy and fonts](https://github.com/albinma/cv-next-gen/issues/47), [Cutover from the old site](https://github.com/albinma/cv-next-gen/issues/39), `docs/adr/0003-astro-for-the-site.md`.

## 4. The Agent Surface

Static files and markup that let a visitor's own AI agent read everything the pages show. The use case is a recruiter who asks their assistant about the person at `albinma.com`. All of it is generated at build time from Career Data and the Case Study content.

- **Semantic HTML is the primary surface.** Every fact is in the served markup with no JavaScript needed.
- **JSON-LD**: a `ProfilePage` with a `Person` on the main page, and an `Article` with the owner as author on each Case Study page. The `Article` date is the first publish date from the frontmatter.
- **`/resume.json`**: the full public Career Data in JSON Resume shape, meaning everything the site shows and not only the Generic Resume's Selection. Contact is the Public Contact Channel. It is lossy on purpose, never edited by hand, and targets one JSON Resume schema version pinned in the repo.
- **`/llms-full.txt`**: one Markdown document holding the whole public site: profile, Work with every Achievement, side projects, Skills, Education, every Case Study in full, the Public Contact Channel and a link to the Generic Resume PDF.
- **`/llms.txt`**: a short neutral orientation, then links to the two files above, the PDF and each Case Study page.
- The main page advertises `/resume.json` and `/llms-full.txt` with `rel="alternate"` links.

**Honesty rule**: the Agent Surface says only what a human visitor can see. No claim that is absent from the pages, no instruction aimed at a model, no hidden text. The orientation paragraph in `/llms.txt` is the one allowance, and it states only who the site is about and which files exist.

**Who may read it**: search crawlers and user-triggered agents are allowed. Training crawlers are not. The repo's `robots.txt` allows everything and names the sitemap, and Cloudflare prepends the training disallow to it (section 16). None of this stops a bot that lies about what it is, so the protection is what the site publishes: location no finer than city and country, and minimal PDF metadata (section 6).

Why: [Agent interface on the site](https://github.com/albinma/cv-next-gen/issues/41), [What can a static site offer an AI agent, and where does WebMCP stand?](https://github.com/albinma/cv-next-gen/issues/40), [Public Contact Channel](https://github.com/albinma/cv-next-gen/issues/37).

## 5. Design, tokens and fonts

### Sources of truth

- **Figma** owns layout, composition and component design. Every taste call is made there, by the owner.
- **The repo** owns token values: one DTCG JSON file, `src/design/tokens.json`, with two layers (raw values, and semantic names with a mode dimension). It is built for light and dark even if one mode ships. Whether a second mode ships is a taste call.
- Values are exported from Figma once, when the direction is chosen. After that a change lands in the repo first and an agent pushes it into Figma variables.

### Styling

- Plain CSS. `pnpm tokens` turns the token file into custom properties at `src/site/styles/tokens.css`, and into a JSON file the Typst templates read. Components use scoped Astro styles.
- No Tailwind, no Style Dictionary, no stylelint and no Code Connect.
- Figma MCP output is a reference only and is never pasted. An agent reads the design context and writes an Astro component: semantic HTML, scoped styles, every colour, size and space a token. A lint check fails on a raw colour or size value in a component.
- A Figma component and its Astro component share a name. Agents look for an existing component before making one.
- If the design has a manual colour mode switch, its script is a small external file loaded in the head.

### Who does which step

1. Owner: picks the direction and designs the key frames (hero, one Case Study, the resume).
2. Agent: exports the chosen values to the token file, then builds the components, variants and remaining frames in Figma.
3. Owner: approves the Figma result before any code is written from it.
4. Agent: builds Astro components from approved frames, in pull requests with a preview and screenshots.
5. Owner: reviews and merges. A pull request that touches components, styles or tokens never auto-merges.

### Drift

- **Tokens**: the repo wins by definition, so drift means Figma is stale. Pushing the token file into Figma is a checklist step in the pull request that changes it. The Audit compares the two.
- **Visuals**: the raw value lint, and committed page screenshots diffed in pull requests. There is no pixel comparison against Figma frames.

### The two Figma files

- **Working File**: private, where design happens.
- **Showcase File**: public by view link, linked from the README with a last updated date. Four pages: tokens, components with variants, final site frames at mobile and desktop, and the resume layout. No exploration and no rejected directions. An agent rebuilds it from the Working File at launch and whenever a pull request changes tokens or components. It is never edited directly.
- Neither file ever holds Private Contact Details. Both use placeholders.
- The resume layout is designed in the Working File as a static reference that shares the tokens. The Typst template is built by hand to match, with no MCP round trip.
- The workflow relies on the paid Figma seat the owner already holds.

### Fonts

- Only fonts whose licence allows redistribution, because the files are committed to this public repo.
- **The desktop files are the source.** The upstream TTF or OTF files are committed unmodified at `src/design/fonts/<family>/`, beside their licence. Typst reads them directly.
- **Static instances only**, one file per weight and style the design uses. A later pull request can lift this by showing a variable file renders identically across platforms.
- **The site's WOFF2 files are derived and committed** at `src/site/public/fonts/`. `pnpm fonts` subsets them with `subset-font` from the desktop files, against the fixed character list in `src/design/charset.txt`. CI reruns the script and fails if the committed files differ.
- A check fails if text on the built site uses a character outside the character list, so a browser never falls back to a system font. A check fails if a TTF or OTF file reaches the build output.

Why: [Design workflow and the public Figma file](https://github.com/albinma/cv-next-gen/issues/17), [What does a Figma to code workflow through the Figma MCP support?](https://github.com/albinma/cv-next-gen/issues/6), [Build determinism: time, content security policy and fonts](https://github.com/albinma/cv-next-gen/issues/47), [Toolchain, repo layout and licence](https://github.com/albinma/cv-next-gen/issues/48), [Visual design direction](https://github.com/albinma/cv-next-gen/issues/13), `docs/adr/0004-the-repo-owns-token-values.md`.

## 6. Resume rendering

Typst renders every resume and Cover Letter, from one resolved JSON document, as a pure function.

### Shape

- **Resolve step**: TypeScript in `src/lib/`. It takes Career Data and a Selection (plus Rewordings and contact details for a Tailored Resume) and emits one fully resolved JSON document with its own JSON Schema.
- **Templates**: hand-built Typst templates in `src/resume/`. A template reads only the resolved document and the token JSON, and holds no rules about selection, eligibility or privacy. The Generic Resume and a Tailored Resume use the same template.
- **Cover Letter**: same renderer, tokens and fonts, a second template and its own resolved document. No letter text means no file.
- The resume uses one light print theme.

### Two commands

- `pnpm resume` renders the Generic Resume. It accepts no contact input of any kind. The Public Contact Channel it shows is read from the Profile, which is Career Data and not contact input.
- `pnpm app render` renders a Tailored Resume and Cover Letter and requires the contact file (section 7).

### What each document shows at the top of page one

| Document | Contact shown |
| --- | --- |
| Generic Resume | the alias, `albinma.com`, GitHub and LinkedIn |
| Tailored Resume and Cover Letter | Private Contact Details in place of the alias. The site URL and the profile links stay |

Contact details sit in the body at the top of page one, never in a PDF header or footer.

### Guards on Private Contact Details

- The Generic Resume's resolved document schema rejects a contact block.
- The renderer refuses to write a document that carries contact details anywhere outside `private/`.
- Both are tested in CI with fake details.

### Determinism

- Typst is pinned in `mise.toml`. CI installs exactly that version and the local command refuses any other.
- Rendering ignores system and embedded fonts, the template turns font fallback off, and a check fails if a PDF embeds a font outside the committed set.
- The PDF creation timestamp is the committer time of the commit being rendered, in UTC, passed to Typst explicitly. A draft render on a dirty tree gets the time of `HEAD`.
- CI renders the Generic Resume twice and compares hashes, then compares fresh page PNGs with the committed ones exactly.
- A Typst version bump changes the bytes, so it is a pull request that regenerates the snapshots.
- Byte-identical output is confirmed on macOS and Linux only. Windows is untested. The committed snapshots are regenerated and compared on Linux in CI, so a render that differs on Windows is a known gap, not a bug in the change being made.

### Review gate

- Page PNG snapshots of the Generic Resume are committed in `tests/snapshots/`, at a fixed resolution, and regenerated natively (no container) by `pnpm resume:snapshots`. GitHub's image diff is the visual diff.
- CI fails if the committed snapshots are stale. A pull request that changes them never auto-merges.
- The PDF is a build output, rendered into the site output at build time and never committed.

### Limits and output

- Two pages at most for any resume and one for a Cover Letter. The render fails beyond that. The caps are spec values, changed by pull request.
- PDFs are tagged. Metadata is the owner's name, a title, the fixed timestamp and whatever Typst writes as producer. A gate asserts exactly that set.

Why: [Resume rendering pipeline](https://github.com/albinma/cv-next-gen/issues/19), [How can a resume PDF be rendered deterministically in CI?](https://github.com/albinma/cv-next-gen/issues/5), [Public Contact Channel](https://github.com/albinma/cv-next-gen/issues/37), [Build determinism: time, content security policy and fonts](https://github.com/albinma/cv-next-gen/issues/47), `docs/adr/0005-typst-renders-the-resume.md`.

## 7. Private Material

- Private Material lives in one gitignored directory, `private/`, in this repo's working tree, on the owner's machine only. It holds the raw career material, the contact file and every Application folder.
- **Private Contact Details** are one plain file in `private/`, used identically for every Application, with no variants and no secret store.
- **Leak guards**:
  - A pre-commit hook and a CI check fail if any path under `private/` is tracked.
  - The pre-commit hook fails if staged content contains the values in the contact file. This scan is local only.
  - A CI gate scans the built output, the Agent Surface files included, for anything outside public Career Data.
- **Main checkout only**: agent worktrees do not receive ignored files, so any work that touches Private Material runs in the main checkout.
- CI only ever renders the Generic Resume. Real Tailorings never reach CI.
- This tracker and every pull request are public and never hold Private Material. See `docs/agents/issue-tracker.md`.
- Accepted risks: the ignore rule plus the guards is the only barrier between Private Material and a public repo, and with no backup a disk failure loses every Sent Document.

Why: [Where Private Material lives](https://github.com/albinma/cv-next-gen/issues/18), [How can Private Material live beside a public repo with its own pull requests and CI?](https://github.com/albinma/cv-next-gen/issues/8), [Gather raw career material in one private place](https://github.com/albinma/cv-next-gen/issues/2), [Assemble the final spec](https://github.com/albinma/cv-next-gen/issues/44).

## 8. Tailoring

A repo skill drafts the Tailoring, a deterministic check gates it, and the owner's side-by-side review covers what code cannot prove.

### Drafting

- The drafter is the skill at `.agents/skills/tailoring/`, run in any Supported Agent in the main checkout. No model API call and no key. The prompt is public.
- It reads exactly two things: Career Data and the saved Job Posting. It never reads raw career material or Case Study prose. It refuses to run on an empty posting.
- It reports a **gap list** in chat: posting requirements with no supporting Achievement or Skill. The list is not stored. A real gap is closed by a pull request to Career Data, then a redraft. That is the only way a new claim enters.

### What a Tailoring may touch

- **Reworded**: Achievement sentences and the profile summary.
- **Selected and reordered**: Achievements within an entry, side projects within the Projects section, and Skills from the controlled vocabulary.
- **Frozen**: Position titles, Employer names, dates, locations, Education and the owner's name. There is no headline override.
- Employers and Positions stay newest first, computed from dates. Any Position may be omitted.
- A Rewording maps exactly one Achievement identifier to exactly one sentence, rendered under its owner. No merging, splitting or moving.
- A Tailored Resume may include a Position of any employment type and an optional Projects section holding side projects only. A Project done under a Position renders under that Position.
- A Skill's alias may be used wherever the Skill is allowed, and the Skills section may show an alias in place of the display name.

### The Tailoring file

One markdown file per Application, `tailoring.md`.

- **Front matter (YAML)**: the Selection (the Generic Resume's shape, plus Projects), a map of Achievement identifier to Rewording, the summary text, the Skills list, and the Cover Letter furniture.
- **Body**: the Cover Letter text. An empty body means no letter and no file.
- An Achievement with no Rewording renders its canonical sentence.
- A Cover Letter's date, if the letter shows one, is typed in the front matter and never read from the clock. The render fails if the template needs it and it is missing.

### The check

Plain code with fixed rules, in `checks/`, run as `pnpm app check`. It is the only gate. No model passes or fails anything, and there is no model critic.

| Rule | What fails |
| --- | --- |
| Identifiers | an identifier that does not exist in Career Data |
| Position order | a Selection whose Position list does not match the computed order |
| Metrics | a reworded Achievement missing any metric string listed on that Achievement, verbatim |
| Quantities | any other quantity in a reworded Achievement that is not in the canonical sentence |
| Skills | a Skill named in a reworded Achievement that is neither in the canonical sentence nor referenced by the owning Position or Project |
| Names | any other capitalised word after the first word that is neither in the canonical sentence nor the name of the owning Employer or Project |
| Summary | a number that is not a listed metric of an Achievement in this Selection, except years of experience, at most the value computed from Position dates and written as "N years" or "N+ years". A name that is not an Employer, Project, Position title, Skill or alias in Career Data, nor a word of the canonical summary. The pronoun "I" is not a name |
| Cover Letter body | the summary's number rule only. Names are not checked, and the furniture fields are exempt |

- A quantity is any digit token or a word from a fixed list: two through twelve, dozen, hundred, thousand, million, billion, half, double, triple, quadruple, percent, their inflected and multiplier forms (doubled, halving, hundreds, tenfold), twice and thrice. The list lives in the repo, with every form written out, and changes by pull request.
- In the summary a name is a capitalised word that does not start a sentence. The first word of each sentence is not read as a name, as with the first word of a reworded Achievement, and the owner's review covers it.
- Years of experience are the months that at least one Position covers, in whole years: a gap between Positions does not count, and a month two Positions share counts once. A current Position runs to the month the check is run in. The command reads that month once and passes it in, and the rules never read the clock.
- Known limits, accepted: the check cannot tell whether a Rewording kept the meaning, and a lowercase tech term outside the Skill vocabulary passes. The owner's review covers both.
- Tested in CI against fake Career Data and fake Tailorings: one clean pass and at least one failing case per rule. A rule with no failing fixture fails CI.

### From draft to approval

1. The owner scaffolds the Application and pastes the Job Posting (section 9).
2. The draft skill writes the Tailoring, runs the render and fixes its own failures (check violations, page cap) for up to three attempts. If it still fails, it stops and shows the failures. It never weakens a rule or edits Career Data to pass.
3. `pnpm app render` runs the check first and refuses to write a PDF on failure. There is no flag to skip it. On success it writes the PDFs into `out/` with a **review report**: each Rewording next to its canonical sentence, the summary, every omitted Position, any resulting gap over six months, and the check result. Omissions and gaps are reported, not failed.
4. The owner edits the Tailoring by hand or through the agent, and renders again. Every render reruns the check.
5. Approval is a separate explicit command (section 9). The draft skill can never invoke it.

Why: [Tailoring workflow and the no invented facts check](https://github.com/albinma/cv-next-gen/issues/20), [Assemble the final spec](https://github.com/albinma/cv-next-gen/issues/44), `docs/adr/0006-a-deterministic-check-gates-a-tailoring.md`.

## 9. Applications and Sent Documents

### The Application

- An Application exists from the moment its Job Posting is saved, before anything is drafted.
- **Application Status** is one of `drafting`, `applied`, `interviewing`, `rejected`, `offer`, `withdrawn`. `withdrawn` covers an abandoned draft as well as pulling out later. An Application that never gets an answer stays `applied`. There is no accepted or declined status.
- Every Application has a Tailoring. There is no path that adds Private Contact Details to the Generic Resume. An application with no tailoring effort is a Tailoring whose Selection copies the Generic Resume's and has no Rewordings.

### Folder and record

`private/applications/<YYYY-MM-DD>-<company-slug>-<role-slug>/`, where the date is the day the folder was created. It is an identifier, not the date applied.

```
application.yaml     the record
posting.md           the Job Posting, with the original link in front matter
tailoring.md         the Tailoring
out/                 working renders and the review report, overwritten on each render
sent/                Sent Documents, present only after approval
```

- `application.yaml` holds company, role, posting link, status, date applied, an optional source (where the lead came from) and free-text notes. It is validated by a JSON Schema in the public repo.
- There is no central log file. The record in each folder is the only copy of the status.
- **`pnpm app new`** takes company, role and posting link and creates the folder with status `drafting` and an empty `posting.md`. The owner pastes the posting text. Nothing is scraped.
- **Status changes**: the owner edits `application.yaml` by hand. There is no status command, no transition rule and no history. The only automated change is the one `approve` makes.
- **`pnpm app list`** reads every folder and prints a table, newest first: company, role, status, date applied, days since. Nothing is stored for it. It validates every record against the schema, hashes every `sent/` folder against its manifest and flags a mismatch or a missing file. It reports and never repairs.

### Approval

A working render into `out/` is allowed on a dirty working tree and on any branch.

`pnpm app approve` refuses unless all of these hold:

- the status is `drafting`;
- tracked files are clean (`private/` is ignored, so it does not count);
- `HEAD` is an ancestor of `origin/main`, so Sent Documents only claim what is in merged Career Data and the recorded commit cannot disappear with a deleted branch;
- `sent/` does not exist.

It is a plain command line program that asks the owner to type the company name to confirm. The draft skill's instructions forbid calling it, and the typed confirmation is the control that backs that up.

It renders from scratch, check included, and never copies from `out/`. It writes into `sent/`, marks the files read-only, and sets the status to `applied` with today's date. A flag overrides the date. There is no command to undo an approval. Documents approved but never sent are removed by deleting `sent/` by hand.

### Sent Documents

`sent/` is self-contained and holds:

- `<Owner Name> - Resume.pdf`, and `<Owner Name> - Cover Letter.pdf` if there is a letter. The file names carry no company name.
- a copy of `tailoring.md`, a copy of `posting.md`, and the resolved JSON documents as rendered;
- `manifest.yaml`: the Career Data commit, the Typst version, the approval time, and a SHA-256 hash of every file in the folder.

The commit is recorded in the manifest only, never inside a PDF. A PDF is traced back by its hash. An Application has at most one set of Sent Documents. A real second send for the same role is a new Application folder, with a note pointing at the first.

The scaffold, list and `approve` commands are tested in CI against a fake private directory, including each refusal of `approve` and the hash mismatch report.

Why: [Application record and approval flow](https://github.com/albinma/cv-next-gen/issues/21).

## 10. The Public Contact Channel

- `hello@albinma.com`, shown as a plain `mailto:` link, is the primary channel. It is used for the site and the Generic Resume only, so it can be rotated if it is burned.
- GitHub and LinkedIn are the only profile links.
- All three are fields on the Profile in Career Data.
- **Site**: the alias, GitHub and LinkedIn are in the footer of the main page and reachable from every Case Study page. The rest of placement is design. No phone number, ever.
- **No obfuscation.** The address is in a public repo and a public PDF. The defence is a single-purpose alias and the inbox's spam filter.
- **Forwarding**: Cloudflare Email Routing forwards the alias to the owner's personal inbox. The destination is entered by hand in the dashboard and is never written in this repo, the runbook or the Figma files. The runbook calls it "the owner's personal inbox". The catch-all stays disabled.
- Email Routing only receives, so a reply goes out from the owner's personal address. That is a deliberate disclosure by the owner to a person they chose to answer.

Why: [Public Contact Channel](https://github.com/albinma/cv-next-gen/issues/37).

## 11. Build determinism

The build is a pure function of the commit: nothing reads the clock, nothing is inline, and the font files have one source (section 5).

### Time

- Nothing the build emits depends on when it ran: no computed durations, no count of years of experience, no copyright year, no "last updated" and no sitemap `lastmod`.
- A current Position has no end date in `/resume.json` and the structured data.
- A lint rule (`no-restricted-syntax`) bans `Date.now()` and `new Date()` without arguments in the site, the resolve step and the Agent Surface code. Logic that depends on a date takes the date as an argument.

### Content security policy

- The site ships no inline script, no `<style>` element, no `style` attribute and no `data:` URI. Astro is set to never inline stylesheets or assets, and its own policy feature (`security.csp`) stays off. A JSON-LD block is data and is allowed.
- The whole policy is one static string in the hand-kept `src/site/public/_headers`. There is no meta tag, nothing is generated and there is no reporting endpoint:

  ```
  default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'; upgrade-insecure-requests
  ```

- The rest of the header set: HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a deny-all `Permissions-Policy`, and `Cross-Origin-Opener-Policy: same-origin`.
- `_headers` also carries the host-scoped `noindex` rules for preview addresses and, until cutover, for the temporary hostname.

### The edge serves the bytes that were built

Email Address Obfuscation, Rocket Loader and the automatic Web Analytics snippet are off on the zone (section 16). The post-deploy smoke check fails if the served main page differs from the built file.

Why: [Build determinism: time, content security policy and fonts](https://github.com/albinma/cv-next-gen/issues/47), [Quality gates and which of them block a merge](https://github.com/albinma/cv-next-gen/issues/33).

## 12. Toolchain, layout, commands and licence

### Toolchain

- **pnpm**, one package, no workspace.
- **`mise.toml` is the one pin file.** It pins Node, pnpm, Typst, arbitre and zizmor, and is used on the owner's machine and in CI through the mise action pinned by commit. `packageManager` in `package.json` is a mirror only if pnpm needs it.
- **Node 26, pinned exactly.** Scripts are TypeScript files run directly by Node's built-in type stripping, with `erasableSyntaxOnly` set in `tsconfig.json`. No `tsx`, no `ts-node`, no compile step for scripts, no Bun.
- **Lint and format**: ESLint (flat configuration, typescript-eslint, eslint-plugin-astro) and Prettier with the Astro plugin. Types: `astro check`. Not Biome.
- **Tests**: Vitest and Playwright (Chromium only).
- **Hooks**: lefthook, as a development dependency, installed by a root `prepare` script. Two hooks only: `commit-msg` (commitlint) and `pre-commit` (the two leak guards of section 7). No lint or format on commit.
- **Commit messages**: commitlint with `commitlint.config.js` at the root. CI runs it on the pull request title and on each commit. One custom rule: only the first letter of the subject must be lowercase, so glossary terms keep their capitals. The existing `.githooks/` and `scripts/` are deleted, and `core.hooksPath` is unset on existing clones (a runbook line).
- **Fonts**: `subset-font`. The repo needs no Python.
- **Deploy**: Wrangler, through the lockfile.
- **Platforms**: the repo is developed and run on Windows, Linux and macOS, and Windows means native Windows, not WSL. This is a guideline that CI does not prove: CI runs on Linux only. No package script calls a shell. Scripts build paths with `node:path`. The repo holds no symlinks. A `.gitattributes` file keeps line endings as LF on every platform.

### Layout

```
data/
  career/                  Career Data YAML
  case-studies/<slug>.mdx  Case Study prose
  generic-resume.yaml      the Generic Resume Selection
  schemas/                 JSON Schemas
src/
  site/                    Astro source directory: pages, components, layouts,
                           styles, config.ts, content.config.ts
  site/public/             Astro public directory: _headers, robots.txt,
                           fonts/ (the derived WOFF2 files)
  resume/                  Typst templates
  design/tokens.json       the token file
  design/fonts/<family>/   desktop font files beside their licence
  design/charset.txt       the character list
  lib/                     the resolve step, the Application and Tailoring
                           commands, the Agent Surface generators, the token
                           and font scripts, unit tests beside each
checks/
  <check>/                 one folder per check, with its fixtures inside
  budgets.json             the budget file
  ruleset.json             the ruleset file
tests/
  browser/                 the browser suite
  screenshots/             committed site screenshots
  snapshots/               committed resume page snapshots
docs/                      SPEC.md, RUNBOOK.md, adr/, agents/, research/
.agents/skills/            every skill: the Tailoring skill and the vendored
                           skills, one flat folder each
.claude/skills/            a generated copy of .agents/skills/, never
                           edited by hand
.github/merge-policy.yml   the merge policy itself
private/                   gitignored
```

At the root: `LICENSE`, `README.md`, `GLOSSARY.md`, `AGENTS.md`, `.gitattributes`, `mise.toml`, `lefthook.yml`, `package.json`, the lockfile and the tool configuration files.

- Roots are named by function: `data/` is what the owner claims, `src/` is what gets built, `checks/` is code that says no, `tests/` holds the suites and every committed generated artifact that CI compares.
- Every check the repo implements itself lives in `checks/`, including the ones that never run in CI on real input, such as the Tailoring check.
- A folder with its own rules for agents may carry its own `AGENTS.md`. `data/` is the first candidate.
- No `CLAUDE.md` and no `GEMINI.md` is committed anywhere. Either one makes its agent stop reading `AGENTS.md`, so a check fails on both.

### Commands

Every command is a package script, so `pnpm <name>` is the whole interface.

| Role | Command |
| --- | --- |
| Site | `dev`, `build`, `preview` |
| Scaffold an Application | `app new` |
| List Applications | `app list` |
| Render a draft Tailored Resume and Cover Letter | `app render` |
| The Tailoring check | `app check` |
| Approve and freeze the Sent Documents | `app approve` |
| Render the Generic Resume | `resume` |
| Regenerate resume page snapshots | `resume:snapshots` |
| Regenerate site screenshots in the pinned container | `screenshots` |
| Token script | `tokens` |
| Font script | `fonts` |
| Quality | `lint`, `format`, `typecheck`, `test`, `test:browser` |
| Everything the aggregate check runs, locally | `verify` |

`dev`, `build`, `preview` and `typecheck` wrap the Astro CLI. `test:browser` runs against local Wrangler, not `astro preview`, because only Wrangler reads `_headers`.

### Licence

- **Code: MIT.**
- **Content: all rights reserved**, stated explicitly. That is everything under `data/` and any image of the owner's work.
- **Fonts: their upstream licence**, in a file beside the font files.
- One root `LICENSE` holds the MIT text and a scope paragraph naming the paths it does not cover. The README says the same in one line.

Why: [Toolchain, repo layout and licence](https://github.com/albinma/cv-next-gen/issues/48), `docs/adr/0007-any-supported-agent-can-author-on-three-platforms.md`.

## 13. CI and deploys

### The isolation rule

**No job that checks out pull request code or installs the project's dependencies holds a secret.** The threat is not strangers but agent-authored changes and install scripts in dependencies. The same split applies on `main`. Do not merge the build and deploy jobs back together to simplify them: the split is the control.

There are three secrets, each in its own GitHub environment that only `main` can use where the platform allows it:

| Secret | Held by | Conditions |
| --- | --- | --- |
| The Cloudflare deploy token | the deploy job | Checks out `main` only. Installs exactly one thing: Wrangler at the version in `main`'s lockfile, with install scripts disabled. Treats the build artifact as untrusted data: never executed, extracted outside the workspace. The pull request number is looked up from the head commit through the API, never read from the artifact |
| The reviewer's subscription token (`CLAUDE_CODE_OAUTH_TOKEN`) | the reviewer job | The one exception: it reads pull request code. It never installs, builds or executes anything from the pull request, and it loads its agent definition, settings and tool permissions from `main`, never from the pull request's copy of `.claude/` |
| The GitHub App's private key | the auto-merge workflow | Runs on `pull_request_target`, so its code comes from `main`. Checks out nothing from the pull request and installs nothing |

The deploy token is Editor on the single production Worker and nothing else: no zone, DNS or email permission, and it cannot create or delete Workers. There is no vault integration. The owner keeps the secrets in their own password manager, and the runbook says where and how to rotate them.

### On a pull request

1. One CI workflow runs on every pull request, with parallel jobs and no path filters.
2. One aggregate job reports the result. The ruleset requires exactly two checks, CI and the review, so adding a job never touches the ruleset.
3. The site build uploads the built site, including `/resume.pdf`, as an artifact.
4. A second workflow, triggered when CI finishes and running from `main`, deploys that artifact as a preview and posts one sticky comment with the link.
5. Previews are Worker Previews on the production Worker (`wrangler preview --name pr-<number>`) on the workers.dev preview address, deleted when the pull request closes. They are public and unindexed: Cloudflare marks those addresses `noindex`, and a host-scoped rule in `_headers` repeats it. Pull requests from forks get no preview.
6. A pull request that changes the Wrangler configuration does not see that change in its preview, because the configuration comes from `main`.

### On a merge to `main`

1. The full CI runs again from scratch on the merge commit. The pull request's artifact is never reused.
2. Only if it is green: one build, the Generic Resume rendered into the site output as `/resume.pdf`, then the production deploy.
3. The deploy ends with a smoke check: the home page returns 200, the security headers are present, `/resume.pdf` matches the bytes just built, and the served main page matches the built file.
4. Every merge deploys, documentation-only ones included.
5. A red `main` or a failed deploy leaves the previous site up and notifies the owner through GitHub's default failure email. No other alerting.

### Wrangler configuration

`routes` is omitted and `workers_dev = false` is set explicitly. The custom domain is attached once by hand and recorded in the runbook.

### Merging and rollback

- Squash merge only, so the pull request title is the commit on `main`.
- The ruleset does not require a branch to be up to date before merging. Two green pull requests can combine into a red `main`. The gate before deploy catches it and the fix is a follow-up pull request.
- Rollback is a revert pull request through the normal pipeline. `wrangler rollback` by hand is the emergency path, written in the runbook.
- Production deploys queue and are never cancelled mid-run. Superseded pull request runs are cancelled.

### Workflow rules

- Every workflow starts with read-only permissions and a job opts in to more.
- Third-party actions are pinned to a full commit SHA.
- The repository settings check runs on every pull request, on every push to `main`, and by manual dispatch. There is no scheduled run.

Why: [CI/CD pipeline shape](https://github.com/albinma/cv-next-gen/issues/31), [Merge policy: the never-auto-merge list and the reviewer's scope](https://github.com/albinma/cv-next-gen/issues/45), [Hosting platform](https://github.com/albinma/cv-next-gen/issues/14), [What infrastructure as code manages](https://github.com/albinma/cv-next-gen/issues/16), [Manual upkeep in version 1](https://github.com/albinma/cv-next-gen/issues/46).

## 14. Quality gates

**If a check runs in CI, it blocks.** There are no advisory jobs, no warn-only results, no skip label and no list of known flaky checks. A check either blocks a merge or does not exist.

### Testing strategy

Two layers and nothing else:

1. **Unit tests (Vitest)** for code with logic: the resolve step, the Career Data rules, the Tailoring check, the Application commands, the token script and the Case Study number check.
2. **One browser suite (Playwright, Chromium only)** against the built site served by local Wrangler: accessibility, screenshots, layout assertions and the content security policy.

No component unit tests, no coverage threshold and no browser matrix.

### Everything that feeds the aggregate check

1. **Lint and types**: ESLint, Prettier, `astro check`, the raw colour and size value lint, the clock lint, commitlint, and the workflow lint (arbitre and zizmor).
2. **Unit tests**, including:
   - the Tailoring check fixtures, with the rule that a rule with no failing fixture fails;
   - the Application commands against a fake private directory;
   - the `_headers` test, which asserts the exact policy string and the rest of the header set;
   - the two contact guards of section 6, with fake details.
3. **The site build**, with:
   - Career Data against its JSON Schema, identifier uniqueness and permanence, and Generic Resume eligibility and order;
   - the byte budgets (below), zero requests to any third-party origin, and explicit dimensions on every image;
   - the inline check: no `<script>` without `src` that is not JSON-LD, no `<style>` element, no `style` attribute, and no `data:` URI in built HTML or CSS;
   - the font checks: derived WOFF2 files are not stale, no glyph outside the character list, no desktop font file in the output;
   - content integrity: internal links and anchors resolve, every page has a title, a description and a preview image, and the HTML validates;
   - the Agent Surface gates: `/resume.json` validates against the pinned JSON Resume schema. The JSON-LD parses, names the expected types, and its name, email and profile URLs equal the Profile's. The served HTML, read without JavaScript, contains every Achievement sentence and every Case Study. Every Achievement sentence also appears in `/llms-full.txt`. Every link in `/llms.txt` resolves in the built site. The repo's `robots.txt` matches the allow policy;
   - the scan of the built output for anything outside public Career Data.
4. **The browser suite**: axe, the layout assertions, any policy violation, and the stale screenshot check.
5. **The Generic Resume render**: determinism, stale snapshots, page caps, embedded fonts and the PDF metadata set.
6. **The Case Study number check and the skeleton gate.**
7. **Nothing under `private/` is tracked.**
8. **Dependency review.**
9. **The repository settings check**: the live ruleset and the pull request creation policy match `checks/ruleset.json`, and the security features stay enabled.

The agent review is the second required check, separate from CI. Outside the aggregate: secret scanning with push protection, which blocks at push time on its own, and CodeQL default setup, which raises alerts only.

Not checked anywhere in CI: external links (the Audit does it), spelling (prose only merges through the owner) and Lighthouse (dropped).

### Byte budgets

Measured on the build output, compressed sizes, held in `checks/budgets.json`:

| Budget | Limit |
| --- | --- |
| Client JavaScript per page | 10 KB |
| CSS per page | 30 KB |
| Fonts, total (the WOFF2 files in the build output, by file size) | 150 KB |
| Any single image | 200 KB |
| Main page, total | 500 KB |

The limits are spec values set before a design exists. Raising one is the owner's merge.

### Page screenshots

- Generated only inside the pinned Playwright container, by `pnpm screenshots` and by CI. This requires Docker on the owner's machine.
- CI regenerates them and fails on any difference from the committed ones in `tests/screenshots/`, compared exactly. No pixel tolerance, and CI never commits.
- Scope: the main page and every Case Study, full page, at 320 and 1280 wide, in each shipped colour mode, with animations disabled.

### Accessibility

- axe on every page, at both widths and in each colour mode. Zero violations at WCAG 2.2 AA.
- Assertions axe cannot make: no horizontal scroll at 320, collapsed Positions open by keyboard, focus is visible, and `prefers-reduced-motion` turns the motion off.
- A manual keyboard and screen reader checklist in the pull request template, for pull requests that touch components, styles or tokens.

### The Case Study number check

- Every quantity a reader can see in a Case Study must appear verbatim in a metric string of an Achievement owned by that Case Study's Project. An Achievement elsewhere in Career Data does not count.
- It reuses the Tailoring check's quantity extractor, with one difference: digits and magnitude words are quantities, but the words two through twelve are not.
- Four-digit years are exempt. Anything a component renders from Career Data is exempt because it is not typed. Code blocks are exempt.
- It reads prose, headings, image alt text, captions and the text inside diagrams.
- There is no inline escape hatch.

### The Case Study skeleton gate

- The second-level headings of a Case Study are the seven sections of the skeleton after the at a glance block, in order, and nothing else: Context, The problem, My role, Constraints, Decisions, Outcome, What I would do differently. Deeper headings are free.
- It is 600 to 900 words long. The words are those of the headings, the prose, the diagram labels and the captions. Code blocks, the at a glance block and the text inside a diagram are not counted.
- It has at least one `Figure`.
- It runs with the number check, as one step of the aggregate check, with a failing fixture for every rule.

### Local parity

`pnpm verify` runs exactly what the aggregate check runs.

Why: [Quality gates and which of them block a merge](https://github.com/albinma/cv-next-gen/issues/33), [Agent interface on the site](https://github.com/albinma/cv-next-gen/issues/41), [Build determinism: time, content security policy and fonts](https://github.com/albinma/cv-next-gen/issues/47), [Manual upkeep in version 1](https://github.com/albinma/cv-next-gen/issues/46), [Assemble the final spec](https://github.com/albinma/cv-next-gen/issues/44).

## 15. Development process and merge policy

**The claim the repo proves**: the owner decides, agents produce, checks enforce.

### What a reviewer sees

The README is the guided tour. A short "How this repo is built" section links, each one click away:

1. The map issue, as the planning trail.
2. One representative pull request, showing agent work and the gates it passed.
3. The agent instructions: `AGENTS.md` and `docs/agents/`.
4. The decision records in `docs/adr/`.
5. The Agent Surface, with its gates as the evidence.

The README also carries: the Showcase File link with a last updated date, credit for the vendored skills and for the Figma plugin, a note that the merge design is the shape of Claude Approvals built from free parts, one line saying the site sets no cookies and runs no analytics, and one line on the licence.

Implementation work runs as ordinary issues with the triage labels, and each pull request closes an issue, so the trail reads idea, decision, issue, pull request, checks.

### Convention for agent-authored work

- **Where agents author**: locally, in a session the owner starts against a `ready-for-agent` issue. Nothing authors unattended in CI.
- **Identity**: commits and pull requests go out under the owner's account, with a `Co-Authored-By` trailer on every agent commit and an attribution footer on every agent pull request. No separate bot identity.
- **Pull request template**: the issue it closes, what changed and why, verification evidence (commands run, screenshots or rendered output where relevant), and the attribution footer. For pull requests that touch components, styles or tokens it adds the manual keyboard and screen reader checklist, the step that pushes the token file into Figma, and the Showcase File rebuild.
- **Supported Agents**: Claude Code, Codex, Gemini CLI and Cursor. Any of them can run an authoring session. `AGENTS.md` at the root is the one instruction file and all four read it, Gemini CLI through a committed `.gemini/settings.json`. A file specific to one agent is committed only after someone has seen it work.
- **Skills**: every skill lives in `.agents/skills/`, one flat folder per skill, which Codex, Gemini CLI and Cursor read. Claude Code reads only `.claude/skills/`, so a script mirrors the folder there as committed files, and a check fails when the copy differs. Skills written for this repo sit beside the vendored ones. `.claude/worktrees/` is ignored.
- **Vendored skills**: every engineering and productivity skill of `mattpocock/skills` is copied unchanged at one pinned version, 27 in all. `.agents/skills/UPSTREAM.json` records the source, the version, the commit and the names, and the upstream licence sits beside it. They are never edited here. An update is one pull request that copies a newer version.
- **Plugins**: a plugin may be a dependency only when it exists for both Claude Code and Codex. Today that is the Figma plugin and nothing else. It is enabled in each agent's committed configuration where the agent allows that, and every contributor still installs it once. Work in Figma is done from Claude Code, Codex or Cursor: Gemini CLI cannot write to a Figma file.

### Review

- The reviewer is Claude Code only, whichever agent wrote the change. One reviewer on the owner's subscription keeps the running cost near zero.
- A custom reviewer is defined in `.claude/agents/` and committed. It is restricted to read-only tools, looks for correctness problems and broken rules, and skips style. It fails any pull request that deletes or weakens a test without saying why.
- It runs in GitHub Actions on every pull request that is not a draft, eligible for auto-merge or not, in a fresh context that has not seen the authoring session. It posts its findings as a pull request comment and reports a pass or fail check that is required on `main`.
- A fail blocks the merge. The authoring session addresses the findings and pushes, which reruns the review. After two failed rounds the pull request is labelled `ready-for-human` and waits for the owner.
- **Override**: the owner applies a `review-overridden` label. The review check then reports a pass, the findings stay on the pull request, and a pull request with that label never auto-merges.
- The reviewer runs on a subscription token, which assumes the owner holds a Pro or Max plan.
- The reviewer's Claude Code version is pinned, at v2.1.281 or later. An earlier version can skip `AGENTS.md` without saying so, and a reviewer with no rules passes everything.

### Merge: agents review, a policy decides, GitHub merges

No agent runs a merge command. A ruleset on `main` requires a pull request plus the CI and review checks. It applies to the owner too, with no bypass.

**The policy fails closed.** It is a list of what may auto-merge, and anything not on it waits for the owner. A pull request is eligible only if all of these hold:

- The owner opened it and it is not a draft.
- Every file it changes is on the eligible list. Deleting or renaming counts as touching, and both the old and the new name of a rename are checked.
- It does not carry the `review-overridden` label.

The eligible list, in `.github/merge-policy.yml`:

```
src/lib/**
README.md
GLOSSARY.md
docs/research/**
```

Everything else always waits for the owner. Stated out loud:

- **Claims and content**: Career Data, Case Study prose, the Generic Resume Selection.
- **Visual work**: components, styles and tokens.
- **Generated artifacts**: any committed file that CI regenerates and compares (page screenshots, resume page snapshots, the derived WOFF2 files).
- **Agent rules**: `.github/`, `.claude/`, `.agents/`, `.gemini/`, `.codex/`, every `AGENTS.md` at any depth, and `docs/agents/`.
- **Decisions**: `docs/adr/`, `docs/SPEC.md`, `docs/RUNBOOK.md`.
- **Platform and supply chain**: the Wrangler configuration, `_headers`, `robots.txt`, the lockfile and `mise.toml`.
- **Gates**: a check's implementation, its configuration and thresholds (the budget file, the ruleset file, lint configuration, the Vitest and Playwright configuration, the axe rules), the JSON Schemas, the fixtures of the Tailoring check, the Case Study number check and the skeleton gate, and the git hooks. An agent's change can never alter the rules that judge it.
- **The merge policy file itself.**

An ordinary unit test beside eligible code is not a gate. A new top-level directory is not eligible until the owner adds it to the policy file.

### Enabling auto-merge

- A GitHub App, owned by the owner and installed on this repo only, enables auto-merge. The built-in workflow token cannot, because a merge it causes starts no workflow run, so `main` would never be checked or deployed.
- The workflow mints a short-lived token from the App's private key, lists the pull request's changed files through the API, and matches each against the policy file read from `main`.
- It runs again on every push. If a later push takes the pull request off the eligible list, it disables auto-merge.
- **Auto-merge stays off until the scaffold has landed.** The scaffold, CI, the reviewer, the App and the policy file are all merged by the owner by hand. One deliberate pull request then switches auto-merge on.

### Conventions that are not controls

No agent runs `gh pr merge` or applies the `review-overridden` label. `AGENTS.md` states the rule for every Supported Agent. The committed `.claude/settings.json` also denies both commands to Claude Code, and a `.codex/rules/` file does the same for Codex if it is seen to work. Gemini CLI and Cursor have no project setting that can deny a command. Agents work under the owner's account, so all of this is a convention kept by agent settings, not a control GitHub enforces. The ruleset on `main` is the control.

### What stays human

1. Creative direction and taste calls.
2. The truth of every claim in Career Data.
3. Approving Sent Documents.
4. Any change to the rules.

### Outside contributors

Pull request creation is restricted to collaborators. Issues stay open to the public. Agent review and auto-merge therefore never run on a stranger's change.

Why: [How does the repo show its agentic development process to a reviewer?](https://github.com/albinma/cv-next-gen/issues/10), [Merge policy: the never-auto-merge list and the reviewer's scope](https://github.com/albinma/cv-next-gen/issues/45), [Toolchain, repo layout and licence](https://github.com/albinma/cv-next-gen/issues/48), `docs/adr/0001-agents-review-a-policy-decides-github-merges.md`, `docs/adr/0007-any-supported-agent-can-author-on-three-platforms.md`.

## 16. Platform, set by hand

The site is hosted on Cloudflare only, on Workers with static assets (not Pages). Hosting, previews, DNS and email forwarding all sit in one provider. The domain stays at Cloudflare Registrar with the zone on Cloudflare DNS.

The repo holds what the platform reads natively: the Wrangler configuration, `_headers` and `robots.txt`. Everything else is set by hand and recorded in `docs/RUNBOOK.md`, complete enough to rebuild the setup from. The runbook holds:

**Cloudflare**

- The Worker, the hand-attached custom domains and, until cutover, the temporary hostname.
- Zone settings: Email Address Obfuscation off, Rocket Loader off, the automatic Web Analytics snippet off, Bot Fight Mode off.
- AI Crawler and Agent access policies: Search on Allow, Agents on Allow, every listed personal agent on Allow, Training on Disallow. Bot Preference Sync on. AI Crawl Control: nothing blocked, no pay per crawl. Check the actual values after the zone is set up, because Cloudflare's documentation and changelog disagree about the defaults.
- Email Routing: enabled, the destination verified, one rule for the alias, catch-all disabled. The MX and SPF records Cloudflare adds, plus a DMARC record. A test mail after setup and again after cutover.
- The `www` redirect rule, the DNS records, and the domain registration.
- The check from outside, after setup and after cutover: `/robots.txt` is the repo's file preceded only by Cloudflare's training block, and the main page fetched with the documented agent user agents gets no challenge page.

**GitHub**

- The ruleset on `main`, exported to `checks/ruleset.json`. The pull request creation policy restricted to collaborators. Auto-merge enabled at the repository level. Squash merge only.
- Secret scanning with push protection, CodeQL default setup, and Dependabot alerts (email only, no update pull requests).
- The environments and their branch rule, the three secrets, where each is kept and how to rotate it. The reviewer token's expiry date.
- The GitHub App: how it is created, its permissions and its key.
- The repository homepage field.

**Procedures**

- The manual rollback (`wrangler rollback`).
- Unsetting `core.hooksPath` on an existing clone.
- The Audit checklist and the "last audited" date (section 17).
- The cutover checklist, the rollback steps, the 14 day retirement steps and the search console steps (section 18).

Why: [Hosting platform](https://github.com/albinma/cv-next-gen/issues/14), [Which hosting platforms fit zero cost and real infrastructure as code?](https://github.com/albinma/cv-next-gen/issues/3), [What infrastructure as code manages](https://github.com/albinma/cv-next-gen/issues/16), [CI/CD pipeline shape](https://github.com/albinma/cv-next-gen/issues/31), [Public Contact Channel](https://github.com/albinma/cv-next-gen/issues/37), [Agent interface on the site](https://github.com/albinma/cv-next-gen/issues/41), [Analytics](https://github.com/albinma/cv-next-gen/issues/38).

## 17. Upkeep: the Audit

Version 1 keeps the codebase current through one by-hand pass, the Audit. Nothing runs on a schedule.

- **One checklist, in the runbook.** Work that is not on the checklist is not upkeep.
- **Cadence**: quarterly, plus once before any stretch of active applying. The reminder is the owner's own calendar, outside the repo.
- **Record**: each Audit is one `chore(upkeep)` pull request whose body is the ticked checklist. When nothing else changed, it still updates the "last audited" date in the runbook. Git history is the log.

The checklist:

1. **Dependency bumps**, done by a local agent session, split into pull requests by blast radius. All four wait for the owner:
   1. the lockfile, including Wrangler;
   2. the SHA-pinned actions and the pinned versions of Node and pnpm;
   3. Typst, with regenerated snapshots;
   4. the pinned Playwright container, with regenerated screenshots.

   Do not bump to a version released within the last week unless it fixes an advisory.
2. Compare the token file with the Figma variables, and rebuild the Showcase File if it is stale. An agent does the comparison through the Figma MCP.
3. Run the dead external link command.
4. Run the by-hand agent test: ask ChatGPT, Claude and Gemini to describe the person at the site and record what each got right, got wrong or could not reach.
5. Run the repository settings check by manual dispatch.
6. Review the collapse cutoff month.
7. Rotate the reviewer token when under 100 days remain.
8. Assert the security features are enabled, only if CI turns out unable to read those settings (section 21).

Between Audits, a Dependabot alert prompts an early bump.

Why: [Manual upkeep in version 1](https://github.com/albinma/cv-next-gen/issues/46), [Automation that keeps the codebase current](https://github.com/albinma/cv-next-gen/issues/34), [What automation keeps a codebase current without a human remembering?](https://github.com/albinma/cv-next-gen/issues/9).

## 18. Cutover

The apex `https://albinma.com` is the canonical address. `www.albinma.com` redirects to it permanently with the path preserved, through one Cloudflare redirect rule set by hand.

### Before cutover

Production is attached by hand to a temporary hostname, `next.albinma.com`, marked `noindex` by a host-scoped rule in `_headers`. It is public but unlinked. It proves two unverified things on a hostname that does not matter (section 21).

### Conditions

All of these are true:

1. Every Position on the site has its Achievements written.
2. At least one Case Study is published.
3. The Generic Resume renders from real Career Data and has been approved through its normal pull request.
4. Every blocking gate is green on `main`.
5. The Public Contact Channel forwards, proven by a test email.
6. The README tour is in place.
7. The owner has run the by-hand agent test against the temporary hostname.

### The swap

All by hand, from a runbook checklist:

1. Record the two existing DNS records that point at the old host.
2. Delete them, attach `albinma.com` and `www.albinma.com` to the Worker, add the `www` redirect rule, detach `next.albinma.com`, and remove its `noindex` rule in a normal pull request.
3. Check from outside: the home page returns 200, the security headers are present, `/resume.pdf` is served, `/robots.txt` is the repo's file preceded only by Cloudflare's block, `www` redirects, and the documented agent user agents get no challenge page.
4. Set this repo's homepage field to `https://albinma.com`, and update the owner's profiles elsewhere from the `www` address.
5. Send the test mail again, and run the by-hand agent test again on the real domain.

### Going back

For 14 days the old Vercel project stays alive and untouched, so a broken cutover is undone by detaching the domain and restoring the two recorded DNS records. After the window, rollback is a revert pull request like any other change.

### Old addresses

There is no redirect table. `/` and `/resume.pdf` keep their paths. `/images/me.webp` is allowed to break. `work`, `projects` and `contact` stay as section identifiers. `#about` and `#hero` land at the top. Anything else gets the 404 page. Documents and emails already sent are left alone and rely on the redirect.

### The old repo

At the end of the 14 day window, in order: one final commit to `albinma/cv` replacing its README with a pointer to this repo, its homepage field set to the new address, the repo archived (public, not deleted), then the Vercel project deleted and Vercel's GitHub access removed.

### Search engines

Once, by hand after cutover: verify the domain in Google Search Console with a DNS TXT record, submit the sitemap, and import the property into Bing Webmaster Tools. Nothing depends on the numbers those consoles show and none is published.

This spec is frozen at cutover.

Why: [Cutover from the old site](https://github.com/albinma/cv-next-gen/issues/39), [Assemble the final spec](https://github.com/albinma/cv-next-gen/issues/44).

## 19. What the site and repo never do

A short list of negatives that are easy to break by accident. Each is decided above or in the linked ticket.

- No beacon, no logging code, no counting endpoint, no cookies, no consent banner, no privacy page.
- No request to a third-party origin.
- No inline script or style.
- No clock read in the build.
- No phone number on the site, in the repo or in a Figma file.
- No Private Material in a commit, an issue, a pull request, CI or a Figma file.
- No model call in a render, a check or a build.
- No agent merges, approves Sent Documents or applies the override label.
- No scheduled workflow.

## 20. Build order

Slices are tracer bullets. Everything that can run on fixture Career Data and placeholder tokens comes first, so the visual direction and the written content block only the last slices.

| # | Slice | What it delivers | Needs from the owner |
| --- | --- | --- | --- |
| 1 | Repo skeleton with CI and guards | Toolchain and pin file, the layout, lefthook and commitlint, the CI workflow with the aggregate check, the `private/` guards, the settings check, the skill copy check as a package script inside the aggregate check, the reviewer with its pinned version, the auto-merge workflow and policy file (off), the pull request template, the licence, the runbook started | Every merge, by hand. The GitHub settings of section 16. The reviewer token and the GitHub App with its key. `core.hooksPath` unset. Then the one pull request that switches auto-merge on |
| 2 | Career Data schema on fixtures | The JSON Schemas, the typed loader, the identifier and eligibility checks, fixture Career Data | The fixed list of Skill categories (section 22). Merges: schemas are gates |
| 3 | Generic Resume render with snapshots | The resolve step, the Typst template on placeholder tokens and a placeholder font, `pnpm resume`, the determinism and snapshot gates | Merges. Nothing else |
| 4 | Site walking skeleton on the temporary hostname | The Astro site on fixtures and placeholder tokens, `_headers`, the build gates, the browser suite and screenshots, previews, the production deploy and smoke check | Docker installed. The Cloudflare Worker, the deploy token and its environment, the zone settings, and `next.albinma.com` attached by hand |
| 5 | Agent Surface and its gates | JSON-LD, `/resume.json`, `/llms.txt`, `/llms-full.txt`, `robots.txt`, the parity gates, the built output scan | The AI crawler zone settings, and the check from outside |
| 6 | Tailoring skill and check | The check with its fixtures, `pnpm app check`, `pnpm app render` with the review report, the Cover Letter template, the draft skill | The contact file in `private/`. A real Job Posting to try it on |
| 7 | Application record, `approve` and list | `pnpm app new`, `pnpm app list`, `pnpm app approve`, the record schema, the manifest | One real dry run through approval |
| 8 | Real design | The token file with real values, real fonts, the components, the resume template matched to its frame, the Showcase File | The visual direction, the key frames, approval of the Figma result, fonts with a licence that allows redistribution, and every visual merge |
| 9 | Real content and Case Studies | Real Career Data, the Generic Resume Selection, at least one Case Study | The Achievements for every Position with one canonical value per fact, the Case Study prose and diagrams, and every content merge |
| 10 | Cutover | The runbook completed, Email Routing, the swap, the retirement of the old site | Section 18, all of it by hand |

Slices 2 to 7 need nothing from slices 8 and 9. Slice 6 needs 2 and 3, and slice 7 needs 6. Slices 8 and 9 can run in either order or together.

## 21. Verify first

Platform and tool behaviour that the decisions rest on but nobody has tested. Check each one in the slice named, before building on it.

| # | To verify | Slice | Fallback |
| --- | --- | --- | --- |
| 1 | A token scoped to one Worker works for deploy, preview and preview delete | 4 | The account-wide Workers token in the same environment, recorded as a known gap |
| 2 | Wrangler leaves a hand-attached custom domain alone when `routes` is absent. Proven on `next.albinma.com` | 4 | The domain goes back into the Wrangler configuration and the token gains Workers Routes write on the zone |
| 3 | `workers_dev = false` still allows Worker Previews on the workers.dev preview address | 4 | None decided. Stop and ask the owner |
| 4 | A preview serves the `_headers` file | 4 | None decided. Stop and ask the owner |
| 5 | Worker Previews exist in the pinned Wrangler (4.135.0 or later) and the free plan's 100 previews per Worker is enough | 4 | None needed: the least recently deployed preview is removed automatically |
| 6 | The Playwright container gives identical pixels on the owner's arm64 machine and on the amd64 runner | 4 | Run the screenshot job on GitHub's arm64 runner |
| 7 | The zone's bot and `robots.txt` settings apply to a Worker on a custom domain. Proven on `next.albinma.com` | 5 | None decided. Stop and ask the owner |
| 8 | A resume with images, or a Typst package, stays byte-identical across platforms. Only a text-only document was tested | 3, 8 | None decided. Stop and ask the owner |
| 9 | Typst accepts the commit time as the creation timestamp and the PDF stays byte-identical across platforms | 3 | None decided. Stop and ask the owner |
| 10 | `subset-font` gives the same bytes on the owner's machine and on the runner | 8 | CI checks that each WOFF2 file has its source's family and a glyph set drawn from it. Not a move to fonttools |
| 11 | No Astro component in use emits a `style` attribute or an inline script | 4 | The inline check finds out. Replace the component |
| 12 | Astro reads `content.config.ts` from a moved source directory, loads MDX from `data/case-studies/` through the glob loader, and that MDX can import components | 4 | Case Studies move to `src/site/content/` |
| 13 | A public directory nested inside the Astro source directory works | 4 | `public/` at the root |
| 14 | The Node version in `mise.toml` runs every script without a flag | 1 | None decided. Stop and ask the owner |
| 15 | The repository's security feature settings, the auto-merge setting and the ruleset's bypass list are readable without a credential | 1 | The assertion becomes an Audit checklist line, and the runbook is the only record |
| 16 | The GitHub App needs only pull requests write and contents write to enable auto-merge | 1 | None decided. Stop and ask the owner |
| 17 | An environment restricted to `main` accepts a `pull_request_target` job | 1 | None decided. Stop and ask the owner |
| 18 | A merge that follows auto-merge enabled by the App starts the `push` workflows on `main` | 1 | None decided. Auto-merge stays off until it does |
| 19 | The gap between deleting the old DNS records and the Worker answering on the domain is seconds to a few minutes | 10 | The 14 day way back |

## 22. Open details

Found undecided and too fine for a ticket. Each is settled by the slice that builds it, with the owner, inside the constraints above. None changes the shape of anything in this spec.

- The fixed list of Skill categories (slice 2).
- The exact shape of an Achievement's metrics field (slice 2).
- The contact file's format (slice 6).
- The resolved document's schema (slice 3).
- The Application record's full field list (slice 7).
- The Cover Letter furniture: which fields exist, and whether the letter shows a date (slice 6).
- The mapping rules for the JSON Resume export (slice 5).
- Where the Playwright container image is pinned (slice 4).
- Where the reviewer's Claude Code version is pinned (slice 1).

## 23. Inputs from the owner

What the build cannot produce. Everything else is agent work under the owner's review.

1. **The visual direction**: chosen in the owner's own exploration in Figma, then the key frames (hero, one Case Study, the resume), approval of the Figma result, the fonts, and whether a second colour mode ships. Blocks slice 8 only.
2. **The Achievements for each Position**: written as discrete one-sentence claims with their metrics, with one canonical value chosen wherever the raw material disagrees on a date, a title or an outcome. The newest Position has nothing written anywhere and comes from memory. Blocks slice 9 only.
3. **The Case Study prose**: for at least one Case Study, to the fixed skeleton, with a diagram. Blocks slice 9 only.
4. **The platform setup done by hand**: everything in section 16, and the cutover in section 18.
5. **The secrets**: the Cloudflare deploy token, the reviewer's subscription token and the GitHub App key.
6. **Private Material**: the contact file, the Job Postings, and backup of `private/`.
7. **Every merge that is not on the eligible list**, which early in the build is nearly all of them.
8. **Approval of Sent Documents**, and the truth of every claim.
9. **The Audit**, quarterly and before a stretch of applying.

## 24. Ticket index

Every closed ticket on the map, and where this spec accounts for it.

| Ticket | Type | Section |
| --- | --- | --- |
| [Gather raw career material in one private place](https://github.com/albinma/cv-next-gen/issues/2) | task | 7, 23 |
| [Which hosting platforms fit zero cost and real infrastructure as code?](https://github.com/albinma/cv-next-gen/issues/3) | research | 16 |
| [Which site frameworks suit a content-driven static site today?](https://github.com/albinma/cv-next-gen/issues/4) | research | 3 |
| [How can a resume PDF be rendered deterministically in CI?](https://github.com/albinma/cv-next-gen/issues/5) | research | 6 |
| [What does a Figma to code workflow through the Figma MCP support?](https://github.com/albinma/cv-next-gen/issues/6) | research | 5 |
| [Which existing career data standards are worth adopting?](https://github.com/albinma/cv-next-gen/issues/7) | research | 2, 4 |
| [How can Private Material live beside a public repo with its own pull requests and CI?](https://github.com/albinma/cv-next-gen/issues/8) | research | 7. Its recommendation was overridden |
| [What automation keeps a codebase current without a human remembering?](https://github.com/albinma/cv-next-gen/issues/9) | research | 17. Its recommendation was not adopted |
| [How does the repo show its agentic development process to a reviewer?](https://github.com/albinma/cv-next-gen/issues/10) | grilling | 15 |
| [Career Data model](https://github.com/albinma/cv-next-gen/issues/11) | grilling | 2 |
| [Site structure and which projects get a Case Study](https://github.com/albinma/cv-next-gen/issues/12) | grilling | 3 |
| [Visual design direction](https://github.com/albinma/cv-next-gen/issues/13) | out of scope | 1, 23 |
| [Hosting platform](https://github.com/albinma/cv-next-gen/issues/14) | grilling | 13, 16 |
| [Site framework](https://github.com/albinma/cv-next-gen/issues/15) | grilling | 3 |
| [What infrastructure as code manages](https://github.com/albinma/cv-next-gen/issues/16) | grilling | 1, 13, 16 |
| [Design workflow and the public Figma file](https://github.com/albinma/cv-next-gen/issues/17) | grilling | 5 |
| [Where Private Material lives](https://github.com/albinma/cv-next-gen/issues/18) | grilling | 7 |
| [Resume rendering pipeline](https://github.com/albinma/cv-next-gen/issues/19) | grilling | 6 |
| [Tailoring workflow and the no invented facts check](https://github.com/albinma/cv-next-gen/issues/20) | grilling | 8 |
| [Application record and approval flow](https://github.com/albinma/cv-next-gen/issues/21) | grilling | 9 |
| [CI/CD pipeline shape](https://github.com/albinma/cv-next-gen/issues/31) | grilling | 13 |
| [Quality gates and which of them block a merge](https://github.com/albinma/cv-next-gen/issues/33) | grilling | 14 |
| [Automation that keeps the codebase current](https://github.com/albinma/cv-next-gen/issues/34) | out of scope | 1, 17 |
| [Public Contact Channel](https://github.com/albinma/cv-next-gen/issues/37) | grilling | 10 |
| [Analytics](https://github.com/albinma/cv-next-gen/issues/38) | grilling | 1, 19 |
| [Cutover from the old site](https://github.com/albinma/cv-next-gen/issues/39) | grilling | 18 |
| [What can a static site offer an AI agent, and where does WebMCP stand?](https://github.com/albinma/cv-next-gen/issues/40) | research | 4 |
| [Agent interface on the site](https://github.com/albinma/cv-next-gen/issues/41) | grilling | 4 |
| [Assemble the final spec](https://github.com/albinma/cv-next-gen/issues/44) | grilling | 0, 20, 21, 23 |
| [Merge policy: the never-auto-merge list and the reviewer's scope](https://github.com/albinma/cv-next-gen/issues/45) | grilling | 15 |
| [Manual upkeep in version 1](https://github.com/albinma/cv-next-gen/issues/46) | grilling | 17 |
| [Build determinism: time, content security policy and fonts](https://github.com/albinma/cv-next-gen/issues/47) | grilling | 5, 11 |
| [Toolchain, repo layout and licence](https://github.com/albinma/cv-next-gen/issues/48) | grilling | 12 |
| [Write the spec](https://github.com/albinma/cv-next-gen/issues/49) | task | this document |
