# Staying current: automation that works without a human remembering

Research for issue #9. Sources were read on 2026-12-18. Every claim links to the page that owns it. Where a fact could not be confirmed from a primary source, it says so.

This file reports facts and trade-offs. Which automation is adopted is a later decision for the owner. The recommendation at the end is marked as one.

## Context and the test applied

The repo is small, public, owned by one developer who uses Claude Code. The previous site went dormant for two years. So each tool is judged on four things: what it does, cost on a public repo, noise, and what happens when nobody looks at the repo for months.

The last test matters most. Several of these tools switch themselves off when a repo goes quiet, which is exactly the failure this ticket exists to prevent.

## Summary table

| Tool | What it does | Cost on a public repo | Noise | Unattended behaviour |
| --- | --- | --- | --- | --- |
| Dependabot version updates | Pull requests for new dependency versions | Not stated on the pages read. No paid product is named as a requirement | One pull request per dependency unless grouped. Capped at 5 open | Pauses after 90 days if its pull requests are ignored |
| Dependabot security updates | Pull requests that fix vulnerable dependencies | Same as above | Low. Capped at 10 open | Same 90 day pause |
| Renovate (Mend hosted app) | Same job, more grouping and automerge control | Free plan covers unlimited public and private repos | Low once grouped and automerged. One dashboard issue | Keeps running. Scan frequency drops to daily if no Renovate pull request is ever merged |
| Claude Code GitHub Action on a cron | An agent run with a saved prompt that can audit and open pull requests | Runner minutes free. Model usage billed to an API key or a Claude subscription | One pull request or issue per run, as prompted | GitHub disables the schedule after 60 days without repository activity. Subscription token lasts one year |
| Claude Code cloud scheduled tasks | Same idea, run on Anthropic infrastructure | Included in Pro and higher plans, drawing on subscription usage | Same | No 60 day rule. Research preview. Stops if the GitHub connection or subscription lapses |
| CodeQL default setup | Static analysis for security bugs | Free on public repos | Low | Weekly scan is switched off after 6 months without pushes or pull requests |
| Secret scanning and push protection | Finds and blocks committed credentials | Free on public repos | Very low | Always on. No dependency on activity |
| Dependency review action | Fails a pull request that adds a vulnerable dependency | Available to all public repos | Only on pull requests | Runs on every pull request, including bot ones |
| OpenSSF Scorecard action | Scores the repo's supply chain posture | Free on public repos | Low | Cron based, so subject to the 60 day rule |
| zizmor | Static analysis of workflow files | Open source. Cost not stated | Low | Runs on push and pull request |
| Lighthouse CI | Performance, accessibility, SEO audits with assertions | Free tool, free runner minutes | Medium. Performance scores vary run to run | Runs on every pull request |
| axe-core via Playwright | Accessibility rule checks in tests | Free tool | Low. Claims zero false positives | Runs on every pull request |

## 1. Dependency update bots

### Dependabot

What it does:

- Version updates open pull requests for new releases. Supported intervals are `daily`, `weekly`, `monthly`, `quarterly`, `semiannually`, `yearly` or `cron`. ([options reference](https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference))
- The `npm` ecosystem value also covers pnpm and yarn. Bun, Docker, GitHub Actions and Terraform are listed as ecosystems too. (same page)
- Security updates open pull requests for dependencies with a Dependabot alert, and need no `dependabot.yml`. ([about security updates](https://docs.github.com/en/code-security/dependabot/dependabot-security-updates/about-dependabot-security-updates))

Noise controls:

- By default each dependency gets its own pull request. `groups` combines matching dependencies into one. `multi-ecosystem-groups` combines across ecosystems. ([options reference](https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference))
- At most 5 version update pull requests are open at once by default. Security updates have a separate fixed limit of 10. (same page)
- A cooldown of 3 days applies to version updates by default, even with no configuration, and can be tuned per SemVer level. It does not delay security updates. (same page)

Automerge:

- There is no built in automerge setting. GitHub documents a workflow that reads `dependabot/fetch-metadata` and runs `gh pr merge --auto`, paired with a required status check so that only green pull requests merge. ([automating Dependabot](https://docs.github.com/en/code-security/dependabot/working-with-dependabot/automating-dependabot-with-github-actions))
- Workflows triggered by Dependabot read Dependabot secrets, not Actions secrets. (same page)

Unattended behaviour, the important part:

- Dependabot pauses when a repo has at least one Dependabot pull request open for more than 90 days and no user has merged or closed a Dependabot pull request, changed `dependabot.yml`, triggered an update manually or used an `@dependabot` command in that time. While paused it stops opening version and security pull requests and stops rebasing existing ones. ([updates stopped](https://docs.github.com/en/code-security/dependabot/troubleshooting-dependabot/dependabot-updates-stopped))
- The qualifying actions must be taken "by a user rather than Dependabot" in the wording of that page. Whether a merge performed by GitHub's native auto-merge (enabled from a workflow) counts as a user action is not stated. Not verified.
- "If Dependabot hasn't opened any pull requests, Dependabot will never become paused." (same page) So a setup where every pull request merges or closes quickly is less exposed than one where pull requests pile up.

Cost: the pages read do not state a price. They name no paid product as a requirement, and Dependabot alerts are described as "included in all plans". ([about GitHub Advanced Security](https://docs.github.com/en/get-started/learning-about-github/about-github-advanced-security)) An explicit "free" statement for version updates was not found.

### Renovate

What it does:

- "Automated dependency updates. Multi-platform and multi-language." Licensed AGPL-3.0-only. Runs as the Mend hosted app, or self run from npm or a container image. ([Renovate docs](https://docs.renovatebot.com/))
- The Mend hosted free plan, "Mend Renovate Community Cloud (Free)", covers "an unlimited number of public and private repositories", with one concurrent job per org and a 30 minute job timeout. ([Mend hosted overview](https://docs.renovatebot.com/mend-hosted/overview/))
- Self hosting through `renovatebot/github-action` runs Renovate on a workflow cron. It needs a personal access token or a GitHub App token to work well, because with the default `GITHUB_TOKEN` "workflows run on RenovateBot's PRs will need to be manually approved". ([renovatebot/github-action](https://github.com/renovatebot/github-action)) A self hosted cron is also subject to the 60 day rule in section 2.

Noise controls:

- `config:recommended` turns on the Dependency Dashboard (one issue listing all pending updates) and community maintained grouping for monorepos and related packages. ([config presets](https://docs.renovatebot.com/presets-config/))
- `config:best-practices` adds: pin GitHub Action and Docker digests, pin dev dependencies, weekly lock file maintenance, a three day wait on new npm releases, and flagging of packages with no release for a year. (same page)
- Updates can be held until ticked on the dashboard. Vulnerability fixes bypass that hold. ([dashboard](https://docs.renovatebot.com/key-concepts/dashboard/))

Automerge:

- Built in. Renovate merges once required checks pass, and by default uses the platform's own auto-merge. It will not automerge without passing checks unless `ignoreTests` is set. ([automerge](https://docs.renovatebot.com/key-concepts/automerge/))
- Required reviews block it unless Renovate is allowed to bypass them. (same page)
- `automergeType=branch` merges without opening a pull request at all, and only opens one when checks fail. The docs call lock file maintenance the lowest risk thing to automerge and say production dependencies need good test coverage. (same page)
- Security updates bypass `minimumReleaseAge`. ([minimum release age](https://docs.renovatebot.com/key-concepts/minimum-release-age/))

Unattended behaviour:

- No pause rule equivalent to Dependabot's was found. The hosted scheduler runs "activated" repos (at least one Renovate pull request merged) every 4 hours, and repos with no merged Renovate pull request daily. Repos whose last job errored drop to daily or weekly. ([job scheduling](https://docs.renovatebot.com/mend-hosted/job-scheduling/))
- Absence of a pause rule is an inference from that page not listing one. Not verified beyond that.

### Renovate against Dependabot

Renovate's own comparison page (written by the Renovate project, so read it as their view) lists a dashboard for Renovate and none for Dependabot, community grouping presets against manual groups, and more supported platforms. ([bot comparison](https://docs.renovatebot.com/bot-comparison/))

Trade-offs for this repo:

- Dependabot: nothing to install, native to GitHub, but automerge is a workflow the owner maintains, and it pauses itself after 90 days of ignored pull requests.
- Renovate: a third party GitHub App with write access to the repo, more configuration surface, but automerge, digest pinning and release age are one preset, and no pause rule was found.
- Both depend on the same thing to be safe unattended: a test suite and checks good enough that "green" can be trusted to merge.

### Peers

- GitHub's Copilot cloud agent can run "on a schedule or in response to repository events" through Automations, but the page says Automations are available in eligible private and internal repositories, which excludes this public repo as written. ([about coding agent](https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent)) Plan pricing was not on that page. Not verified.
- pnpm ships install time protections that sit beside an update bot: dependency build scripts do not run unless allowed, and `minimumReleaseAge` "defaults to `1440` (1 day)". ([pnpm supply chain security](https://pnpm.io/supply-chain-security)) These apply only if pnpm is the chosen package manager, which is not decided here.

## 2. Scheduled agent runs

Update bots bump versions. They do not notice that a framework has a new recommended pattern, that a config option is deprecated, or that the site's own docs have drifted. A scheduled agent with a saved prompt can audit for that and open a pull request or an issue.

### The 60 day rule for GitHub cron

- "In a public repository, scheduled workflows are automatically disabled when no repository activity has occurred in 60 days." Scheduled workflows run only on the default branch and can be delayed or dropped under load. ([events that trigger workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))
- Re-enabling is manual, from the Actions tab or `gh workflow enable`. The page mentions no notification. ([disable and enable workflows](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows))
- What counts as "repository activity" is not defined on either page. Whether commits merged from bot pull requests count is not verified. If they do, automerged dependency updates keep the schedule alive. If they do not, every cron based tool in this file dies silently after 60 days of owner absence.

### Claude Code GitHub Action on a schedule

- `anthropics/claude-code-action@v1` runs Claude Code in a workflow. With a `prompt` input and a `schedule` trigger it runs with no mention needed. The docs repeat the 60 day rule for this case. ([Claude Code GitHub Actions](https://code.claude.com/docs/en/github-actions))
- Auth is either an API key (billed per token) or `CLAUDE_CODE_OAUTH_TOKEN`, which uses a Claude subscription on Pro, Max, Ultra, Team or Enterprise plans. (same page)
- The subscription token from `claude setup-token` is a "one-year OAuth token". ([authentication](https://code.claude.com/docs/en/authentication)) So this path needs a human once a year, or it stops. An API key has no stated expiry on the pages read.
- Cost: standard GitHub hosted runners in public repos are free. ([Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)) Model usage is the real cost. The docs suggest `--max-turns`, workflow timeouts and concurrency limits to cap it. ([Claude Code GitHub Actions](https://code.claude.com/docs/en/github-actions))
- The action rejects bot actors by default, and scheduled runs are attributed to the user who last edited the cron. (same page)
- Commits pushed with the default `GITHUB_TOKEN` do not trigger other workflows, so the action should authenticate as the Claude GitHub App for CI to run on its pull requests. (same page)
- Installing the Claude GitHub App grants a broad fixed permission set, including read and write on contents, workflows and pull requests. A custom app with only Contents, Issues and Pull requests is the documented narrower alternative. (same page)

### Claude Code cloud scheduled tasks (formerly routines)

- A saved prompt plus repositories and connectors, run on Anthropic managed infrastructure on a schedule, an API call or a GitHub event. Available on Pro, Max, Ultra, Team and Enterprise. In research preview: "Their behavior, limits, and API surface may change." ([scheduled tasks](https://code.claude.com/docs/en/routines))
- Schedules cannot run more often than once per hour. Runs "draw down subscription usage the same way interactive sessions do". (same page)
- Each run clones the repo from the default branch and pushes to a `claude/` prefixed branch unless told otherwise. Commits and pull requests appear as the owner's GitHub user. (same page)
- It does not depend on GitHub's cron, so the 60 day rule does not apply to it. That is an inference from where it runs, not a statement in the docs.
- Failure modes when unattended: if the GitHub connection expires the task skips runs for up to 72 hours and then turns itself off. If the subscription is paused, tasks are put on hold and must be turned back on by hand. A run outcome of "succeeded" describes how the session ended, not whether the work was done. (same page)
- Subscription prices: Pro is $20 a month billed monthly, Max $100, Ultra $200. ([pricing](https://claude.com/pricing)) The owner already uses Claude Code, so the marginal cost is usage, not a new subscription. Which plan the owner is on was not checked.

### Other agent options

- Claude's managed Code Review is for Team and Enterprise plans only, so it is not available to a solo plan. The same review can be run through the GitHub Action on any plan. ([Code Review](https://code.claude.com/docs/en/code-review))
- Copilot Automations: see Peers above. Not available to public repos as documented.

### Trade-offs

- An agent audit is not deterministic. Two runs can propose different things. It suits "open a pull request for a human to read", not "merge unattended". This matches the map's existing rule that models only draft and a pull request gates the result.
- Agent runs read the repo and, with network access, the web. A public repo with issues open to anyone is a prompt injection surface. The scheduled trigger, a fixed prompt and narrow tool permissions limit that. The action's bot and write access checks are documented above.
- The audit is only as good as its prompt. A vague "check best practice" prompt produces noise.

## 3. CI checks

### Security

- Code scanning, secret scanning, push protection and Copilot Autofix are available on public repos without the paid GitHub Code Security or Secret Protection products. ([about GitHub Advanced Security](https://docs.github.com/en/get-started/learning-about-github/about-github-advanced-security))
- CodeQL default setup needs no workflow file. It needs Actions enabled and a public repo. After six months without pushes or pull requests "the weekly schedule will be disabled". ([default setup](https://docs.github.com/en/code-security/code-scanning/enabling-code-scanning/configuring-default-setup-for-code-scanning)) The exact push and pull request triggers were not listed on that page.
- Push protection for users is on by default and "stops you from pushing secrets to public repositories". ([about push protection](https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection)) This is the automated backstop for the map's Private Material rule, though it matches credential patterns, not personal details such as a phone number.
- The dependency review action "is available for all public repositories" and can fail a pull request that introduces a vulnerable dependency. ([about dependency review](https://docs.github.com/en/code-security/supply-chain-security/understanding-your-software-supply-chain/about-dependency-review)) The Advanced Security overview table lists dependency review as needing Code Security, which conflicts with this. The dependency review page is the more specific source, but the conflict is noted.
- A ruleset can block merges on required status checks and on code scanning results. ([available rules](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)) Availability of rulesets on a free personal account was not stated on that page. Not verified.

### Supply chain of the workflows themselves

- GitHub advises pinning actions to a full commit SHA. Dependabot can keep actions updated, but "will not create alerts for actions pinned to SHA values". ([secure use](https://docs.github.com/en/actions/reference/security/secure-use)) Renovate's `helpers:pinGitHubActionDigests` pins and updates digests in one preset. ([config presets](https://docs.renovatebot.com/presets-config/))
- OpenSSF Scorecard action "is free for all public repositories", supports `push` and `schedule`, and reports to the code scanning tab. ([scorecard-action](https://github.com/ossf/scorecard-action))
- zizmor is "a static analysis tool for your CI/CD" covering GitHub Actions and Dependabot config. It can upload SARIF to code scanning on public repos. In SARIF mode it does not signal findings by exit code, so blocking needs a ruleset. ([zizmor](https://docs.zizmor.sh/), [integrations](https://docs.zizmor.sh/integrations/)) Its license was not on the pages read.

### Performance

- Lighthouse CI is Apache-2.0 and runs Lighthouse against a build with assertions and budgets. It can serve a static build itself through `staticDistDir`. ([lighthouse-ci](https://github.com/GoogleChrome/lighthouse-ci), [configuration](https://github.com/GoogleChrome/lighthouse-ci/blob/main/docs/configuration.md))
- It runs each URL 3 times by default to reduce variance. The `lighthouse:recommended` preset fails on non-performance audits and only warns on performance metrics. (configuration page)
- `temporary-public-storage` uploads reports for free, but anyone with the link can view them and they are deleted after a few days. (configuration page)
- Lighthouse itself warns that scores vary with hardware and network, and that "the median Lighthouse score of 5 runs is twice as stable as 1 run". ([variability](https://github.com/GoogleChrome/lighthouse/blob/main/docs/variability.md)) Shared CI runners are inconsistent hardware, so a hard gate on the performance score will produce false failures. Gating on deterministic things (byte budgets, specific audits) is steadier than gating on the score.
- The repo page showed no release list, so the latest release date and maintenance cadence were not verified.

### Accessibility

- axe-core says it finds "on average 57% of WCAG issues automatically" and "returns zero false positives (bugs notwithstanding)". MPL-2.0. ([axe-core](https://github.com/dequelabs/axe-core))
- Playwright documents `@axe-core/playwright` as the way to run it in tests, and states that "many accessibility problems can only be discovered through manual testing". ([Playwright accessibility testing](https://playwright.dev/docs/accessibility-testing))
- Lighthouse's accessibility category also uses automated rules. Running both overlaps. axe in a browser test can cover states (menus open, dark mode) that a page load audit cannot. The overlap between the two rule sets was not checked.

### Unattended behaviour of CI checks

Checks on pull requests need a pull request to run. On a dormant repo the only pull requests come from the update bot and the scheduled agent. So the bots are what keep the checks exercised, and the checks are what make the bots safe to automerge. Each half is useless without the other.

## What will still need a human

Stated plainly, because "automated, not promised" has limits:

- Major version upgrades with breaking changes. A bot opens the pull request. Something has to fix the code. A scheduled agent can attempt it, but the result needs review.
- Renewing a one year subscription token, if that auth path is chosen.
- Re-enabling anything GitHub switched off (cron after 60 days, CodeQL weekly scan after 6 months, Dependabot after 90 days).
- The roughly 43% of accessibility issues that axe-core does not claim to find.
- Reading agent pull requests.

None of the tools surveyed sends a clear "I have stopped" alert that was confirmed in the docs, apart from Dependabot's banner. A dead man's switch (something outside the repo that notices when no automated commit has landed for N weeks) was not researched here and may be worth a follow up.

## Recommendation (not a decision)

This is a recommendation for the later decision ticket.

1. Renovate through the Mend hosted app with `config:best-practices`, grouped non-major updates and lock file maintenance set to automerge on green, majors left as pull requests. Reason: it is the only update bot here with built in automerge and no documented inactivity pause, and it does not depend on GitHub cron. The cost is trusting a third party app with write access.
2. Keep GitHub's free native security features on regardless: Dependabot alerts and security updates, secret scanning with push protection, CodeQL default setup, dependency review on pull requests.
3. Required checks on every pull request: build, tests, axe through Playwright, Lighthouse CI with assertions on deterministic audits and budgets (performance score as a warning). These are what make automerge safe.
4. One scheduled agent audit, monthly, as a Claude Code cloud scheduled task that opens at most one pull request or issue. Reason: it does not die with the 60 day rule. Accept that it is research preview, and keep the same prompt in the repo so it can be moved to the GitHub Action if the preview changes.
5. Pin actions by SHA and let the update bot maintain the pins. Add zizmor or Scorecard only if the workflow count grows.

The weakest point in this recommendation is unverified: whether bot merged commits count as "repository activity" for the 60 day rule. That should be tested or confirmed before relying on any GitHub cron.

## Not verified

- Whether automerged bot commits reset GitHub's 60 day scheduled workflow timer.
- Whether a native auto-merge counts as a user action for Dependabot's 90 day pause.
- An explicit statement that Dependabot version updates are free on public repos.
- That Renovate has no inactivity pause (inferred from the scheduler page).
- Ruleset availability on a free personal account.
- Copilot plan pricing and whether Automations will reach public repos.
- Lighthouse CI's latest release date.
- API token prices for the API key path (the pricing page content read did not include them).
