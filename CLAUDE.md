# cv-next-gen

## Commits and pull request titles

Every commit message and pull request title MUST follow Conventional Commits: `type(scope): subject`, lowercase subject, no trailing period, header at most 72 characters. Research findings are `docs(research): ...` and ADRs are `docs(adr): ...`. A hook and a CI check reject anything else. See `docs/agents/commits.md`.

## Agent skills

### Issue tracker

Issues live in GitHub Issues on `albinma/cv-next-gen` (via the `gh` CLI). The repo and its issues are public: never put Private Material in them. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage roles use their default label names (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
