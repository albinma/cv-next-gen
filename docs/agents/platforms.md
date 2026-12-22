# Platforms

The repo is developed and run on Windows, Linux and macOS. Windows means native Windows (PowerShell and Git for Windows), not WSL.

This is a guideline. CI runs on Linux only and proves nothing about the other two, so the rules below are what keeps them working.

## The rules

- **Every command is a package script backed by Node.** No package script calls `sh`, `bash` or a Unix tool such as `rm`, `cp` or `grep`. A script is a TypeScript file that Node runs directly, with no flag and no compile step. `scripts/sync-skills.mjs` is older than `package.json` and is still run as `node scripts/sync-skills.mjs`.
- **Build paths with `node:path`.** Never join path parts with `/` or `\` by hand, and never compare two paths as plain strings.
- **No symlinks.** A Windows clone without developer mode turns a symlink into a text file. Copy the file and check the copy, as `scripts/sync-skills.mjs` does.
- **Line endings are LF everywhere.** `.gitattributes` sets this, so a check that compares bytes gives the same answer on every platform.
- **File names differ by more than case**, and never use a character Windows rejects (`< > : " | ? *`) or a reserved name such as `con` or `nul`.
- **A tool is added only if it runs on all three.** The pinned toolchain (mise, Node, pnpm, Typst, lefthook) does.

## Known gaps

- **Resume bytes on Windows are untested.** Typst output was confirmed byte-identical on macOS and Linux only (ADR 0005). The committed snapshots are regenerated and compared on Linux in CI. A render that differs on Windows is this gap, not a bug in the change being made: say so in the pull request and let CI decide.
- **The commit message hook is a POSIX shell script.** `.githooks/commit-msg` and `scripts/lint-commit-msg.sh` run on Windows through the `sh` that Git for Windows ships. Both are replaced by lefthook and commitlint when the scaffold lands.
