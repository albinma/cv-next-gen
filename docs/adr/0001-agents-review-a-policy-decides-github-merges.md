---
status: accepted
---

# Agents review, a policy decides, GitHub merges

This repo exists partly to show an agentic development process, so review and merge are part of the showcase, not only authoring. We decided that a read-only reviewer agent runs on every eligible pull request as a required check, and that GitHub auto-merge merges the pull request once the checks pass, with no person approving. No agent ever runs a merge command: a written policy decides which pull requests are eligible, and GitHub does the merging.

Pull requests that touch a protected path never get auto-merge and always wait for the owner: Career Data, `.github/`, `.claude/`, `CLAUDE.md`, the platform and repository configuration (the Wrangler configuration, the `_headers` file, the ruleset file and the setup runbook), and the merge policy itself. An agent's change can therefore never alter the rules that judge it.

This departs on purpose from the Claude Code docs, which recommend a fresh-context reviewer agent but leave the merge to a person. Do not "fix" it back to a human merge without reading this.

## Considered Options

- **Claude Approvals and managed Code Review**: the first-party way to let a policy allow a merge with no person. Rejected because both are limited to Team and Enterprise plans, and running cost must stay near zero. The chosen design copies their shape from free parts (a reviewer in GitHub Actions on a subscription token, a ruleset on `main`, GitHub auto-merge) so it can move to them later.
- **Agent reviews, owner merges everything**: the documented default. Rejected because it shows less of the process, and the owner's click adds little on a low-risk change that already passed CI and review.
- **An agent merges directly**: rejected. A merge command in an agent's hands has no policy between the review and `main`.

## Consequences

- The checks are the only gate on an eligible pull request, so the reviewer and CI must be trusted enough to act on. A weak check is now a merge risk, not a nuisance.
- The reviewer reads pull request text, which can steer its verdict. Pull request creation is restricted to collaborators so that only the owner's changes reach it.
- The ruleset on `main` has no bypass, so the owner also works through pull requests.
