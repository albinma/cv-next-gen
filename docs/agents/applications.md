# Applications: the record, the list and approval

An Application (see `GLOSSARY.md`) is one folder under `private/applications/`. Three commands work on it: `pnpm app new` scaffolds it, `pnpm app list` shows every one with its Application Status, and `pnpm app approve` freezes its Sent Documents. `docs/SPEC.md` section 9 is the decision.

Every Application is Private Material. The commands run on a real one in the main checkout only, CI never does, and no company, role or posting text goes into a tracked file, an issue or a pull request (`docs/agents/private-material.md`).

## The parts

```text
pnpm app new <company> <role> <link>   src/lib/application/new.ts
pnpm app list                          src/lib/application/list.ts
pnpm app approve <Application>         src/lib/application/approve.ts
  what it asks git                     src/lib/application/repo.ts
  the check and the render             src/lib/tailoring/render.ts
  the manifest                         src/lib/application/manifest.ts

the record                             src/lib/application/record.ts
  its schema                           data/schemas/application.schema.json
the manifest's schema                  data/schemas/sent-manifest.schema.json
the clock and the terminal             src/lib/app/app.ts
```

## The folder

`private/applications/<YYYY-MM-DD>-<company-slug>-<role-slug>/`. The date is the day the folder was created. It is an identifier, not the date applied.

```text
application.yaml     the record
posting.md           the Job Posting, with the original link in front matter
tailoring.md         the Tailoring
out/                 working renders and the review report
sent/                Sent Documents, present only after approval
```

## The record

`application.yaml` is the only copy of the Application Status. There is no central log.

| Field | Holds |
| --- | --- |
| `company` | the company, as the owner writes it. Approval asks for it, typed |
| `role` | the role, as the Job Posting names it |
| `posting` | the original link of the Job Posting, `http` or `https` |
| `status` | `drafting`, `applied`, `interviewing`, `rejected`, `offer` or `withdrawn` |
| `applied` | the date applied, `YYYY-MM-DD`. Optional: approval sets it |
| `source` | where the lead came from, free text. Optional |
| `notes` | free text. Optional |

- **This is the full field list, decided with the owner** (`docs/SPEC.md` section 22). The schema rejects any other field. Anything else the owner wants to keep goes in `notes`.
- The owner changes the status by hand. There is no status command, no transition rule and no history. The one automated change is approval: `drafting` to `applied`, with the date.
- After a change to either schema, run `pnpm career:types` and commit the result. Both schemas are gates: a change is the owner's merge.

## `pnpm app new`

`pnpm app new "<company>" "<role>" <posting link>` creates the folder, a record with the status `drafting`, and a `posting.md` that holds the link and no text. The owner pastes the posting text. Nothing is scraped and nothing is drafted.

It exits 0 when the folder was created, 1 when the folder already exists (nothing is written over), and 2 when the call is wrong: a missing argument, a link that is not `http` or `https`, or a name with no letter or digit to make a slug from.

## `pnpm app list`

It prints one row per Application, newest folder first: company, role, status, date applied, and the days since that date. Nothing is stored for it.

It also validates every record against the schema, and checks every `sent/` folder against its manifest. It flags a record the schema rejects, a date applied the calendar does not have, a missing manifest, a missing file, a file whose hash differs, and a file the manifest does not list. It exits 1 when anything is flagged.

**It reports and never repairs.** Do not add a flag that fixes what it finds: a `sent/` folder that no longer matches is evidence, and the owner decides what happens to it.

## `pnpm app approve`

**Only the owner runs it.** No agent runs `pnpm app approve`, pipes an answer into it, or suggests a way around its confirmation. The tailoring skill ends at the review report.

`pnpm app approve <the Application folder> [--date YYYY-MM-DD]` refuses, and writes nothing, unless all of these hold:

- the status is `drafting`;
- `git status` reports nothing. Ignored paths, `private/` among them, do not count. A file that is not tracked does count: Career Data is read from disk, so a stray file under `data/career/` would otherwise reach a Sent Document without being in the recorded commit;
- `HEAD` is an ancestor of `origin/main`, as the local clone has it. Fetch first if `main` has moved;
- `sent/` does not exist;
- `posting.md` and `tailoring.md` exist;
- the Tailoring passes the check.

Then it asks the owner to type the company name of the record, exactly. It asks at a terminal only: with no terminal on both ends, as in an agent's shell or behind a pipe, it refuses. There is no flag for it.

On a match it:

1. copies `tailoring.md` and `posting.md` into the new folder, and renders from that copy of the Tailoring, check included. It never copies a PDF from `out/`;
2. writes the documents, the resolved JSON and the manifest;
3. renames the finished folder to `sent/` and marks every file read-only;
4. sets the status to `applied` and `applied` to today, or to the date `--date` gives. Comments and other fields of the record stay as they are.

The folder is built as `sent.partial/` and renamed at the end, so `sent/` is whole or absent. Just before the rename every refusal is asked again, and `HEAD` must still be the commit read before the question: a repo or a record that changed while the owner sat at the prompt refuses, and nothing is kept. It exits 0 when the Sent Documents were frozen, 1 on a refusal or a failed render, and 2 when the call or the contact file is wrong.

There is no command to undo an approval. Documents approved but never sent are removed by the owner: delete `sent/` by hand and set the status back.

## Sent Documents

`sent/` is self-contained:

| File | Holds |
| --- | --- |
| `<Owner Name> - Resume.pdf` | the Tailored Resume. The name carries no company |
| `<Owner Name> - Cover Letter.pdf` | the Cover Letter. Only when the Tailoring has text |
| `tailoring.md`, `posting.md` | the copies the documents were rendered from |
| `resume.json`, `cover-letter.json` | the resolved documents, as rendered |
| `manifest.yaml` | `commit` (the Career Data commit, `HEAD`), `typst` (the pinned version), `approved` (the time, in UTC) and `files` (the SHA-256 hash of every other file, by name) |

The commit is in the manifest only, never inside a PDF. A PDF is traced back by its hash. An Application has at most one set of Sent Documents: a second send for the same role is a new Application folder, with a note that points at the first.

## Tests

`src/lib/application/*.test.ts` run every command against a fake private folder in the temp directory, with the fake Career Data of `checks/tailoring/fixtures/`, a fake repo (`fake.ts`) and made-up companies. They cover each refusal of approval and the hash mismatch report. `repo.test.ts` runs the real git questions against a repo it creates.

- Never put a real company, role, posting or contact value in a test, and never copy a real Application into one.
- Nothing in `src/lib/application/` reads the clock. A date or a time is an argument, read once in `src/lib/app/app.ts`, and the clock lint fails a read anywhere else.
