# Commits and pull request titles

Every commit message and every pull request title in this repo follows [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/). This is mandatory for people and agents alike. Pull requests are squash merged and the pull request title becomes the commit on `main`, so the title matters as much as the commits.

## The rules

```
type(scope): subject

optional body

optional trailers
```

- **Type** is one of `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`. No other types.
- **Scope** is optional and free-form. Use it when it tells the reader where the change is.
- **Subject** starts with a lowercase letter, uses the imperative ("add", not "added" or "adds"), and has no period at the end. Glossary terms keep their capitals after the first word.
- **Header** (the whole first line) is at most 72 characters.
- The second line is blank. The body is free-form. Trailers such as `Co-Authored-By` stay.
- A `!` before the colon marks a breaking change: `feat(schema)!: drop the summary field`.
- Merge commits are not checked. A revert is written as `revert: ...`, not as the `Revert "..."` text that git and GitHub generate.

## Which type to use

| Change | Header |
| --- | --- |
| Research findings | `docs(research): add hosting platform findings` |
| An ADR | `docs(adr): record the merge policy` |
| Glossary or other docs | `docs: sharpen the Career Data definition` |
| GitHub Actions and other CI | `ci: enforce conventional commits` |
| A new capability of the site or resume | `feat(resume): render the Generic Resume as PDF` |
| A bug fix | `fix(site): stop the header overlapping on mobile` |
| Dependencies, config, housekeeping | `chore: update dependencies` |

Research and ADRs are documentation. There is no `research` or `adr` type: use the scope.

Branch names are not checked and need not match the type.

## How it is enforced

- `commitlint.config.js` holds the rules, and [commitlint](https://commitlint.js.org) checks a message against them. One rule is the repo's own: only the first letter of the subject must be lowercase. `checks/commit-message/commitlint.test.ts` pins the rules with examples of each.
- `lefthook.yml` runs commitlint on every local commit, on Windows, Linux and macOS alike. `pnpm install` installs the hook through the root `prepare` script, so a new clone needs no other setup. Worktrees share the clone's hooks, but a branch only has the hook once it contains `lefthook.yml`: rebase older branches onto `main`.
- A clone made before lefthook must unset `core.hooksPath` once. See `docs/RUNBOOK.md`.
- `.github/workflows/ci.yml` runs commitlint on the title and on every commit of each pull request. This check is the real gate. The hook only gives a faster answer. `pnpm verify` lints the commits too, but not the title, which only exists on GitHub.

To check a message by hand: `echo "docs: fix a typo" | pnpm exec commitlint`
