# The site

Astro builds the site as static files from Career Data and the Case Study prose. `docs/SPEC.md` sections 3, 4, 5, 11 and 14, ADR 0003 and ADR 0004 are the decision.

## The path

```text
data/career/ + data/case-studies/<Project identifier>.mdx
  loadSite()                  src/site/case-studies.ts
    the view functions        src/lib/site/view.ts
      pages and components    src/site/pages/, src/site/components/
      the Agent Surface       src/lib/agent-surface/
        dist/                 the build output, never committed
```

- **The view functions decide, the components format.** Which Position collapses, where a Project appears and what an at a glance block holds are settled in `src/lib/site/view.ts`, with unit tests. A component shows what it is given.
- **Everything a page shows about the owner is read from Career Data.** A component never retypes a fact.
- **A Case Study file is named after its Project**: `data/case-studies/<Project identifier>.mdx`. Its diagrams are committed SVG files under `data/case-studies/diagrams/`, imported into the MDX so that their text stays text and takes the page's colour.
- **`src/site/config.ts` holds what the site is told**: its address, the collapse cutoff month and the colour modes it ships.
- **The components and tokens are placeholders** until the visual direction is chosen (slice 8). Restyle them only when the owner asks: every taste call is the owner's, made in Figma.

## Commands

| Command | Does |
| --- | --- |
| `pnpm dev`, `pnpm build`, `pnpm preview` | the Astro CLI |
| `pnpm tokens` | regenerates `src/site/styles/tokens.css` and `src/resume/tokens.json` from the token file |
| `pnpm values:check` | the raw value lint. The `values` step of `pnpm verify` |
| `pnpm case-studies:check` | the Case Study number check and the skeleton gate. The `case-studies` step |
| `pnpm site:check` | builds the site and runs the build gates. The `site` step |
| `pnpm test:browser` | builds the site and runs the browser suite. The `browser` step |
| `pnpm screenshots` | regenerates `tests/screenshots/` |

The build needs the pinned Typst (`mise install`): it renders `/resume.pdf` and the preview image of every page. The last two commands need Docker running.

## Nothing is inline, and nothing reads the clock

The content security policy is one static line in `src/site/public/_headers`, kept by hand, and it allows only files from the site itself. So:

- No inline script, no `style` attribute and no `data:` URI. A `<style>` block in an Astro component is fine: the build moves it to a stylesheet.
- Before using an Astro built-in component, build and run `pnpm site:check`. One that emits a `style` attribute or an inline script fails the `inline` gate: replace it.
- Client JavaScript is the exception and is always an external file.
- No `Date.now()` and no `new Date()` without an argument under `src/site/` or `src/lib/site/`. A lint rule bans both.

## Styles

Plain CSS in scoped Astro styles. Every colour, size and space is a custom property from `src/site/styles/tokens.css`, which `pnpm tokens` generates and a unit test keeps fresh. To add a value, add a token to `src/design/tokens.json` (the semantic group `site`) and run `pnpm tokens`.

`pnpm values:check` fails on a raw colour or a number with a length unit. It allows `0`, a percentage, `1fr`, a number with no unit, and the condition of a media query, where a custom property cannot be used.

## The Agent Surface

`src/lib/agent-surface/` writes what the site publishes for a visitor's own agent: the JSON-LD of each page, `/resume.json`, `/llms.txt` and `/llms-full.txt`. Each generator is a pure function of Career Data and the Case Studies, and uses the same view functions as the pages.

- **It says only what a page shows a visitor.** No fact the pages lack, no sentence aimed at a model, no hidden text. The gates below compare the two in both directions, so a fact added to one side fails until the other side has it. Today the pages do not show the Profile's location or a Project's dates outside its Case Study, so the Agent Surface does not either.
- **`/llms-full.txt` is written the way the pages are written**: a heading is a page's heading, a bullet is a page's list item, and a `Label: value` line is a label and a value that a page shows. Keep to that when adding to it.
- **A Case Study's prose reaches `/llms-full.txt` from its MDX source.** `caseStudyMarkdown` knows imports, comments and `Figure`, and throws on any other component or expression. Before using a new component in a Case Study, teach that function how to write it as Markdown. A `Figure` holds exactly one diagram with an `aria-label`.
- **`/resume.json` is lossy on purpose, and is about the work.** It has no projects: a Project done under a Position gives its Achievements to that Position as flat bullets, and a side project is left out. The mapping rules are the comment at the top of `src/lib/agent-surface/json-resume.ts`. It targets JSON Resume 1.0.0, whose schema is `json-resume.schema.json` beside it, kept byte for byte.
- **`src/site/public/robots.txt` allows everything and names the sitemap.** The training disallow is added by Cloudflare at the edge, never here.

## The Case Study checks

`pnpm case-studies:check` reads every file of `data/case-studies/` as text, with the SVG files it imports, and builds nothing. `docs/SPEC.md` sections 3 and 14 are the decision. The rules are in `checks/case-study/rules.ts`:

- **`numbers`**: a quantity a reader can see must be written, as the same token, in a metric of an Achievement of the Case Study's own Project. A quantity is anything with a digit in it, or a magnitude word (half, double, dozen, percent and their forms). So `35 days` passes on the metric `"35 days"`, and `35-day` does not. The words two through twelve are free, and so is a year that stands alone as four digits.
- It reads the headings, the prose, the `aria-label` and the caption of each `Figure`, and the text and labels inside each diagram. It does not read a code block or the address of a link.
- **`headings`**: the second-level headings are exactly Context, The problem, My role, Constraints, Decisions, Outcome, What I would do differently, in that order.
- **`length`**: 600 to 900 words. **`figure`**: at least one `Figure`.
- **`file`** and **`project`**: the file has front matter, is named after its Project, imports only diagrams that exist, and uses no markup `caseStudyMarkdown` refuses.

There is no escape hatch. Before writing a number in a Case Study, add it to a metric of the Project in Career Data, which is the owner's merge. A day of the month, a version such as `.NET 10` and a guideline number are quantities too: write around them.

The fixtures are fake and built in `checks/case-study/fixtures.ts`, because a Case Study that passes is at least 600 words long. `rules.test.ts` states exactly what the checks say about each failing one, and fails for a rule that has none. The rules and the fixtures are gates: a change to either is the owner's merge.

## The build gates

`checks/site/check.ts` builds the site and fails on any of: something inline, a fetch from another origin, an image without dimensions, a desktop font file in the output, a page without its own title, description, preview image and canonical link, an internal link or anchor that does not resolve, a byte budget of `checks/budgets.json` exceeded, HTML that does not validate.

The Agent Surface gates (`checks/site/agent-surface.ts`) fail when:

- `/resume.json` is not a valid JSON Resume, or holds a value no page shows;
- the JSON-LD is missing, or its name, email or profile URLs are not the Profile's;
- an Achievement sentence is missing from the main page or from `/llms-full.txt`;
- a Case Study has no page, or its page says something `/llms-full.txt` does not;
- `/llms-full.txt` says something no page shows, or links an address no page links;
- a link in `/llms.txt` is not in the build;
- `robots.txt` is anything but the allow policy.

The scan of the built output fails on an email address that is not the alias, on a link that dials a number, and on anything shaped like a phone number. CI has no contact file, so it looks for the shape of Private Contact Details, not their values. It does not read a PDF or an image, and its findings never quote what they found.

The budgets are spec values. Raising one is the owner's merge.

## The browser suite and the screenshots

`tests/browser/` runs in Playwright against the build served by local Wrangler, because only Wrangler reads `_headers`. The tests and Wrangler run on the machine. **The browser always runs in the pinned Playwright container**, so a screenshot has the same pixels everywhere.

- **The pin** is in `tests/browser/container.ts`: the image tag is worked out from the Playwright version the lockfile installs, and the image digest is a constant beside it. A Playwright bump changes the lockfile, that constant and the screenshots in one pull request.
- **When the screenshots go stale**: anything that changes how the main page or a Case Study looks changes its screenshots. Run `pnpm screenshots` and commit the result in the same pull request. GitHub's image diff is the review, and a pull request that changes a screenshot never auto-merges.
- The screenshots are compared exactly, with no pixel tolerance, in each colour mode of `colourModes` at 320 and 1280 wide.
- A new page that is not the main page or a Case Study must be added to `tests/browser/pages.ts`: the suite refuses a sitemap address it does not know.

## Known gaps

- **No web font yet.** The font script and the derived WOFF2 files arrive with the real fonts (slice 8). Until then the site names the token font and falls back to the browser's sans-serif, and the font gates beyond "no desktop font file in the output" do not exist.
- **The Agent Surface is not checked from outside yet.** That Cloudflare adds its training block to `robots.txt`, and that it serves a documented agent the page and not a challenge, can only be seen on a deployed hostname (`docs/RUNBOOK.md`, "The check from outside").
- **The site does not link the agent files where a visitor can see them.** Where that link sits is a design decision (slice 8). The main page advertises them in its head.
