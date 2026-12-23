# Merging

No agent and no person merges an eligible pull request. A policy decides which pull requests are eligible, and GitHub auto-merge merges them once `CI` and `Review` pass. `docs/SPEC.md` section 15 and ADR 0001 are the decision.

**Auto-merge is switched on.** An eligible pull request merges by itself once `CI` and `Review` pass. Every other pull request waits for the owner, and nobody else merges it.

## The parts

```text
.github/merge-policy.yml           the eligible list, and nothing else
.github/workflows/auto-merge.yml   runs on pull_request_target, so from main;
                                   holds the switch, AUTO_MERGE
  checks/merge-policy/run.ts       reads the pull request through the API,
                                   enables or disables auto-merge
    checks/merge-policy/policy.ts  the rules, as pure functions with unit tests
checks/ruleset.json                the ruleset on main and the pull request
                                   creation policy, as they must be
  checks/settings/check.ts         compares them with what GitHub holds
```

## When a pull request is eligible

All of these hold:

- The owner opened it, it is not a draft, and it merges into `main`.
- It does not carry the `review-overridden` label.
- Every path it touches is on the eligible list. A delete touches the path it deletes. A rename touches both the old name and the new one.

Anything else waits for the owner. So does a pull request whose list of changed files GitHub cut short.

## The eligible list

`.github/merge-policy.yml` is a list with one pattern on each line. A pattern is an exact path (`README.md`) or a folder followed by `/**` (`src/lib/**`), and nothing else: no other wildcard, no negation, no comment. A line the script does not understand stops the run. It is never skipped.

The list fails closed. A path nobody put on it waits for the owner, which includes every new top-level directory. Only the owner changes the file, and a pull request that changes it is not eligible.

## What a run does

The workflow runs on every push to a pull request and on every change of its draft state, its labels or its base branch.

1. It reads the pull request and its changed files through the API. It checks out `main` and nothing from the pull request.
2. It reads the policy file from `main` and decides.
3. **Switched off**: it writes the decision to the job summary and stops.
4. **Switched on**: it enables auto-merge on an eligible pull request, naming the commit it judged, and disables it on a pull request that is no longer eligible.

The decision and its reasons are in the job summary of the `Auto-merge` run.

## The rules the job keeps

- **Everything it runs comes from `main`**: the workflow, the script and the policy file.
- **It installs nothing.** No `pnpm install`, so `checks/merge-policy/` imports nothing but Node's own modules, each other and `checks/review/review.ts`. A unit test fails on any other import.
- **The workflow token only reads.** What changes auto-merge is a short-lived token of the owner's GitHub App, made from its private key, for this repository, with pull requests write and contents write.
- **It never merges.** It only switches GitHub auto-merge on or off. The ruleset on `main` still requires `CI` and `Review`.

## The second lock

The auto-merge run can fail, or come after the review. So the review check, which is required and runs on every push and every label, asks the policy the same question. When auto-merge is enabled on a pull request the policy does not allow, it disables it, and it fails if it cannot. That covers a later push that leaves the list, and the `review-overridden` label, which makes the review pass at once.

`pnpm verify` and its list of steps live in `checks/verify.ts`, not under `src/lib/`: the runner of the gates is a gate, so it is not on the eligible list.

## The settings check

`pnpm settings:check` reads the ruleset on `main` and the pull request creation policy from GitHub and fails when they differ from `checks/ruleset.json`. It runs in `CI` on every pull request and every push to `main`, and by hand from the Actions tab. It needs the network and no credential.

GitHub shows the ruleset's bypass list, the security features and the auto-merge setting to an administrator only. No check can read them, so they are lines of the Audit checklist in `docs/RUNBOOK.md`.

When the check fails, a setting was changed by hand. Change it back, or change `checks/ruleset.json` in a pull request the owner merges.
