# Career Data

Career Data (see `GLOSSARY.md`) is YAML under `data/career/`, validated by the JSON Schemas in `data/schemas/`. `docs/SPEC.md` section 2 is the decision. It is the owner's real career: the truth of every claim is the owner's, and a change to it never auto-merges.

## Files

| File | Holds |
| --- | --- |
| `data/career/profile.yaml` | the Profile |
| `data/career/skills.yaml` | every Skill |
| `data/career/education.yaml` | every Education entry. An empty list is valid: the site and the resume then leave the section out |
| `data/career/employers/<identifier>.yaml` | one Employer, with its Positions and their Achievements nested |
| `data/career/projects/<identifier>.yaml` | one Project, with its Achievements nested |
| `data/career/projects.yaml` | the Project identifiers, in the order Projects are shown |
| `data/generic-resume.yaml` | the Generic Resume Selection |
| `data/identifiers.yaml` | the identifier ledger |

A file in `employers/` or `projects/` is named after the identifier of its entry. Any other file under `data/career/` fails the check.

## Reading it in code

Read Career Data only through `loadCareerData()` in `src/lib/career-data/load.ts`, and the Selection through `loadGenericResumeSelection()`. Both throw a `CareerDataError` that lists every problem with its file.

The types in `src/lib/career-data/types.gen.ts` are generated from the schemas. After any change to a schema, run `pnpm career:types` and commit the result: a unit test fails on a stale file. Never write a second schema or a hand-written type for Career Data. The same command generates the types of the files beside Career Data, such as the Tailoring.

## The check

`pnpm career:check` validates everything above, and runs as the `career` step of `pnpm verify`. The rules a JSON Schema cannot state live in `checks/career-data/rules.ts`. Each rule has at least one failing fixture in `checks/career-data/fixtures/<rule>/`, a folder of files laid over `fixtures/base/`, and `check.test.ts` states exactly what the check says about each one. A new rule needs its fixture: the test fails without it.

## Order

- Employers and Positions are ordered by the loader, newest first: a current Position (no `end`), then the latest `end`, then the latest `start`. An Employer sorts by its newest Position. File order means nothing.
- Projects follow `data/career/projects.yaml`. Achievements follow file order.
- `data/generic-resume.yaml` lists its Positions in that computed order, and the check rejects any other.
- The `skills` list of `data/generic-resume.yaml` is the Skills the Generic Resume shows. They render grouped by category, each category in the order the list gives.

## Identifiers and the ledger

Every Employer, Position, Project, Achievement, Skill and Education entry has an `id`, unique across all kinds. The Profile has none: there is one.

`data/identifiers.yaml` records every identifier that has ever merged. The check holds it to three rules:

- **Adding an entry** adds a line: `{ id: <identifier>, kind: <kind> }`.
- **Removing an entry** marks its line `retired: true`. The line stays, and the identifier is never used again.
- **A line on `main` is never removed or changed.** The check compares the ledger with the one where the branch left `origin/main`, so it needs that history: `git fetch origin main`.

An identifier is never renamed. To the check a rename is a retired line plus a new one, and that is how it must be written if the owner asks for it.

The `epoch` field is the owner's. It changed once, from `fixtures` to `real`, when the real content replaced the fixtures (`docs/RUNBOOK.md`), and it never changes again.

## Metrics

An Achievement's `metrics` lists every quantity of its sentence, each exactly as the sentence writes it: `"40%"`, `"3 regions"`. The check fails a metric that is not in the sentence verbatim. An Achievement with no quantity has no `metrics` field.
