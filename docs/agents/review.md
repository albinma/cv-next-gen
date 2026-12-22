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

1. **The override label** `review-overridden` is on the pull request: the check passes and nothing is reviewed. The earlier findings stay where they are.
2. **Another label changed**: the verdict this commit already has is repeated, without a new review.
3. **Otherwise** the pull request's diff and tree are written outside the working directory, the reviewer reads them, and its review is posted as a comment. The check passes on `pass` and fails on `fail`. A finding that blocks fails the review whatever verdict came with it.
4. **After two failed rounds**, counted by commit, the pull request is labelled `ready-for-human` and waits for the owner.

A run that breaks (no token, no structured review, a timeout) fails the check. It is never read as a pass.

## When your pull request fails the review

Read the comment, fix what blocks or answer it in the pull request description, and push. The push starts a new round. You get two. Never apply `review-overridden`: that label is the owner's alone.

If you delete a test, loosen an assertion, skip a test or raise a threshold, say why in the description. The reviewer fails the pull request otherwise.

## The rules the job keeps

The job holds the reviewer's subscription token, and it is the one job with a secret that reads pull request code. So:

- **Everything it runs comes from `main`**: the workflow, the script, the reviewer's definition and `.claude/settings.json`. A pull request that changes any of them is reviewed by the versions on `main`.
- **It installs nothing of the project.** No `pnpm install`, so `checks/review/` imports nothing but Node's own modules and each other. A unit test fails on any other import.
- **The pull request is only ever files to read.** Its `.claude/` folders and every symbolic link are removed from the copy first, so that it can neither configure the reviewer nor point it at a file outside the copy.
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
- A draft pull request is not reviewed, and its skipped check counts as passed. A draft cannot merge, and marking it ready starts the review.
