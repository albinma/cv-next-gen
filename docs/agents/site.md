# The site

Astro builds the site as static files from Career Data and the Case Study prose. `docs/SPEC.md` sections 3, 5, 11 and 14, ADR 0003 and ADR 0004 are the decision.

## The path

```text
data/career/ + data/case-studies/<Project identifier>.mdx
  loadSite()                  src/site/case-studies.ts
    the view functions        src/lib/site/view.ts
      pages and components    src/site/pages/, src/site/components/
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

## The build gates

`checks/site/check.ts` builds the site and fails on any of: something inline, a fetch from another origin, an image without dimensions, a desktop font file in the output, a page without its own title, description, preview image and canonical link, an internal link or anchor that does not resolve, a byte budget of `checks/budgets.json` exceeded, HTML that does not validate.

The budgets are spec values. Raising one is the owner's merge.

## The browser suite and the screenshots

`tests/browser/` runs in Playwright against the build served by local Wrangler, because only Wrangler reads `_headers`. The tests and Wrangler run on the machine. **The browser always runs in the pinned Playwright container**, so a screenshot has the same pixels everywhere.

- **The pin** is in `tests/browser/container.ts`: the image tag is worked out from the Playwright version the lockfile installs, and the image digest is a constant beside it. A Playwright bump changes the lockfile, that constant and the screenshots in one pull request.
- **When the screenshots go stale**: anything that changes how the main page or a Case Study looks changes its screenshots. Run `pnpm screenshots` and commit the result in the same pull request. GitHub's image diff is the review, and a pull request that changes a screenshot never auto-merges.
- The screenshots are compared exactly, with no pixel tolerance, in each colour mode of `colourModes` at 320 and 1280 wide.
- A new page that is not the main page or a Case Study must be added to `tests/browser/pages.ts`: the suite refuses a sitemap address it does not know.

## Known gaps

- **No web font yet.** The font script and the derived WOFF2 files arrive with the real fonts (slice 8). Until then the site names the token font and falls back to the browser's sans-serif, and the font gates beyond "no desktop font file in the output" do not exist.
- **No Agent Surface yet**: no JSON-LD, `/resume.json`, `/llms.txt` or `/llms-full.txt`, and none of their gates (slice 5).
