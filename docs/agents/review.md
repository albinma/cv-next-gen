# The review

Every pull request that is not a draft is reviewed by a read-only agent in a fresh context, and the result is the required check `Review`. `docs/SPEC.md` sections 13 and 15 and ADR 0001 are the decision.

## The parts

```text
.github/workflows/review.yml     runs on pull_request_target, so from main
  checks/review/run.ts           reads the pull request, runs the reviewer,
                                 comments, labels, passes or fails
    checks/review/review.ts      the rules, as pure functions with unit tests
    checks/review/schema.json    the shape of a review
    .claude/agents/reviewer.md   what the reviewer looks for
mise.toml                        the reviewer's pinned Claude Code
```

## What a run does

0. **Auto-merge enabled against the merge policy** is disabled first, whatever follows, and the check fails if that does not work (`docs/agents/merge.md`).
1. **A draft** fails the check without a review. Marking it ready starts one.
2. **The override label** `review-overridden` is on the pull request: the check passes and nothing is reviewed. The earlier findings stay where they are.
3. **Another label changed on a commit that already failed**: it fails again, without a new round. A pass is never taken from an old comment.
4. **Otherwise** the pull request's diff and tree are written outside the working directory, the reviewer reads them, and its review is posted as a comment. The check passes on `pass` and fails on `fail`. A finding that blocks fails the review whatever verdict came with it.
5. **After two failed rounds**, counted by commit, the pull request is labelled `ready-for-human` and waits for the owner.

A run that breaks (no token, no structured review, a timeout) fails the check. It is never read as a pass.

## When your pull request fails the review

Read the comment, fix what blocks or answer it in the pull request description, and push. The push starts a new round. You get two. Never apply `review-overridden`: that label is the owner's alone.

If you delete a test, loosen an assertion, skip a test or raise a threshold, say why in the description. The reviewer fails the pull request otherwise.

## The rules the job keeps

The job holds the reviewer's subscription token, and it is the one job with a secret that reads pull request code. So:

- **Everything it runs comes from `main`**: the workflow, the script, the reviewer's definition and `.claude/settings.json`. A pull request that changes any of them is reviewed by the versions on `main`.
- **It installs nothing of the project.** No `pnpm install`, so `checks/review/` imports nothing but Node's own modules, each other and `checks/merge-policy/policy.ts`. A unit test fails on any other import.
- **The pull request is only ever files to read.** In the copy, every `.claude/` folder and every symbolic link is removed and every `AGENTS.md` and `CLAUDE.md` is renamed, so that it can neither configure the reviewer nor point it at a file outside the copy. The diff still shows what it changed in them.
- **The reviewer has tools that read and nothing else**: `Read`, `Grep`, `Glob`, and `StructuredOutput`, which is how it returns its review. It runs in a mode that refuses whatever would ask for permission, which includes reading outside the folders it is given.
- **A comment that holds a secret is never posted.**

Do not move the review into the CI workflow or give this job a build step: the split is the control.

## Changing the reviewer

- **What it looks for**: edit `.claude/agents/reviewer.md`. It takes effect once merged, because the job reads it from `main`.
- **Its Claude Code version**: the `claude` line in `mise.toml`. It must stay at 2.1.281 or later, because an earlier version can skip `AGENTS.md` without saying so. A unit test fails below that.
- **Its model**: the `model` line of the definition.

Each of these is the owner's merge.

## Known limits

- The reviewer reads the pull request's text, and text can steer a verdict. Pull request creation is restricted to collaborators for that reason (ADR 0001).
- A draft pull request shows a failed `Review` until it is marked ready. That is on purpose: a skipped job would count as passed.
- The override label is not tied to who applied it or to a commit. Agents work under the owner's account, so GitHub cannot tell them apart, and a pull request that carries the label never auto-merges.
