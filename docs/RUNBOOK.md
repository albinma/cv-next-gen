# Runbook

What is set by hand, and the procedures that are run by hand. `docs/SPEC.md` section 16 lists everything this file will hold.

## GitHub

### What the review workflow needs

`.github/workflows/review.yml` only works once these exist. Each is made by hand:

- **An Actions policy named `review`** (Settings, Actions, Policies). GitHub blocks `pull_request_target` on a public repository unless a policy allows it, and a blocked workflow fails at startup with no job. The policy is active, targets the one workflow path `.github/workflows/review.yml`, and under "Restrict events" allows only `pull_request_target`. Any other workflow that uses the trigger needs its path added.
- **An environment named `review`**, with its deployment branches restricted to `main`. The workflow runs on `pull_request_target`, which runs on `main`, so the restriction holds for every pull request.
- **A secret named `CLAUDE_CODE_OAUTH_TOKEN` in that environment**: the reviewer's subscription token. Make it with `claude setup-token` on the owner's machine. It lasts one year. It was made on 2026-12-22 and expires on 2027-12-22. To rotate it, run `claude setup-token` again and replace the secret's value.
- **A label named `review-overridden`**. Only the owner applies it.
- **The check `Review` required on `main`**, beside `CI`.

## Procedures

### Unset `core.hooksPath` on an existing clone

A clone made before lefthook has `core.hooksPath` set to `.githooks`, a folder that no longer exists. lefthook refuses to install its hooks while the setting is there, so `pnpm install` fails in the `prepare` script. Run this once in the clone:

```
git config --unset-all --local core.hooksPath
pnpm run prepare
```

The second line installs the hooks. `pnpm install` does not do it here: when the dependencies are already up to date, it skips the `prepare` script.

Worktrees share the clone's config, so once is enough for all of them. A new clone never has the setting and needs nothing.

### Start the identifier ledger again when the real content lands

`data/identifiers.yaml` records every identifier Career Data has merged, and the `career` check refuses to let a line on `main` be removed. The fixture identifiers are fake and must not stay in it. The check only compares lines while the ledger's `epoch` is unchanged, so the pull request that replaces the fixtures with the real Career Data also:

1. Changes `epoch` from `fixtures` to `real`.
2. Replaces every line under `identifiers` with the lines of the real entries.

This is done once and is the owner's merge. After it, `epoch` never changes again: an entry that leaves Career Data is marked `retired: true` (`docs/agents/career-data.md`).
