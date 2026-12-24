# cv-next-gen

## Commits and pull request titles

Every commit message and pull request title MUST follow Conventional Commits: `type(scope): subject`, lowercase subject, no trailing period, header at most 72 characters. Research findings are `docs(research): ...` and ADRs are `docs(adr): ...`. A hook and a CI check reject anything else. See `docs/agents/commits.md`.

## Never merge

No agent runs `gh pr merge` or applies the `review-overridden` label, whatever its settings allow. A policy decides and GitHub merges. Before changing `.github/merge-policy.yml`, `checks/ruleset.json` or the auto-merge workflow: only the owner changes the rules. See `docs/agents/merge.md` and `docs/adr/0001-agents-review-a-policy-decides-github-merges.md`.

## Review

A read-only reviewer checks every pull request, and its verdict is a required check. Before deleting or weakening a test, and when a review fails: say why in the pull request description, and fix or answer what blocks. See `docs/agents/review.md`.

## Supported Agents and skills

This file is the one instruction file for every Supported Agent (Claude Code, Codex, Gemini CLI, Cursor). Never add a `CLAUDE.md` or a `GEMINI.md`: either one makes its agent stop reading this file.

Skills live in `.agents/skills/`. `.claude/skills/` is a generated copy: never edit it, run `node scripts/sync-skills.mjs` after any change to a skill. The vendored skills (listed in `.agents/skills/UPSTREAM.json`) are never edited here at all. See `docs/agents/skills.md`.

## Platforms

Everything must run on native Windows, Linux and macOS: no shell in package scripts, no symlinks, paths through `node:path`. See `docs/agents/platforms.md`.

## Private Material

Nothing under `private/` is ever committed, and no value from the contact file appears in a tracked file. Two guards in the pre-commit hook enforce this, and CI repeats the first. Never bypass them with `--no-verify`. Work that reads `private/` runs in the main checkout: a worktree does not have it. See `docs/agents/private-material.md`.

## Career Data

Career Data is YAML under `data/career/`, read only through the typed loader. Before adding, removing or reordering an entry, or changing a schema in `data/schemas/`: identifiers are permanent and recorded in a ledger. See `docs/agents/career-data.md`.

## The Tailoring check

`pnpm app check` says whether a Tailoring adds a claim that is not in Career Data. It is plain code with fixed rules, and the only gate. Before adding or changing a rule, the quantity list or the Tailoring schema: a rule needs a failing fixture, and the fixtures are fake. `pnpm app render` runs it first, with no way to skip it. Before drafting a Tailoring, use the `tailoring` skill. See `docs/agents/tailoring.md`.

## Applications

`pnpm app new` scaffolds an Application under `private/applications/`, `pnpm app list` shows each with its Application Status, and `pnpm app approve` freezes its Sent Documents. Never run `pnpm app approve`, and never feed its typed confirmation: only the owner approves. Before changing a command, the record schema or the manifest: `list` reports and never repairs, and the tests use fake Applications only. See `docs/agents/applications.md`.

## Resume rendering

Typst renders the resume from a resolved document, and committed page snapshots gate it. Before changing the template, a token, a font, the Typst pin, or anything the Generic Resume shows: the snapshots must be regenerated. See `docs/agents/resume.md`.

## The site

Astro builds the site from Career Data, with nothing inline and every style value a token. Before adding or changing a page, a component, a style, a token or `_headers`: the build gates and the committed screenshots must still pass, and the screenshots are regenerated in a container. See `docs/agents/site.md`.

## Previews and deploys

A pull request gets a preview and a merge to `main` deploys, from workflows that run from `main`. Before changing `.github/workflows/deploy.yml`, `.github/workflows/preview-cleanup.yml`, `checks/deploy/` or `wrangler.jsonc`: no job that holds the deploy token installs the project or runs anything a pull request built. See `docs/agents/deploy.md`.

## Agent skills

### Issue tracker

Issues live in GitHub Issues on `albinma/cv-next-gen` (via the `gh` CLI). The repo and its issues are public: never put Private Material in them. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage roles use their default label names (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
