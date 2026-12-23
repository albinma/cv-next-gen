---
name: tailoring
description: Draft the Tailoring of one Application from Career Data and its saved Job Posting, then render it. Use when the owner asks to tailor a resume, draft a Tailoring or a Cover Letter, or redraft one after Career Data changed.
---

# Tailoring

Draft `tailoring.md` for one Application, render it, and report the **gap list**. A Tailoring selects, reorders and rewords Career Data. It never adds a claim: `GLOSSARY.md` has the terms, `docs/agents/tailoring.md` has the file format and every rule of the check.

Run in the main checkout: a worktree has no `private/`.

## The two sources

Everything you write comes from exactly two sources:

1. **Career Data**: the YAML under `data/career/`.
2. **The Job Posting**: `posting.md` in the Application folder the owner names, under `private/applications/`.

Raw career material, Case Study prose under `data/case-studies/`, the web, your memory of the owner and the contact file are all outside the two sources. Leave them unread. A fact that is in neither source does not exist for this draft.

**An empty posting stops the run.** If `posting.md` is missing, or holds nothing but front matter and whitespace, write nothing, tell the owner to paste the posting text into it, and end.

## Steps

1. **Read the two sources in full.** Done when you have read `posting.md`, every file under `data/career/`, and `docs/agents/tailoring.md`.

2. **List the requirements.** Write down every requirement and stated preference of the posting. For each, find the Achievements and Skills in Career Data that support it, by identifier. Done when every requirement is either supported by at least one identifier or marked as a gap.

3. **Write `tailoring.md`** in the Application folder, in the format of `docs/agents/tailoring.md`:
   - **Select** the Positions, Achievements, side projects and Skills that support the requirements, strongest first within each entry. Omit freely: the review report shows the owner every omitted Position and the gap it leaves.
   - **Reword** an Achievement only when the Rewording says the same thing in the posting's terms. Keep every listed metric verbatim. Keep the strength of the verb: "contributed to" stays a contribution. One Achievement, one sentence, under its owner.
   - **Summary**: reword it toward the posting, from words Career Data already holds.
   - **Cover Letter**: write the text as the body, plain paragraphs separated by blank lines, and the furniture as `coverLetter.greeting` and `coverLetter.closing`. The owner's name is added under the closing, and the letter shows no date. Every number in the text is a listed metric of a selected Achievement, written as the metric lists it. Leave the body empty when the owner asked for no letter.
   - A gap stays a gap. Leave it out of the resume and the letter.

4. **Render**: `pnpm app render <the Application folder>`. It runs the check first and writes the PDFs and `out/review.md` only on a pass.
   - Exit 0: go to step 5.
   - Exit 1: the Tailoring failed the check or went over a page cap (two pages for the resume, one for the letter). Fix the Tailoring and render again: restore the metric, drop the added quantity or name, cut the weakest Achievement. You have **three attempts** in all. After the third failure, stop and show the owner the failures exactly as printed.
   - Exit 2: the call or the contact file is wrong. That is the owner's to fix. Show the line printed and stop.

   A failure is fixed in `tailoring.md` and nowhere else. The rules under `checks/tailoring/`, the schemas and Career Data stay as they are: a claim that Career Data lacks is a gap, and you report it.

5. **Report in chat**, and store none of it:
   - **The gap list**: every requirement of the posting with no supporting Achievement or Skill, in the posting's own words. For each, say that it closes only by a pull request to Career Data followed by a redraft.
   - Where the render wrote its files, and that `out/review.md` shows every Rewording beside its canonical sentence for the owner to read.
   - Any Rewording you are unsure kept the meaning.

## Approval is the owner's

`pnpm app approve` freezes Sent Documents, and only the owner runs it. Never run it, and never suggest a way around its typed confirmation. Your run ends at the report of step 5.

## Private Material

The posting, the Tailoring and everything under `out/` are Private Material. They stay under `private/`: keep company names, roles and posting text out of commits, issues, pull requests and any file outside that folder (`docs/agents/private-material.md`).
