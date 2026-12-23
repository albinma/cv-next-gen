# Previews and the production deploy

A pull request whose `CI` passed gets a preview, and every merge to `main` deploys the site to the temporary hostname `next.albinma.com`. Both go through Wrangler, and a smoke check confirms that the edge serves the bytes that were built. `docs/SPEC.md` sections 11 and 13 are the decision.

## The parts

```text
.github/workflows/ci.yml               the site job uploads dist/ of a pull request
.github/workflows/deploy.yml           runs on workflow_run, so from main
  preview                              the built site of the pull request, as
                                       the Worker Preview pr-<number>
  build, then deploy                   one build of the merge commit, the
                                       production deploy, the smoke check
.github/workflows/preview-cleanup.yml  runs on pull_request_target, so from
                                       main: removes pr-<number> on close
  checks/deploy/wrangler.ts            installs Wrangler alone, from the lockfile
  checks/deploy/preview.ts             finds the pull request, posts the address
  checks/deploy/smoke.ts               the smoke check
wrangler.jsonc                         the Worker, read from main
```

## The isolation rule

**No job that checks out pull request code or installs the project's dependencies holds a secret.** The deploy token is in the GitHub environment `production`, which only `main` can use. Three jobs use it: `preview`, `deploy` and the cleanup. Each of them:

- **Checks out `main` and nothing else.** `workflow_run` and `pull_request_target` both run the workflow file from `main`.
- **Installs Wrangler and nothing else**, with install scripts disabled. `checks/deploy/wrangler.ts` writes a manifest that names only Wrangler, beside the lockfile of `main` with every other dependency of the project taken off its list. The install is frozen, so it takes Wrangler and what Wrangler needs from that lockfile, checksums included, or fails.
- **Treats the built site as data.** It is extracted outside the workspace, uploaded and compared. Nothing in it is run.
- **Gives the token to the Wrangler step only.** The scripts under `checks/deploy/` never see it, and they import nothing but Node's own modules, because nothing else is installed. A unit test fails on any other import.
- **Takes the pull request number from the head commit through the API**, never from the built site.

`checks/deploy/workflows.test.ts` holds the rule as a test. Do not merge the build and deploy jobs to simplify them, do not add a build step to a job that holds the token, and do not move a deploy into `ci.yml`: the split is the control.

## A preview

1. The `site` job of `CI` uploads `dist/` as the artifact `site`, after the build gates passed.
2. When `CI` finishes green on a pull request, the `preview` job looks the pull request up by its head commit. It finds none when the pull request is closed, comes from a fork, or has a newer push: then it stops.
3. It runs `wrangler preview --name pr-<number>` on the production Worker and posts the address in one comment, which it updates on every push.
4. It runs the smoke check against that deployment.

- **A preview is public and unindexed.** Cloudflare marks a workers.dev address `noindex`, and `_headers` says it again.
- **The Wrangler configuration comes from `main`.** A pull request that changes `wrangler.jsonc` does not see that change in its preview.
- **A change to these workflows or to `checks/deploy/` is not tried by its own pull request.** They run from `main`, so the first run of a change is the one after its merge.
- **`CI` must pass first.** A pull request with a red `CI` has no preview, or keeps the one of its last green commit.
- **The preview goes when the pull request closes**, merged or not.

## A merge to `main`

1. `CI` runs from scratch on the merge commit. Nothing happens unless it is green.
2. `build` checks that commit out, installs and runs `pnpm build`. It holds no secret.
3. `deploy` runs `wrangler deploy` with that build, then the smoke check against `next.albinma.com`.

Every merge deploys, documentation-only ones included. Deploys run one at a time, in order, and are never cancelled once started. Only one deploy waits at a time: a newer one takes the place of the one waiting, and holds everything that one would have deployed. A red `main` or a failed deploy leaves the previous site up, and GitHub's failure email is the only alert.

## The smoke check

`node checks/deploy/smoke.ts <address> <built directory>` fails when:

- the main page does not answer 200;
- a header that the built `_headers` gives that address is missing or different: the whole header set, and `X-Robots-Tag: noindex` on a preview and on the temporary hostname;
- the main page or `/resume.pdf` differs from the built file by one byte.

A new deployment takes a moment to reach the edge, so the check asks up to six times, ten seconds apart, before it fails. It needs the network and no credential, so it also runs by hand against any address and a local `dist/`.

## Rollback

A revert pull request through the normal pipeline: it is checked, merged and deployed like any other. `wrangler rollback` by hand is the emergency path, and `docs/RUNBOOK.md` has the steps.

## Known gaps

- **A preview can outlive its pull request** when the pull request closes while its last `CI` run is still going and the runs finish in an unlucky order. Cloudflare removes the least recently deployed preview once a Worker has 100, so a stray one costs nothing.
- **The first address of a preview was not seen before this was built.** `preview_urls` in `wrangler.jsonc` asks for one, and the `preview` job fails loudly when Wrangler reports none (`docs/SPEC.md` section 21, items 3 and 4).
