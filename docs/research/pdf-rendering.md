# Research: rendering a resume PDF deterministically in CI

Ticket: [#5](https://github.com/albinma/cv-next-gen/issues/5). Researched 2026-12-18. This branch is a throwaway research note and is never merged.

The decision belongs to a later ticket with the owner. Section 9 is a recommendation, not a decision.

## 1. Short answer

All four candidates can produce a PDF from structured data in CI. They differ mainly in how much work it takes to make the output a pure function of its input.

- **Typst** is the only candidate whose documentation states a byte-for-byte reproducibility goal and gives first-party switches for the timestamp and the font set. It also writes Tagged PDF by default and can export PNG itself, which makes visual diffs cheap.
- **Headless Chromium** gives the most design freedom and shares the site's HTML, CSS and fonts directly, but it has no switch for the PDF dates. A local experiment showed the dates are the only bytes that change between runs on one machine, so it needs a post-processing step plus a pinned browser and pinned fonts.
- **React PDF** has date props and a content-derived file ID, but no Tagged PDF and its own layout engine, so it shares React components in name only.
- **LaTeX** has the oldest reproducibility support (`SOURCE_DATE_EPOCH`), but the heaviest CI setup and the least overlap with a web design system.

## 2. Requirements this was judged against

From the map notes ([#1](https://github.com/albinma/cv-next-gen/issues/1)):

- Rendering is a pure function: same input, same PDF, with no model in the rendering path.
- Inputs are Career Data (structured) and, for a Tailored Resume or Cover Letter, a Tailoring (markdown reviewed in a pull request).
- CI renders the PDF, and the pull request shows the rendered result and a visual diff against the previous version.
- The PDF should parse cleanly in applicant tracking systems (ATS) and ideally share a visual language with the site.
- Private Contact Details are injected only for Sent Documents, so the renderer must accept them as an extra input without them living in the public repo.

## 3. What makes a PDF differ between runs

Three things, in every toolchain:

1. **Metadata timestamps and IDs**: `/CreationDate`, `/ModDate` and the trailer `/ID`.
2. **Fonts**: which font files the renderer finds on the machine, and which version.
3. **The renderer itself**: a different version, or different floating point behaviour on a different CPU or OS, can move glyphs or reorder objects.

So "deterministic" always means: pin the timestamp, pin the fonts (commit the font files, ignore system fonts), and pin the renderer version. The candidates differ in how much of this is first-party.

The usual convention for the timestamp is the `SOURCE_DATE_EPOCH` environment variable, which must depend only on the source, for example the commit time of the inputs ([spec](https://reproducible-builds.org/specs/source-date-epoch/)).

## 4. Candidates

Versions below were looked up on 2026-12-18.

### 4.1 Typst

Latest release: 0.15.1, 2026-07-17 ([releases](https://github.com/typst/typst/releases)). Single static binary.

**Reproducibility**

- The docs for `document.date` say: "If you want to create byte-by-byte reproducible PDFs, set this to something other than `auto`." `auto` uses the current time, `none` omits the date ([document reference](https://typst.app/docs/reference/model/document/)).
- The CLI takes `--creation-timestamp` or the `SOURCE_DATE_EPOCH` environment variable ([args.rs at v0.15.1](https://github.com/typst/typst/blob/v0.15.1/crates/typst-cli/src/args.rs)).
- 0.15.0 changelog: "Floating-point calculations are now consistently deterministic across platforms", and a fix for local timezone leaking into output when a fixed date is set ([0.15.0 changelog](https://typst.app/docs/changelog/0.15.0/)).
- Caveat: there is no formal cross-platform guarantee. Issue [#7683](https://github.com/typst/typst/issues/7683) (open, filed 2026-01-12, before the 0.15 float change) asks for the reproducibility limits to be documented. Issue [#6783](https://github.com/typst/typst/issues/6783) (open) reports non-deterministic output when embedding an SVG that contains `<text>` in different font styles. A resume should avoid that case or convert such SVGs to outlines.
- How the default PDF document ID is derived was not verified. The CLI leaves it on automatic ([compile.rs](https://github.com/typst/typst/blob/v0.15.1/crates/typst-cli/src/compile.rs)).
- Not tested locally: Typst is not installed on the research machine. Byte equality across macOS and the Linux CI runner should be proven in the prototype.

**Fonts**

- `--font-path` (or `TYPST_FONT_PATHS`) adds font directories. `--ignore-system-fonts` stops system fonts being searched. `--ignore-embedded-fonts` drops the fonts built into the binary ([args.rs](https://github.com/typst/typst/blob/v0.15.1/crates/typst-cli/src/args.rs)).
- Font fallback is on by default and can be disabled with `#set text(fallback: false)` ([text reference](https://typst.app/docs/reference/text/text/)).
- Variable fonts are supported since 0.15.0 ([changelog](https://typst.app/docs/changelog/0.15.0/)), so the site's variable font files can probably be reused as they are. Untested.

**Inputs**

- Structured data loads natively with `json()`, `yaml()` and `toml()` ([data loading](https://typst.app/docs/reference/data-loading/)). Extra values such as Private Contact Details can be passed on the command line with `--input key=value` and read from `sys.inputs`.
- Markdown is not native. Two routes: the `cmarker` package (0.1.10, 2026-07-03, needs Typst 0.15, a WebAssembly plugin around the `pulldown-cmark` parser, no network access during compile) ([cmarker](https://typst.app/universe/package/cmarker)), or parse the Tailoring in the repo's own code and hand Typst plain JSON so Typst only does layout.
- Packages are fetched from Typst Universe on first use, so CI should cache them or vendor them with `--package-path` to keep the render offline and pinned ([args.rs](https://github.com/typst/typst/blob/v0.15.1/crates/typst-cli/src/args.rs)).

**ATS and accessibility**

- "By default, Typst will always write Tagged PDF". PDF/UA-1 and PDF/A profiles can be enforced with `--pdf-standard`, and several can be combined since 0.15 ([PDF reference](https://typst.app/docs/reference/pdf/)).

**Design and the site**

- Full layout control (grids, custom functions), but a separate language from the site. Sharing is limited to design tokens (colours, type scale, spacing) in a JSON file that both the site and the Typst template read, plus the same font files.
- Typst HTML export is not a route to share markup: it is behind a feature flag, emits no CSS, and the docs say "Do not use this feature for production use cases" ([HTML reference](https://typst.app/docs/reference/html/)).

**CI**

- Not preinstalled on GitHub hosted runners ([Ubuntu 24.04 image](https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md)). `typst-community/setup-typst` (v5.3.3, 2026-12-02) installs a pinned version ([repo](https://github.com/typst-community/setup-typst)).
- Exports PNG and SVG as well as PDF, with a `--ppi` option ([args.rs](https://github.com/typst/typst/blob/v0.15.1/crates/typst-cli/src/args.rs)). The page images for a visual diff come from the same tool with no extra dependency.
- Speed was not measured. Typst is generally reported to compile small documents in well under a second, but no primary benchmark was found.

### 4.2 Headless Chromium printing HTML

Driven through the CLI (`--print-to-pdf`), Puppeteer (26.3.0) or Playwright (1.66.1).

**Reproducibility**

- The DevTools `Page.printToPDF` command has no parameter for creation date or any other metadata ([protocol definition](https://github.com/ChromeDevTools/devtools-protocol/blob/master/pdl/domains/Page.pdl)).
- Local experiment (Google Chrome 159.0.8154.112, macOS, `--headless --no-pdf-header-footer --print-to-pdf`, one small HTML file with a system font, three runs):
  - The three files had different hashes.
  - The only differing bytes were `/CreationDate` and `/ModDate`. After replacing those with a constant, all three files were byte identical.
  - Setting `SOURCE_DATE_EPOCH` had no effect.
  - No trailer `/ID` was written.
  - `/Creator` holds the browser user agent string, which includes an operating system label, and `/Producer` holds `Skia/PDF m159`. Both change with the browser version, and the first is a small information leak worth normalising.
- So byte equality needs a post-processing step that rewrites the dates (a small script, or a PDF library), and the experiment says nothing about equality across machines or operating systems. That depends on fonts and the exact browser build, and was not tested.
- Pinning the browser: Chrome for Testing ships versioned binaries with no auto-update, intended to be pinned in source control ([Chrome for Developers](https://developer.chrome.com/blog/chrome-for-testing)). Puppeteer and Playwright each download a browser build tied to the library version. The Chrome preinstalled on GitHub runners (158 at the time of writing) changes with the runner image, so it must not be the render browser ([Ubuntu 24.04 image](https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md)).

**Fonts**

- Fonts come from CSS `@font-face` plus whatever the operating system provides as fallback. The runner image lists only an emoji font package, so every font must be loaded from committed files and the CSS must not name system families. Puppeteer waits for `document.fonts.ready` by default (`waitForFonts: true`) ([PDFOptions](https://pptr.dev/api/puppeteer.pdfoptions)).

**ATS and accessibility**

- Tagged PDF is generated by default in Puppeteer (`tagged: true`, marked experimental) ([PDFOptions](https://pptr.dev/api/puppeteer.pdfoptions)). The experiment's output contained a structure tree and a language entry.

**Design and the site**

- The strongest option here: the resume is a page of the site, built from the same components, CSS and fonts, with a print stylesheet. Any CSS the browser supports is available.
- Paged media control is weaker than a typesetting tool: page breaks, widows and orphans rely on CSS fragmentation properties, and the output should be checked for a stray second page.

**CI**

- Needs Node, a browser download of a few hundred megabytes (cacheable), and a build of the site or a standalone HTML page first. Slower and with more moving parts than a single binary. Not measured.
- The same browser can screenshot the HTML, but a screenshot is not the PDF. A faithful visual diff still needs a PDF rasteriser (section 6).

### 4.3 React PDF (`@react-pdf/renderer`)

Latest release: 4.9.2, 2026-11-26. Supports React 16.8 to 19 ([package.json](https://github.com/diegomura/react-pdf/blob/master/packages/renderer/package.json)).

**Reproducibility**

- `Document` accepts `creationDate` and `modificationDate` props, both undefined by default ([Document docs](https://react-pdf.org/docs/v4/components/document)).
- It depends on `pdfkit` 0.21.0. In PDFKit the info dictionary defaults `CreationDate` to `new Date()`, and the file ID is an MD5 hash of the info dictionary, so the ID is deterministic once the dates are fixed ([document.js](https://github.com/foliojs/pdfkit/blob/master/lib/document.js), [security.js](https://github.com/foliojs/pdfkit/blob/master/lib/security.js)).
- Whether fixing both date props yields byte identical output was not tested, and no statement about reproducibility was found in the docs.
- Open issue [#3589](https://github.com/diegomura/react-pdf/issues/3589) reports glyphs missing when several documents are rendered in one process in 4.9, a regression. That matters for a job that renders a resume and a Cover Letter together.

**Fonts**

- Fonts are registered explicitly with `Font.register` from a file path or bytes. Only TTF and WOFF are supported, and variable fonts "don't work properly", so static weights are needed ([fonts docs](https://react-pdf.org/fonts)). Emoji are fetched from a CDN at render time, which breaks purity, so they should be avoided.

**ATS and accessibility**

- No Tagged PDF. Feature requests [#1288](https://github.com/diegomura/react-pdf/issues/1288) and [#3179](https://github.com/diegomura/react-pdf/issues/3179) are open. The default PDF version is 1.3 ([Document docs](https://react-pdf.org/docs/v4/components/document)).

**Design and the site**

- Components are React, but they are React PDF primitives (`View`, `Text`) with a flexbox subset, not DOM elements or the site's CSS ([components](https://react-pdf.org/components)). Tokens and fonts can be shared, components cannot. Markdown needs a hand-written mapping from a markdown syntax tree to primitives.

**CI**

- Pure Node, no browser and no system packages. Easy setup.

### 4.4 LaTeX

Engines: pdfTeX, LuaTeX (TeX Live), or Tectonic (0.17.0, 2026-07-27).

**Reproducibility**

- pdfTeX: if `SOURCE_DATE_EPOCH` is set, its value is used for `CreationDate` and `ModDate` and to seed the trailer `/ID`. `\pdftrailerid{}` omits the ID, `\pdfinfoomitdate` omits the dates, `\pdfsuppressptexinfo` omits extra keys ([pdfTeX 1.40.17 notes](https://miktex.org/kb/pdftex-5900)). TeX Live has read the variable since 2016 ([reproducible-builds.org](https://reproducible-builds.org/docs/source-date-epoch/)).
- LuaTeX gained `SOURCE_DATE_EPOCH` support in 2016 ([commit](https://gitlab.lisn.upsaclay.fr/texlive/luatex/-/commit/929cd9394546062911c85ee0b07cf4393b256920)). Current behaviour was not re-verified.
- The package set must also be pinned: a TeX Live year, a container image, or a Tectonic bundle. Tectonic fetches support files from an online bundle unless `--only-cached` is passed ([Tectonic book](https://tectonic-typesetting.github.io/book/latest/v2cli/build.html)). Tectonic's own reproducibility switches were not verified.

**ATS and accessibility**

- Tagged PDF comes from the LaTeX Tagged PDF project via `\DocumentMetadata{tagging=on}`. LuaLaTeX is the preferred engine, and "the tagging code is under active development" ([usage instructions](https://latex3.github.io/tagging-project/documentation/usage-instructions)). Popular resume classes may not be compatible. Not verified.

**Design and the site**

- Excellent typography, least overlap with the site. Fine control over a custom design costs more effort than in the other three, and web fonts need `fontspec` with LuaTeX or XeTeX.

**CI**

- Not on the GitHub runner image ([Ubuntu 24.04 image](https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md)). Needs a TeX Live install or container (large) or Tectonic (small binary, network bundle). Markdown input needs Pandoc or a custom converter.

### 4.5 Also considered briefly: WeasyPrint

WeasyPrint (70.0) renders HTML and CSS to PDF without a browser, supports PDF/UA and PDF/A, and has a `--pdf-identifier` option ([docs](https://doc.courtbouillon.org/weasyprint/stable/common_use_cases.html)). It would keep HTML and CSS as the shared language, but it is a different CSS engine from the browser, so the site's CSS is not guaranteed to render the same. Its timestamp handling was not verified. It adds Python to the toolchain.

## 5. Comparison

| Criterion | Typst | Headless Chromium | React PDF | LaTeX |
|---|---|---|---|---|
| Byte-for-byte stated as a goal | Yes, in docs | No | No | Yes (pdfTeX, TeX Live) |
| Timestamp control | `SOURCE_DATE_EPOCH`, flag, or `date: none` | None, post-process the file | `creationDate` and `modificationDate` props | `SOURCE_DATE_EPOCH` |
| Font pinning | `--font-path` plus `--ignore-system-fonts` | `@font-face` only, no system families | `Font.register`, static TTF or WOFF | `fontspec` with pinned files |
| Renderer pinning | One binary, version in CI config | Chrome for Testing or library-pinned build | npm lockfile | TeX Live year or container |
| Tagged PDF | Default | Default (experimental flag) | No | Opt in, under development |
| Design freedom | High | Highest | Medium (flexbox subset) | High, high effort |
| Shares with site | Tokens and fonts | Components, CSS, fonts | Tokens and fonts | Fonts at most |
| Markdown input | Package or pre-parse to JSON | Native to the site toolchain | Custom mapping | Pandoc |
| CI setup | One small binary | Node plus browser download | Node only | Large install or container |
| Renders PNG for diffs | Built in | Needs PDF rasteriser | Needs PDF rasteriser | Needs PDF rasteriser |
| Verified locally | No | Partly (dates only, one machine) | No | No |

## 6. Visual diff in a pull request

Facts about GitHub:

- GitHub renders PDFs in the file view but has no PDF diff. It does diff images, with 2-up, swipe and onion skin modes, for PNG, JPG, GIF, PSD and SVG ([GitHub docs](https://docs.github.com/en/repositories/working-with-files/using-files/working-with-non-code-files)).
- `actions/upload-artifact` (v7.0.2) exposes an `artifact-url` output that can be linked from a pull request comment, and can upload a single file unzipped with `archive: false`. The link needs a signed-in user and expires with the artifact ([README](https://github.com/actions/upload-artifact)).
- No documented API for embedding a CI-generated image directly in a pull request comment was found. Not verified either way.

Three ways to produce the diff:

1. **Committed page snapshots (golden files).** The pull request contains the rendered page PNGs next to the source. GitHub's own image diff then shows old against new in the Files tab with no extra tooling. CI re-renders and fails if its output differs from the committed files, which doubles as an automatic determinism check on every pull request. Cost: binary files in git history, and contributors must regenerate snapshots (one command). It works only if rendering is deterministic across the developer machine and CI, or if snapshots are only ever generated in CI or a container.
2. **CI-computed diff image.** CI renders the base and head versions, rasterises both, and runs an image differ: `odiff` (v4.5.1, npm package `odiff-bin`, PNG diff output, antialiasing option) ([README](https://github.com/dmtrKovalenko/odiff)) or `pixelmatch` (v8.0.0). The result is uploaded as an artifact and linked in a comment. Nothing is committed, but the reviewer leaves the pull request page to look.
3. **`diff-pdf`** (v0.6.0): compares two PDFs, exit code 0 or 1, and `--output-diff` writes a PDF with differences highlighted ([README](https://github.com/vslavik/diff-pdf)). It is not on the runner image and has no listed Ubuntu package in its README, so it means a source build or container.

Rasterising: Typst can emit PNG itself. For the other three, a PDF rasteriser such as `pdftoppm` (poppler-utils) must be installed in CI, since it is not on the runner image.

A text snapshot is a cheap complement: extract the PDF text in reading order and commit it. The pull request then shows a plain text diff of what a parser would read, which is also the ATS check in section 7.

## 7. ATS parsing

Primary sources are thin. What could be verified:

- Greenhouse's help centre lists causes of failed parses: files over 2.5 MB, image-only files, graphics and word art, "complex resumes with tables, headers, and footers", name and contact details placed in a header, footer or text box, columned layouts, letter-spaced text, and unclear sections ([Greenhouse support](https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse)).
- Textkernel, a parser vendor, estimates that at least 15% of resumes use columns, describes how naive top to bottom reading mixes column content, and reports its column handling rising from 62% to 90% "well rendered" after a model change ([Textkernel](https://textkernel.com/learn-support/blog/improving-extraction-from-column-resumes)). So columns are handled better than they were, but not reliably.
- Lever's help article could not be loaded, and no official Workday parser documentation was found.
- Whether any ATS uses PDF structure tags was not verified. Tags do define reading order for assistive technology, which is worth having regardless.

Implication: parse quality depends on layout far more than on the generator. Any of the four produces a text-based PDF. The safe layout is a single column, real text (no text as images or outlined glyphs), contact details in the body, conventional section headings, no layout tables, and a small file. This constrains the design conversation more than the tool choice does.

A deterministic CI check is possible: extract text from the rendered PDF and assert that the sections and their order match the input.

## 8. Risks and open points for the prototype

- Prove byte equality between a developer machine and the CI runner for the chosen tool. Nothing here verified cross-machine equality.
- Decide the timestamp source: a fixed constant, no date at all, or the commit time of the inputs. The commit time changes the bytes on every commit even if content is unchanged, which matters for frozen Sent Documents.
- Decide where the Tailoring markdown is parsed: inside the renderer (Typst package) or before it (shared code that also runs the "no new claims" check).
- Renderer upgrades will change bytes. Treat an upgrade as a reviewed change that regenerates snapshots. Sent Documents are frozen files and are never re-rendered.
- If the same visual language is the top priority, the Chromium route needs the date normaliser, a pinned browser and a print layout that holds its page count.

## 9. Recommendation (not a decision)

Recommend **Typst** as the renderer, with committed page snapshots as the review and determinism gate.

Reasons:

- It is the only candidate where timestamp, fonts and renderer version are all pinned by first-party, documented switches, and where byte-for-byte output is a stated aim.
- Tagged PDF by default, and PNG export from the same binary, cover the ATS and visual diff needs with the fewest extra tools.
- One small binary keeps CI fast and cheap in both the public repo and the private one.

What it costs: the resume template is written in a second language, and the site and the PDF share tokens and fonts, not components. If the owner values one shared component library over that, headless Chromium is the alternative, with the extra pinning and post-processing described in 4.2.

React PDF is not recommended: no Tagged PDF and no real component sharing, so it has the costs of both routes. LaTeX is not recommended: the heaviest setup for the least overlap with the site.
