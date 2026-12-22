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
