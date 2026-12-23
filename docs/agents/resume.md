# Resume rendering

Typst renders every resume and Cover Letter from one resolved document, as a pure function: the same commit and the pinned toolchain always give the same bytes. `docs/SPEC.md` section 6 and ADR 0005 are the decision.

## The path

```text
data/career/ + data/generic-resume.yaml
  resolveGenericResume()      src/lib/resume/resolve.ts
    the resolved document     data/schemas/resolved-resume.schema.json
      renderPdf(), renderPages()   src/lib/resume/render.ts
        src/resume/resume.typ + src/resume/tokens.json + src/design/fonts/
```

- **The resolve step decides, the template formats.** Selection, eligibility, order and privacy live in TypeScript. The template shows what the document carries and reads nothing else but the token file. A month reaches it as `2022-01` and it writes `Jan 2022`.
- **`src/resume/tokens.json` is generated** from `src/design/tokens.json` by `pnpm tokens`, and committed. A unit test fails on a stale file.
- **The template and tokens are placeholders** until the visual direction is chosen (slice 8). Restyle them only when the owner asks: every taste call is the owner's, made in Figma.

The Tailored Resume takes the same path from `resolveTailoredResume()`, with the same template, and may carry a Projects section, which the schema rejects on the Generic Resume. The Cover Letter has its own resolved document (`data/schemas/resolved-cover-letter.schema.json`) and its own template, `src/resume/cover-letter.typ`, on the same tokens and fonts. `pnpm app render` runs both: `docs/agents/tailoring.md`.

## Commands

| Command | Does |
| --- | --- |
| `pnpm resume` | renders the Generic Resume to `dist/resume.pdf`. Takes no argument and no contact input |
| `pnpm resume:snapshots` | regenerates the page snapshots in `tests/snapshots/` |
| `pnpm resume:check` | the render gates. The `resume` step of `pnpm verify` |

All three need the pinned Typst on the path (`mise install`), and refuse any other version.

## When the snapshots go stale

Anything that changes a page changes its snapshot: Career Data, the Selection, the template, a token, a font, the Typst pin. Run `pnpm resume:snapshots` and commit the result in the same pull request. GitHub's image diff is the review, and a pull request that changes a snapshot never auto-merges.

The snapshots are compared byte for byte in CI, on Linux. Identical bytes are confirmed on macOS and Linux only (`docs/agents/platforms.md`).

## The gates

`checks/resume/check.ts` renders the Generic Resume and fails on any of: two renders that differ, an embedded font that is not committed under `src/design/fonts/`, a metadata field outside the expected set, an untagged PDF, a third page, a stale snapshot.

## Private Contact Details

Three guards, each tested with fake details:

- The resolved document's schema rejects a `contact` block on the Generic Resume.
- The renderer refuses to write a document that carries one anywhere outside `private/`. A Cover Letter always carries one. `RenderOptions.privateFolder` exists for the tests, which give a fake folder: nothing else sets it.
- The document reaches Typst as an input, never as a file, so nothing lands in a temporary folder.

An error from the resolve step or the renderer names fields, never values. Keep it that way.

## Known gap

A character the committed fonts lack renders as an empty box. No other font is ever embedded for it, and the render does not fail. The page snapshots show it for the Generic Resume.

## The clock

Nothing under `src/lib/resume/` reads the clock: a lint rule bans `Date.now()` and `new Date()` with no argument. The PDF timestamp is the committer time of `HEAD`, passed in.
