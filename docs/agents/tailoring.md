# The Tailoring: the check, the render and the skill

A Tailoring (see `GLOSSARY.md`) may select, reorder and reword Career Data, and never add a claim that is not in it. The Tailoring check is the plain code that says so, the same way every time. `docs/SPEC.md` section 8 and ADR 0006 are the decision. No model passes or fails a Tailoring.

A skill drafts the Tailoring, the check gates it, and `pnpm app render` turns it into a Tailored Resume and a Cover Letter with a review report for the owner.

## The parts

```text
pnpm app check <tailoring.md>      src/lib/app/app.ts
  readTailoring()                  src/lib/tailoring/read.ts
    the front matter               data/schemas/tailoring.schema.json
  checkTailoring()                 checks/tailoring/check.ts
    the rules                      checks/tailoring/rules.ts
    the quantity extractor         checks/tailoring/quantities.ts

pnpm app render <Application>      src/lib/tailoring/render.ts
  the check, first                 as above
  readContact()                    src/lib/tailoring/contact.ts
  resolveTailoredResume()          src/lib/resume/resolve.ts
  resolveCoverLetter()             src/lib/resume/resolve.ts
    the resolved documents         data/schemas/resolved-resume.schema.json
                                   data/schemas/resolved-cover-letter.schema.json
  renderPdf(), renderCoverLetter() src/lib/resume/render.ts
    the templates                  src/resume/resume.typ, src/resume/cover-letter.typ
  reviewReport()                   src/lib/tailoring/report.ts

the drafter                        .agents/skills/tailoring/SKILL.md
```

The command takes one path: a Tailoring file, or the folder that holds a `tailoring.md`. It reads Career Data through the typed loader, prints one line per problem, and exits 0 on a pass, 1 on a Tailoring that fails and 2 on a call that is wrong. There is no flag to skip a rule.

A real Tailoring is Private Material, so the command runs on one in the main checkout only, and CI never does (`docs/agents/private-material.md`).

## The Tailoring file

One markdown file. The front matter is YAML and the body is the Cover Letter text. An empty body means no letter.

```yaml
---
positions: # the Selection, newest first
  - id: <Position identifier>
    achievements: [<Achievement identifier>, ...]
projects: # optional: the Projects section, side projects only
  - id: <Project identifier>
    achievements: [<Achievement identifier>, ...]
skills: # the Skills list
  - <Skill identifier>
  - { id: <Skill identifier>, alias: <an alias of that Skill> }
rewordings: # optional: Achievement identifier to one sentence
  <Achievement identifier>: <the Rewording>
summary: <the Rewording of the profile summary> # optional
coverLetter: # the furniture, which the check never reads
  greeting: Dear hiring team,
  closing: Kind regards,
---

The Cover Letter text: plain paragraphs, a blank line between them.
```

- The schema rejects an unknown field, so there is no way to write a title, a date or a headline.
- A Rewording and the summary are each one line. Write a long one as a `>-` block.
- An Achievement with no Rewording renders its canonical sentence, and the check has nothing to say about it.
- **The furniture is a greeting and a closing, and nothing else.** This is decided, with the owner (`docs/SPEC.md` section 22). The letter shows the top of the resume, the greeting, the text, the closing and the owner's name. It shows no date and no recipient block, so there is no `date` field to forget. The schema rejects any other field, and requires both when `coverLetter` is there.
- The Cover Letter text is plain. A blank line ends a paragraph, the lines of a paragraph are joined, and nothing in it is markup.
- Text with no `coverLetter` fails the render. Furniture with no text is no letter.

## The rules

| Rule | What fails |
| --- | --- |
| `file`, `yaml`, `schema` | a file with no front matter, front matter that is not YAML, or YAML the schema rejects. Nothing else runs on such a file |
| `identifiers` | an identifier that is not a Position, Project, Achievement or Skill in Career Data, or an alias the Skill does not have |
| `selection` | an Achievement listed under a Position or Project that does not own it, a Project done under a Position in the Projects section, anything listed twice |
| `position-order` | a Selection whose Positions are not in the computed order |
| `metrics` | a Rewording missing a metric listed on its Achievement, verbatim |
| `quantities` | a quantity in a Rewording that is not in the canonical sentence |
| `skills` | a Skill named in a Rewording that is neither in the canonical sentence nor referenced by the owner |
| `names` | a capitalised word after the first word of a Rewording that is neither in the canonical sentence nor in the name of the owning Employer or Project |
| `summary` | in a reworded summary: a number that is not a listed metric of an Achievement in this Selection, a count of years above what the Position dates give, or a name that is neither in Career Data nor in the canonical summary |
| `cover-letter` | in the Cover Letter text: the number rule of the summary, and nothing else |

`selection` is not in the table of the spec. It enforces two sentences of the same section: a Rewording is rendered under its owner with no moving, and the Projects section holds side projects only.

## How the rules read text

Each of these is a fixed definition, so that the same text always gives the same answer.

- **A quantity** is a digit token or a word from the fixed lists in `checks/tailoring/quantities.ts`. A digit token is a whole run of characters that holds a digit, with the punctuation around it dropped: `30%`, `1,200`, `p99`, `$5M`. So `30%` and `30` are two quantities, and `3-region` does not match `3 regions`.
- **The quantity words** are the ones the spec names, with their inflected and multiplier forms written out beside them: `doubled`, `doubling`, `halved`, `dozens`, `hundreds`, `tens`, `twice`, `thrice`, `tenfold`. A word is matched whole, in any case, and compared as written: `doubled` in a Rewording does not match `double` in the canonical sentence. Left off the lists on purpose, because they are ordinary words far more often than quantities: `once`, `one`, `single`, `couple`, `second` and the other ordinals, `quarter` and `percentage`. `halfway` only contains a listed word and is not a quantity. On the lists, although each can be a plain noun: `doubles`, `halves`, `nines`. A Rewording that needs one of those in its other sense has to be written another way.
- **A Skill is named** when the text writes its display name or one of its aliases, in the case Career Data writes it, and not inside a longer word. `Go` names the Skill, `go` and `Google` do not. A named Skill is judged by the `skills` rule alone, whatever digits or capitals its name holds.
- **The owner** of an Achievement is the Project that owns it, or else the Position. Its Employer is the Employer of that Position, or of the Position its Project was done under. The `skills` rule reads the owner's Skill references. The `names` rule allows each word of the Employer's name and of the owning Project's name.
- **A name in the summary** is a capitalised word that does not start a sentence, other than the pronoun `I` (`I'm` and `I've` included). It passes when it is a word of an Employer name, a Project name or a Position title, part of a Skill name, an alias or a listed metric of this Selection, or a word of the canonical summary: a word the owner already wrote there is not a new claim. Anything else fails, an acronym included: `AI` passes only when it is a Skill, an alias or in the canonical summary.
- **A number in the summary or the Cover Letter text** passes when it is written inside a listed metric, exactly as the metric lists it, or inside the name of a Skill, an Employer or a Project.
- **Years of experience** are written `N years` or `N+ years`. This is decided, with the owner: N may be at most the months that at least one Position covers, in whole years: a gap between Positions does not count, and a month two Positions share counts once. A current Position runs to the month the check is run in. That month is an argument of the rules, which never read the clock. `src/lib/app/app.ts` reads it once and passes it in, and the clock lint fails a read anywhere in `checks/tailoring/` or `src/lib/tailoring/`. So the answer for one Tailoring and one Career Data changes only when a new month raises the count, and only from fail to pass.

## Known limits

The owner has accepted each of these, and the owner's review covers them: the review report shows every Rewording beside its canonical sentence.

- The check cannot tell whether a Rewording kept the meaning, or whether it is one sentence. The schema only holds it to one line.
- A Skill is matched in the case Career Data writes it, so a lowercase term passes, whether or not it is in the Skill vocabulary.
- A number in the summary or the Cover Letter text must be written as the metric lists it: `4 teams`, not `four teams`. A digit in the name of the company applied to fails in the Cover Letter text, because only the furniture is exempt.
- A title, or a word of the canonical summary, may be used in a reworded summary for something it did not mean there.
- The first word of a Rewording, and the first word of each sentence of the summary, is never read as a name. `Built tools. Initech veteran.` passes as a summary.
- A quantity or a name that the canonical sentence has may be used again for something else.

## The render

`pnpm app render <the Application folder, or its tailoring.md>` writes into `out/` beside the Tailoring:

| File | Holds |
| --- | --- |
| `resume.pdf` | the Tailored Resume: two pages at most |
| `cover-letter.pdf` | the Cover Letter: one page. Only when the Tailoring has text |
| `review.md` | the review report |

- **The check runs first, and nothing turns it off.** The command takes one path and no flag: anything that starts with `-` is a wrong call. A Tailoring that fails writes nothing.
- **Every render removes those three files first.** So `out/` never holds a document from a Tailoring that has stopped passing, and never a resume beside a letter that failed.
- It exits 0 when the documents were written, 1 when the Tailoring fails the check or cannot be rendered (a page cap, text with no furniture), and 2 when the call is wrong or the contact file cannot be used. The skill fixes a 1 and stops on a 2.
- It requires the contact file (`docs/agents/private-material.md`) and a Tailoring under `private/`. The renderer refuses to write either document anywhere else.
- The PDF timestamp is the committer time of `HEAD`, as for the Generic Resume. A render on a dirty tree is allowed.
- A render into `out/` is a working render. The Sent Documents come from `pnpm app approve`, which renders again from scratch and is the owner's to run: `docs/agents/applications.md`.
- A render of a real Tailoring runs in the main checkout only. CI renders fake ones, into a fake private folder: `src/lib/tailoring/render.test.ts`.

**The review report** is what the owner reads before approving: the check result and its month, the summary beside the canonical one, every Rewording beside its canonical sentence under the heading its owner has on the resume, every omitted Position, and every stretch of more than six months that no Position on the resume covers. Omissions and gaps are reported, never failed. A gap runs up to the month of the render, so a resume whose newest Position was omitted shows it. The time before the first selected Position is not a gap.

## The skill

`.agents/skills/tailoring/` drafts a Tailoring in any Supported Agent, with no model API call. It reads Career Data and the saved Job Posting and nothing else, refuses an empty posting, renders, fixes its own failures for three attempts, and reports the gap list in chat. It never edits a rule or Career Data to pass, and never approves. Change it under `.agents/skills/tailoring/` and run the copy (`docs/agents/skills.md`).

## Fixtures

Everything under `checks/tailoring/fixtures/` is fake: `career/` is a small Career Data folder, `clean/` holds the Tailorings that pass, and every other folder is named after a rule and holds Tailorings that fail it. `check.test.ts` states exactly what the check says about each one, and fails when a rule has no failing fixture, when a fixture fails for another rule than its folder names, or when a fixture on disk is not listed.

- **A new rule needs its fixture first.** Add the folder and the expected lines, watch the test fail, then write the rule.
- Never put a real name, Employer or contact value in a fixture, and never copy a real Tailoring into one.
- The rules, the fixtures, the quantity list and the schema are gates: a change to any of them is the owner's merge.

After a change to `data/schemas/tailoring.schema.json`, run `pnpm career:types` and commit the result.
