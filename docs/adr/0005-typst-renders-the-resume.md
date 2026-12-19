# Typst renders the resume, not a browser

Every resume and Cover Letter is rendered to PDF by Typst from a hand-built template. The site is HTML, so the obvious choice was a print stylesheet rendered by headless Chromium. We chose Typst because rendering has to be a pure function: the same input must give the same bytes, and a review gate depends on that.

Typst documents byte-for-byte reproducible output once the creation timestamp is fixed, and it pins fonts with command line switches. We confirmed this for version 0.15.1: one text-only document rendered to identical PDF and PNG files on macOS arm64, Linux arm64 and Linux amd64 (emulated). Chromium offers no way to set the PDF dates, so it needs a pinned browser and a step that rewrites the file afterwards.

What Chromium would have bought is sharing the site's components and CSS. There is nothing to share: the site has no component framework, the resume is a single column built to survive applicant tracking systems, and its layout is designed separately as a static reference. The resume and the site share token values and font files, and Typst reads both.

## Consequences

- The resume template is written in Typst markup, a second layout language beside the site's CSS.
- There is no HTML resume page. The site is the HTML form of Career Data and the Generic Resume is a PDF at one stable address.
- A Typst version bump changes the output bytes, so it arrives as a pull request that regenerates the committed page snapshots.
- Typst falls back silently to fonts built into its binary. Rendering turns that off, and a check fails if a PDF embeds a font outside the committed set.
- Fonts are committed to this public repo, so only fonts whose licence allows redistribution can be used.

## Considered Options

- **Headless Chromium with a print stylesheet**: rejected. No control over PDF dates, a browser to pin, and no components worth sharing.
- **React PDF**: rejected. No Tagged PDF and its own layout engine.
- **LaTeX**: rejected. The heaviest CI setup and the least overlap with the site.

Research: `docs/research/pdf-rendering.md` on the `research/pdf-rendering` branch.
