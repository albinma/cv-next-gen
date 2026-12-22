# Runbook

What is set by hand, and the procedures that are run by hand. `docs/SPEC.md` section 16 lists everything this file will hold.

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
