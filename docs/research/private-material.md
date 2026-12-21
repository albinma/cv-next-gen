# Where Private Material can live beside a public repo

Research for issue #8. Sources read on 2026-12-18. This file reports facts and trade-offs. The decision belongs to a later ticket with the owner, so the recommendation at the end is only a recommendation.

No repository convention for research notes existed, so this file sits in `docs/research/`.

## Short answer

A separate private repository on the same personal account meets every requirement on the free plan. It has its own pull requests and CI, it can consume the public repo at a pinned commit without any credential, and nothing in the public repo, its logs or its artifacts ever refers to it.

A private submodule mounted inside the public repo is the same private repository plus a public pointer to it, which adds leak surface and no benefit.

Encrypted files in the public repo (git-crypt, SOPS, age) cannot satisfy the review requirement: GitHub cannot show a readable diff of ciphertext, and CI that decrypts would run on a public repo whose logs and artifacts are readable by anyone.

## Requirements used for the comparison

Taken from the ticket and the map Notes:

1. Private Material never appears in the public repo, its CI logs or its artifacts.
2. A Tailoring is reviewed in a pull request, and CI renders the PDF on that pull request.
3. The private side consumes Career Data and the renderer from the public repo at a pinned commit.
4. Running cost stays near zero.
5. Low day-to-day friction for a single developer.

## Mechanism 1: a private companion repository

A second repository, private, owned by the same account. The dependency points one way: private depends on public, never the reverse.

### Leak risk

- The public repo holds no pointer, credential or workflow that knows the private repo exists. Its CI needs no secret.
- Visibility is the only technical control. The remaining risks are human: pushing private files to the wrong remote, or changing the repository's visibility.
- GitHub push protection will not catch such a mistake. It targets credentials ("secrets or tokens"), with no mention of personal data or documents. Source: https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection
- A mistaken push to the public repo is hard to undo. Commits stay reachable in clones, forks, "cached views on GitHub" and pull requests that reference them. Source: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository

### Pull requests and CI

- The Free plan includes "Unlimited public/private repositories". Source: https://github.com/pricing
- Pull requests and Actions work in a private repo on Free. Logs and artifacts require "Read access to the repository", which only the owner has. Sources: https://docs.github.com/en/actions/how-tos/monitor-workflows/use-workflow-run-logs and https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts
- Markdown changes get a rendered rich diff in pull requests, which suits a Tailoring. GitHub also renders PDF files in the repository view. A pull request diff for PDFs is not documented. Image files get 2-up, swipe and onion skin comparison, so a visual diff would need the PDF rendered to an image. Source: https://docs.github.com/en/repositories/working-with-files/using-files/working-with-non-code-files

Limits of a private repo on the Free plan:

- The pricing table marks these as public repositories only on Free: repository rules, code owners, draft pull requests, Pages and wikis, environment protection rules, environment deployment branches and secrets. Source: https://github.com/pricing
- GitHub Pro adds "Protected branches" and "Required pull request reviewers" for private repositories. Source: https://docs.github.com/en/get-started/learning-about-github/githubs-plans
- "Pull request authors cannot approve their own pull requests." Source: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/approving-a-pull-request-with-required-reviews
- Consequence: on Free, the owner's approval of a Tailoring is the act of merging the pull request. Nothing on the server stops a direct push to the default branch. For a single developer a required review could not be satisfied anyway, so the practical loss is a required status check before merge. Whether that matters is a decision for the owner. The Pro price was not verified in this research.

### Consuming the public repo at a pinned commit

Three ways, all working without a credential because the source is public.

**A. The public repo as a git submodule of the private repo** (the reverse direction of mechanism 2).

- Git records the pin as a gitlink: mode `160000` means "you're recording a commit as a directory entry". The URL lives in `.gitmodules`. Source: https://git-scm.com/book/en/v2/Git-Tools-Submodules
- Every commit of the private repo therefore names the exact public commit it was built from. That matches the Notes requirement that Sent Documents are stored with the Career Data commit they came from.
- In CI, `actions/checkout` has a `submodules` input ("`true` to checkout submodules"). Source: https://github.com/actions/checkout/blob/main/README.md
- Dependabot supports the `gitsubmodule` ecosystem for version updates, so the bump can arrive as an automated pull request. Source: https://docs.github.com/en/code-security/dependabot/ecosystems-supported-by-dependabot/supported-ecosystems-and-repositories
- Friction, from the Git book: a plain clone leaves the submodule directory empty until `git submodule update --init`, and the submodule sits in a detached HEAD.
- Risk specific to this layout: the private working copy contains a checkout whose remote is the public repo. A private file saved inside that directory and pushed from there would go public. Treating the submodule as read only (for example by setting its push URL to an invalid value) reduces this.

**B. A second `actions/checkout` step with `repository` and `ref`.**

- `ref` accepts "The branch, tag or SHA to checkout", and the README documents side by side checkouts of several repositories. Source: https://github.com/actions/checkout/blob/main/README.md
- The pin is a SHA written in a workflow file or a small pin file. Local runs need a script that reads the same pin. Git itself does not record the link, so the commit that Sent Documents came from must be written down explicitly.

**C. A reusable workflow in the public repo, called at a SHA.**

- "Reusable workflows from public repositories can be referenced using a SHA, a release tag, or a branch name", and a private caller can use public workflows. Source: https://docs.github.com/en/actions/reference/workflows-and-actions/reusing-workflow-configurations
- "The `github` context is always associated with the caller workflow" and billing stays with the caller (same source). So the render job runs inside the private repo, with private logs and artifacts.
- This pins the workflow definition only. The called workflow still has to fetch the renderer code and Career Data, by A or B. Not verified: whether a called workflow can read the SHA it was called at, which would be needed to keep the two pins in step automatically.

The private repo's `GITHUB_TOKEN` is "limited to the repository that contains your workflow". Source: https://docs.github.com/en/actions/concepts/security/github_token. That is enough here, because the other repository is public.

### Free tier limits for private CI

Figures for GitHub Free on a personal account:

| Item | Allowance | Source |
|---|---|---|
| Included compute | $12 USD per month. The pricing page states this as "2,000 CI/CD minutes/month" | https://docs.github.com/en/billing/concepts/product-billing/github-actions and https://github.com/pricing |
| Linux 2-core x64 rate | $0.006 per minute ($12 buys 2,000 minutes). Windows $0.010, macOS $0.062 | billing page above |
| Artifact storage | 500 MB, shared with Packages, measured in GB-hours | billing page above |
| Cache storage | 10 GB per repository | billing page above |
| When the allowance runs out | With no payment method, "usage is blocked once you consume the included compute usage" | billing page above |
| Public repos and self-hosted runners | Free, do not reduce the allowance | billing page above |
| Retention of logs and artifacts | 90 days by default. Private repositories can set 1 to 400 days | https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository |

Notes on those figures:

- GitHub announced a per-minute platform charge for self-hosted runners for March 2026 and then postponed it with no new date. The same page says "GitHub Actions will remain free for public repositories". Source: https://github.com/resources/insights/2026-pricing-changes-for-github-actions
- A rough budget (an estimate, not a measured figure): if one render job takes 3 minutes on Linux, the allowance covers about 660 runs a month.
- Artifacts expire, so they cannot be the store for Sent Documents. Frozen PDFs have to be committed. GitHub recommends objects of at most 1 MB, enforces 100 MB per file, and recommends an on-disk repository under 10 GB. Resume PDFs are far below these. Source: https://docs.github.com/en/repositories/creating-and-managing-repositories/repository-limits

### Day-to-day friction

- Two repositories and two clones. A change to Career Data that a Tailoring needs must be merged publicly first, then the pin is bumped privately.
- No key management and no extra tools.
- Backup: the hosted repository plus each local clone are full copies of history. A third copy outside GitHub is a separate decision.

## Mechanism 2: a private git submodule inside the public repo

The private repository from mechanism 1 still has to exist, with its own pull requests and CI. This mechanism adds a pointer to it from the public repo.

- The public repo's `.gitmodules` publishes the private repository's URL, and the gitlink publishes its commit SHA. Source: https://git-scm.com/book/en/v2/Git-Tools-Submodules. git-crypt's README makes the same point from the other side: gitlinks are metadata.
- Every change of the pointer is a public commit. If the pointer follows the private repo, the public history shows when private work happened.
- Public CI cannot fetch the submodule without a credential. `actions/checkout` notes that `github.token` "is scoped to the current repository" and that a personal access token is needed for another private repository. Source: https://github.com/actions/checkout/blob/main/README.md
- Giving public CI that credential brings Private Material onto runners of a public repo, where logs and artifacts are readable by anyone with read access. Log redaction covers registered secrets only, and "automatic redaction is not guaranteed". Source: https://docs.github.com/en/actions/reference/security/secure-use
- Secrets "are not passed to the runner when a workflow is triggered from a forked repository", so any public job that needs the submodule fails for fork pull requests. Source: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
- Visitors who clone the public repo get an empty directory and a pointer to a repository they cannot read, which the primary reader (5 minutes in the repo) would notice.
- Free tier limits are the same as mechanism 1, because private CI still runs in the private repo.

Nothing in the requirements needs the public repo to see the private one, so this mechanism costs leak surface and buys nothing.

## Mechanism 3: encrypted files in the public repo

### What each tool does

**git-crypt** (0.8.0, released 2025-09-23). Source for this block: https://github.com/AGWA/git-crypt/blob/master/README.md

- Transparent encryption through git filters, decrypted only in a clone that holds the key.
- "git-crypt does not encrypt file names, commit messages, symlink targets, gitlinks, or other metadata." File lengths, and whether two files are identical, are also visible.
- No revocation and "no support for rotating the key". Anyone who ever obtains the key can read all earlier history.
- Files added before the `.gitattributes` rule exists are committed in clear text.
- It "does not work reliably with some third-party git GUIs", and files "might be left in an unencrypted state".
- Encrypted files do not compress well and a small change stores the whole file again.

**SOPS**. Sources: https://getsops.io/docs/usage/common-operations/ and https://getsops.io/docs/security/ and https://getsops.io/docs/usage/identities/age/

- Built for structured configuration: "SOPS encrypts all the values of a YAML, JSON, ENV, or INI file and leaves the keys in cleartext". The structure, and which values changed, stay visible.
- Anything else (a markdown Tailoring, a PDF) goes through binary mode, where "the content of the file is treated as a blob", stored as base64 inside JSON, which "can actually make the encrypted file larger than the cleartext one".
- A git `textconv` setting can show decrypted diffs, but only in a local clone that holds the key.
- With age keys, the key file is found through a default path or the `SOPS_AGE_KEY_FILE`, `SOPS_AGE_KEY` or `SOPS_AGE_KEY_CMD` variables.

**age** (v1.4.0). Sources: https://github.com/FiloSottile/age/blob/main/README.md and https://github.com/C2SP/C2SP/blob/main/age.md

- A file encryption tool with no git integration in its README.
- The file key "MUST be generated as 16 bytes of CSPRNG output" and "a new nonce MUST be generated for each file". So every re-encryption changes the whole file and git shows no meaningful diff.

### Against the requirements

- **Review in a pull request fails.** GitHub holds no key, so a pull request shows ciphertext (or a binary file) for every tool above. This follows from each tool decrypting on the client. Readable diffs exist only locally, which is not a pull request review.
- **The pull request itself is public.** Its title, branch name, changed file names and timing are visible. git-crypt leaves file names and commit messages unencrypted, so one directory per Application would publish the list and dates of Applications unless names are deliberately obscured.
- **CI rendering leaks.** Rendering requires the key as a repository secret, then plaintext on a runner of a public repo. Logs and artifacts there need only read access, which everyone has (viewing logs requires being logged in). The rendered PDF could not be uploaded as an artifact, which defeats the purpose of rendering on the pull request.
- **Exposure is permanent.** Ciphertext is published forever. A key leaked at any later time exposes the whole history, and GitHub's own guidance says pushed data stays reachable in clones, forks and cached views. For credentials the fix is rotation. Contact details and Job Postings cannot be rotated.
- **Free tier:** best on paper, since public repo CI is free. That saves nothing meaningful given the private allowance above.
- **Friction:** highest. Key generation, key backup (losing the key loses the Private Material), filter setup on every clone, and a standing risk of committing plaintext through a misconfigured filter or tool.

## Comparison

| Criterion | 1. Private companion repo | 2. Private submodule in public repo | 3. Encrypted files in public repo |
|---|---|---|---|
| Leak risk | Lowest. Human error only (wrong remote, visibility change) | Publishes the private repo's URL, SHAs and update timing. Public CI would need a credential | Ciphertext and metadata public forever. One key leak or filter mistake exposes everything |
| Private pull request review | Yes, with rendered markdown diffs | Yes, but only in the private repo, as in 1 | No. Diffs are ciphertext and the pull request is public |
| Private CI that renders PDFs | Yes | Yes, in the private repo only | No. Logs and artifacts are on a public repo |
| Pinned consumption of the public repo | Submodule gitlink, checkout at a SHA, or reusable workflow at a SHA. No credential | Same as 1 | Not needed, same repo. No pin either: private content always sits at the same commit as Career Data |
| Free tier | $12 compute (2,000 Linux minutes), 500 MB artifacts per month | Same as 1 | Public CI is free |
| Friction | Two repos, pin bumps | Two repos, pin bumps, plus pointer upkeep and credentials | Keys, filters, no usable review surface |

## Recommendation (for the owner to confirm in a later ticket)

Use mechanism 1: a private companion repository on the same account, on the Free plan to start.

Suggested shape, each point open to the later decision:

- Mount the public repo inside the private repo as a submodule (option A). The pin is then part of every private commit, which records the Career Data commit behind each set of Sent Documents for free, and Dependabot can propose the bumps. Treat the submodule as read only.
- Keep the render logic in the public repo so there is one renderer. Whether the private CI calls it as a reusable workflow at a SHA (option C) or just runs it from the submodule is a detail for the CI ticket.
- Keep Private Contact Details as a file in the private repo, not as an Actions secret, so the private CI needs no secrets at all.
- Commit frozen Sent Documents to the private repo. Do not rely on artifacts, which expire.
- The public repo should contain no reference to the private repo: no name, no URL, no workflow that touches it.

Open points this research did not settle:

- Whether the missing branch protection on private Free repos matters enough to pay for Pro (price not verified here).
- Whether a reusable workflow can discover the SHA it was called at.
- Where a third backup copy outside GitHub should live.
- How a visual PDF diff is shown in a pull request (GitHub documents image diffs, not PDF diffs).
