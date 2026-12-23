# Runbook

What is set by hand, and the procedures that are run by hand. `docs/SPEC.md` section 16 lists everything this file will hold.

## GitHub

### What the review workflow needs

`.github/workflows/review.yml` only works once these exist. Each is made by hand:

- **An Actions policy named `review`** (Settings, Actions, Policies). GitHub blocks `pull_request_target` on a public repository unless a policy allows it, and a blocked workflow fails at startup with no job. The policy is active, targets the one workflow path `.github/workflows/review.yml`, and under "Restrict events" allows only `pull_request_target`. It also targets `.github/workflows/auto-merge.yml`, which uses the same trigger. Any other workflow that does needs its path added.
- **An environment named `review`**, with its deployment branches restricted to `main`. The workflow runs on `pull_request_target`, which GitHub always runs from `main`, whatever branch the pull request merges into. The restriction is what keeps a workflow pushed on any other branch away from the secret: its jobs are refused before a step runs. Both were tested on 2026-12-22, the second with and without `deployment: false`.
- **A secret named `CLAUDE_CODE_OAUTH_TOKEN` in that environment**: the reviewer's subscription token. Make it with `claude setup-token` on the owner's machine. It lasts one year. It was made on 2026-12-22 and expires on 2027-12-22. To rotate it, run `claude setup-token` again and replace the secret's value.
- **A label named `review-overridden`**. Only the owner applies it.
- **The check `Review` required on `main`**, beside `CI`.

### What the auto-merge workflow needs

`.github/workflows/auto-merge.yml` is switched on and needs all of these. Each is made by hand:

- **Its path in the Actions policy `review`**, as above. Without it the workflow fails at startup on every pull request.
- **A GitHub App**, owned by the owner. Settings of the owner's account, Developer settings, GitHub Apps, New GitHub App. No webhook. Repository permissions: Pull requests, read and write, and Contents, read and write. Nothing else. "Only on this account". After creating it: generate a private key, then install the App on this repository only.
- **An environment named `merge`**, with its deployment branches restricted to `main`. The workflow created it unrestricted on its first run, so restrict it before the key goes in.
- **A variable named `MERGE_APP_CLIENT_ID` in that environment**: the App's client ID. It is not a secret.
- **A secret named `MERGE_APP_PRIVATE_KEY` in that environment**: the whole private key file, from the first line to the last. The owner keeps the file in their password manager. To rotate it, generate a new key on the App's page, replace the secret, then delete the old key there.
- **"Allow auto-merge"** enabled in the repository settings (General, Pull Requests).

A red `Auto-merge` run on an eligible pull request means the App, its key, its installation or the "Allow auto-merge" setting is wrong. Nothing merges by itself until it is fixed. The first pull request that merged this way was number 93, on 2026-12-22.

The switch is the line `AUTO_MERGE` in the workflow file. It was switched on in the pull request that closes issue 65. To stop auto-merge at once, untick "Allow auto-merge": no pull request is needed, and the run of an eligible pull request then fails, which is harmless, until the line says `off` again or the setting is back.

### The ruleset and the pull request creation policy

`checks/ruleset.json` is what they must be, and the `settings` job of `CI` fails when GitHub holds anything else (`docs/agents/merge.md`):

- **The ruleset `main`**: active, on the default branch, no bypass. It requires a pull request, squash merge only, and exactly two checks: `CI` and `Review`.
- **Pull request creation restricted to collaborators** (Settings, General, Pull Requests).

To run the check by hand after changing a setting: Actions, CI, Run workflow.

### Settings no check can read

GitHub shows these to an administrator only, so no check reads them. Each is a line of the Audit checklist:

- The ruleset `main` has an empty bypass list.
- Secret scanning and push protection are enabled.
- CodeQL default setup is configured.
- Dependabot alerts are enabled, and Dependabot security updates and version updates are not.
- "Allow auto-merge" is enabled, as long as the switch in the workflow is on.
- The environments `review` and `merge` are restricted to `main`.
- The Actions policy `review` allows `pull_request_target` for the review and auto-merge workflows and for nothing else.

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

### The check from outside

Run it after the zone is set up, and again after cutover (`docs/SPEC.md` sections 4 and 16). It has not been run yet: it needs a deployed hostname. Until cutover, `<host>` is `next.albinma.com`.

It checks what no gate in CI can see: that the AI Crawler settings of the zone apply to the Worker on its custom domain (item 7 of section 21). If either step fails, stop and ask the owner. No fallback is decided.

1. `curl https://<host>/robots.txt`. The answer is Cloudflare's block that disallows the training crawlers, and then `src/site/public/robots.txt` unchanged. Nothing else.
2. Fetch the main page as each agent a person triggers, with the user agent string its vendor documents: `ChatGPT-User`, `Claude-User` and `Perplexity-User`.

   ```
   curl -s -o page.html -w "%{http_code}\n" -A "<user agent>" https://<host>/
   ```

   Each answers 200 with the page itself: the file holds the owner's name and is not a challenge page.

Record the date of each run here, with the values the AI Crawler settings had.
