---
status: accepted
---

# Agents review, a policy decides, GitHub merges

This repo exists partly to show an agentic development process, so review and merge are part of the showcase, not only authoring. We decided that a read-only reviewer agent runs on every pull request that is not a draft, as a required check, and that GitHub auto-merge merges an eligible pull request once the checks pass, with no person approving. No agent ever runs a merge command: a written policy decides which pull requests are eligible, and GitHub does the merging.

The policy fails closed. It is a list of what may auto-merge, and a path nobody classified waits for the owner. A pull request is eligible only if the owner opened it, it is not a draft, and every file it changes, deletes or renames is on the list. Eligible, and nothing else:

- Source code with no visual output: the resolve step, the Application and Tailoring commands, build scripts and the Agent Surface generators.
- The unit tests that sit beside that code.
- The README, `GLOSSARY.md` and research notes.

Everything else always waits for the owner. That includes Career Data, Case Study prose, the Generic Resume Selection, components, styles and tokens, every committed generated artifact (page screenshots and resume page snapshots), `.github/`, `.claude/`, `CLAUDE.md`, `docs/agents/`, `docs/adr/`, the spec, the runbook, the platform and repository configuration, `robots.txt`, the lockfile and the pinned version files, and the merge policy itself.

It also includes every gate. A gate is a check's implementation, its configuration and thresholds, the JSON Schemas, and the fixtures of the Tailoring check and the Case Study number check. An agent's change can therefore never alter the rules that judge it. An ordinary unit test is not a gate, and the reviewer fails a pull request that deletes or weakens one without saying why.

The exact paths live in a policy file, which the auto-merge workflow reads from `main`, never from the pull request. Auto-merge stays off until the scaffold has landed and the policy file names its roots.

A GitHub App owned by the owner enables auto-merge. The built-in workflow token cannot, because a merge it causes starts no workflow run, so `main` would never be checked or deployed.

The owner can override a wrong review with a label. The review check then passes, the findings stay on the pull request, and the pull request never auto-merges.

This departs on purpose from the Claude Code docs, which recommend a fresh-context reviewer agent but leave the merge to a person. Do not "fix" it back to a human merge without reading this.

## Considered Options

- **Claude Approvals and managed Code Review**: the first-party way to let a policy allow a merge with no person. Rejected because both are limited to Team and Enterprise plans, and running cost must stay near zero. The chosen design copies their shape from free parts (a reviewer in GitHub Actions on a subscription token, a ruleset on `main`, GitHub auto-merge) so it can move to them later.
- **Agent reviews, owner merges everything**: the documented default. Rejected because it shows less of the process, and the owner's click adds little on a low-risk change that already passed CI and review.
- **An agent merges directly**: rejected. A merge command in an agent's hands has no policy between the review and `main`.
- **A list of protected paths, with everything else eligible**: the first version of this decision. Rejected after five later decisions each had to add a path, and several paths were found that nobody had classified. A list that fails open merges whatever it forgot.
- **A personal access token to enable auto-merge**: rejected in favour of the App. It expires, it is a standing credential, and the pull request would show the owner enabling auto-merge, which hides that a policy made the call.

## Consequences

- The checks are the only gate on an eligible pull request, so the reviewer and CI must be trusted enough to act on. A weak check is now a merge risk, not a nuisance.
- The reviewer reads pull request text, which can steer its verdict. Pull request creation is restricted to collaborators so that only the owner's changes reach it.
- The ruleset on `main` has no bypass, so the owner also works through pull requests.
- The eligible list is short, and most early build work waits for the owner. A new top-level directory is not eligible until the owner adds it to the policy file.
- The repo layout must keep gates, visual code and content in their own roots, so the policy file stays a few lines.
- Agents work under the owner's account, so the override label and the merge command are kept from them by the committed Claude Code settings, not by GitHub. That is a convention, not a control.
