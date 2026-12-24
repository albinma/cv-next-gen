# Runbook

What is set by hand, and the procedures that are run by hand. `docs/SPEC.md` section 16 lists everything this file will hold.

## Cloudflare

All of this was set by hand on 2026-12-22, in the owner's account, which holds the zone `albinma.com`. No check reads any of it.

### The Worker and the temporary hostname

- **A Worker named `albinma-com`**, the name in `wrangler.jsonc`: static assets only, workers.dev off, no routes. The deploy token cannot create a Worker, so the owner made it with their own login: `pnpm exec wrangler login`, one `pnpm exec wrangler deploy` of a placeholder page, then `pnpm exec wrangler logout`. The placeholder is what the Worker serves until the first deploy from CI. To rebuild the Worker, do the same.
- **The custom domain `next.albinma.com`**, the temporary hostname until cutover. Workers & Pages, the Worker, Settings, Domains & Routes, Add, Custom Domain. It is attached for production only, not for previews. Cloudflare adds the DNS record and a certificate for that one hostname. Detaching the domain leaves the certificate behind: remove it under SSL/TLS, Edge Certificates.
- **A preview is served on the workers.dev preview address**, not on the custom domain. The preview made by hand on 2026-12-22 had no address, because Preview URLs follow `workers_dev` unless the configuration says otherwise. `wrangler.jsonc` now sets `preview_urls` to true, which takes effect with the first deploy from CI. That a preview then has an address, and serves `_headers`, is proven by the first green `Preview` job of the `Deploy` workflow and not before (`docs/SPEC.md` section 21, items 3 and 4).
- **A deploy leaves the domain attached.** The configuration has no `routes`, and a deploy made on 2026-12-22 after the domain was attached did not detach it (`docs/SPEC.md` section 21, item 2).

A Mac that looked the hostname up before its record existed keeps answering that there is no such name, for up to 30 minutes, while a browser on the same machine may already reach it. `sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder` clears it.

### Zone settings

These four are off on `albinma.com`:

- **Email Address Obfuscation**: Security, Settings, filter by "Client-side abuse".
- **Bot Fight Mode**: Security, Settings, filter by "Bot traffic".
- **Rocket Loader**: Speed, Settings, Content Optimization.
- **The automatic Web Analytics snippet**: Web Analytics, at the account level. Either the site is not listed there, or Manage site shows the automatic setup on "Disable". The site is never added.

The first, third and fourth rewrite a page on its way out, so they were checked from outside: a page holding an email address and a script was deployed, and `https://next.albinma.com/` returned it byte for byte. Bot Fight Mode does not show that way.

### AI Crawler settings

Security, Settings, filter by "Bot traffic", **AI Crawler and Agent access policies**. Set on 2026-12-24:

- **Search**: Allow.
- **Training**: Disallow. It was on Allow until that day, and with every policy on Allow Cloudflare adds nothing to `robots.txt`.
- **Agents**: Allow.
- **Personal Agents**: Allow for each one listed (Claude Duet, dots, Gemini Tasks, Muse). Instinct showed "Coming soon" and could not be set.
- **Enable Bot Preference Sync**: on.

**AI Labyrinth** is off, under the same filter. **Block AI Bots**, which Cloudflare's documentation still lists there, is not a setting the page shows.

**AI Crawl Control**, Security, lists each crawler with a **Block Crawler** toggle. Every toggle is off, the crawlers Training disallows included: that policy blocks without showing here. The page offers no charge per crawl.

Cloudflare's direct link to the settings page, `https://dash.cloudflare.com/?to=/:account/:zone/security/settings`, landed on the list of domains. Open the zone and go through the menu.

### The deploy token

- **An account-owned API token**, made under Manage account, Account API tokens, Create token. It has one permission policy: the scope "Specified Workers" with only `albinma-com` selected, and the permission "Individual Workers" at the access level "Editor". No other policy, no zone, and no expiry. It starts with `cfat_`.
- **What it was seen to do** on 2026-12-22: it deploys `albinma-com`, it creates and deletes a preview of it, and Cloudflare refuses it when it tries to create another Worker.
- **Where it is kept**: the owner's password manager, and the secret `CLOUDFLARE_API_TOKEN` in the GitHub environment `production` (below).
- **To rotate it**: make a new token the same way, replace the secret, then delete the old token on the Account API tokens page.

## GitHub

### What the deploy needs

`.github/workflows/deploy.yml` and `.github/workflows/preview-cleanup.yml` need all of these (`docs/agents/deploy.md`). The first three were made by hand on 2026-12-22:

- **An environment named `production`**, with its deployment branches restricted to `main`. It was restricted before the token went in. There is no environment for previews: a preview is made on the production Worker with the same token, so the job that makes one uses this environment too, with `deployment: false` so that a preview is not recorded as a production deployment.
- **A variable named `CLOUDFLARE_ACCOUNT_ID` in that environment**: the ID of the Cloudflare account. It is not a secret. The dashboard shows it under Workers & Pages, Account details. Wrangler reads it under this name.
- **A secret named `CLOUDFLARE_API_TOKEN` in that environment**: the deploy token above. Wrangler reads it under this name.
- **The path `.github/workflows/preview-cleanup.yml` in the Actions policy `review`** (below). That workflow runs on `pull_request_target`, and without its path it fails at startup, with no job, every time a pull request closes. `deploy.yml` runs on `workflow_run` and must not be added: the policy allows its paths `pull_request_target` only.

A red `Deploy` run after a merge means the site was not deployed or the smoke check failed, and the previous site is still up. The run names which. A red `Preview` job that says the preview has no address means Preview URLs are off on the Worker: check `preview_urls` in `wrangler.jsonc` on `main` and that `main` has deployed since.

### What the review workflow needs

`.github/workflows/review.yml` only works once these exist. Each is made by hand:

- **An Actions policy named `review`** (Settings, Actions, Policies). GitHub blocks `pull_request_target` on a public repository unless a policy allows it, and a blocked workflow fails at startup with no job. The policy is active, targets the one workflow path `.github/workflows/review.yml`, and under "Restrict events" allows only `pull_request_target`. It also targets `.github/workflows/auto-merge.yml` and `.github/workflows/preview-cleanup.yml`, which use the same trigger. Any other workflow that does needs its path added.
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
- The environments `review`, `merge` and `production` are restricted to `main`.
- The Actions policy `review` allows `pull_request_target` for the review, auto-merge and preview cleanup workflows and for nothing else.

## Procedures

### Roll the site back

The normal way back is a revert pull request: it goes through `CI` and the review, merges, and the `Deploy` workflow deploys it like any other merge.

The emergency path, when the site must change before a pull request can merge, is `wrangler rollback` by hand. It needs the owner's own login, because the deploy token is only in GitHub:

1. `pnpm exec wrangler login`
2. `pnpm exec wrangler deployments list` lists the deployments with their version IDs. The one to go back to is the one before the bad deploy.
3. `pnpm exec wrangler rollback <version-id> --message "<why>"`. Without a version it goes back one.
4. `pnpm exec wrangler logout`
5. Open `https://next.albinma.com/` and see the old site.

A rollback changes what Cloudflare serves and nothing else. `main` still holds the bad commit, and the next merge deploys `main` again, so open the revert pull request straight after. The smoke check does not run on a rollback.

### Unset `core.hooksPath` on an existing clone

A clone made before lefthook has `core.hooksPath` set to `.githooks`, a folder that no longer exists. lefthook refuses to install its hooks while the setting is there, so `pnpm install` fails in the `prepare` script. Run this once in the clone:

```
git config --unset-all --local core.hooksPath
pnpm run prepare
```

The second line installs the hooks. `pnpm install` does not do it here: when the dependencies are already up to date, it skips the `prepare` script.

Worktrees share the clone's config, so once is enough for all of them. A new clone never has the setting and needs nothing.

### The identifier ledger started again once

`data/identifiers.yaml` records every identifier Career Data has merged, and the `career` check refuses to let a line on `main` be removed. The check only compares lines while the ledger's `epoch` is unchanged. The pull request that replaced the fixtures with the real Career Data changed `epoch` from `fixtures` to `real` and replaced every fixture line with the lines of the real entries.

That was done once and was the owner's merge. `epoch` never changes again: an entry that leaves Career Data is marked `retired: true` (`docs/agents/career-data.md`).

### The check from outside

Run it after the zone is set up, and again after cutover (`docs/SPEC.md` sections 4 and 16). Until cutover, `<host>` is `next.albinma.com`.

It checks what no gate in CI can see: that the AI Crawler settings of the zone apply to the Worker on its custom domain (item 7 of section 21). If either step fails, stop and ask the owner. No fallback is decided.

1. `curl https://<host>/robots.txt`. The answer is Cloudflare's part, and then `src/site/public/robots.txt` unchanged. Nothing else. Cloudflare's part is a comment that explains content signals, then everything from `# BEGIN Cloudflare Managed content` to `# END Cloudflare Managed Content`: a `Content-Signal` line with `ai-train=no`, and a `Disallow: /` for each training crawler. One empty line separates it from the repo's file.
2. Fetch the main page as each agent a person triggers, with the user agent string its vendor documents: `ChatGPT-User`, `Claude-User` and `Perplexity-User`.

   ```
   curl -s -o page.html -w "%{http_code}\n" -A "<user agent>" https://<host>/
   ```

   Each answers 200 with the page itself: the file holds the owner's name and is not a challenge page.

Record the date of each run here, with the values the AI Crawler settings had.

- **2026-12-24, `next.albinma.com`, Training on Allow: step 1 failed.** `/robots.txt` was the repo's file with nothing before it. Step 2 passed. The cause was the setting, not the Worker: see "AI Crawler settings".
- **2026-12-24, `next.albinma.com`, the values under "AI Crawler settings": both steps passed.** `/robots.txt` was as step 1 describes, a few seconds after the setting was saved. `ChatGPT-User`, `Claude-User` and `Perplexity-User` each got 200 and the same bytes as a fetch with curl's own user agent. This proves item 7 of section 21.

On the second run a request with the user agent `ClaudeBot` got 403 and the body "Your request was blocked.", where the first run gave it the page: Training on Disallow also blocks at Cloudflare's edge. A request with the user agent `GPTBot` still got the page. Both were curl requests, not sent from the crawler's own network.
