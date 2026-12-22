---
status: accepted
---

# Any Supported Agent can author, on three platforms

The repo was set up around Claude Code alone: `CLAUDE.md` held the rules, skills came from Claude Code plugins, and the spec said those plugins were declared, not vendored. We decided that an authoring session works in any Supported Agent (Claude Code, Codex, Gemini CLI and Cursor) and on native Windows, Linux and macOS, because the owner's positioning is tool-agnostic and a repo that shows an agentic process should not depend on one vendor's client.

`AGENTS.md` is the one instruction file. `CLAUDE.md` is deleted, with no import file left behind, because Claude Code reads `AGENTS.md` directly from v2.1.277 when no `CLAUDE.md` exists in the project.

Skills live in `.agents/skills/`, one flat folder per skill. Codex, Gemini CLI and Cursor read that folder. Claude Code reads only `.claude/skills/`, so a script mirrors the folder there as committed files and a check fails when the copy differs.

Every engineering and productivity skill of `mattpocock/skills` is vendored, unchanged, at one pinned version: 27 skills, named in `.agents/skills/UPSTREAM.json`. This reverses the spec's "not vendored". A plugin install is a per-user, per-agent step, and a repo that needs one before its own workflow runs is not agent-agnostic.

A plugin may still be a dependency when it exists for both Claude Code and Codex. Today that is the Figma plugin only.

The reviewer of ADR 0001 stays Claude Code only. Its protected paths now read: `.github/`, `.claude/`, `.agents/`, `.gemini/`, `.codex/`, every `AGENTS.md` and `docs/agents/`. `CLAUDE.md` leaves the list because the file no longer exists.

## Considered Options

- **Keep `CLAUDE.md` as a one-line import of `AGENTS.md`**: the documented way to serve older Claude Code versions. Rejected as unneeded: the owner's version reads `AGENTS.md` directly, and the reviewer's version is pinned.
- **Symlinks from `.claude/skills/` into `.agents/skills/`**: rejected. A Windows clone without developer mode turns a symlink into a text file.
- **Vendor only the skills in use**: the first version of this decision, which vendored six (three planning skills and the three they call). Rejected a day later, when the build needed its ticket and implementation skills too. A hand-picked subset has to be traced for dependencies again each time one is added, and an agent other than Claude Code has no other way to get the rest.
- **Declare the upstream skills as a plugin for each agent**: rejected. Gemini CLI has no managed install for them, and no agent installs a plugin because a repo names it.
- **A reviewer per agent vendor**: rejected. One reviewer on the owner's existing subscription keeps the running cost near zero, and the review must not depend on which agent wrote the change.
- **Declare Figma as a plain MCP server in four configuration files**: rejected in favour of the plugin, which brings the skills that writing to a Figma file requires.

## Consequences

- A committed `CLAUDE.md` or `GEMINI.md` anywhere makes that agent stop reading `AGENTS.md`, so a check fails on both. A local, uncommitted `CLAUDE.local.md` has the same effect and no check can see it.
- The reviewer's Claude Code version is pinned at v2.1.281 or later. Earlier versions can skip `AGENTS.md` in some sessions.
- Only Claude Code has a dependable project setting that denies a command. For the other agents, "no agent merges" is a rule in `AGENTS.md`. It was a convention before and it still is: the ruleset on `main` is the control.
- A file specific to one agent is committed only after someone has seen it work. Cursor means its desktop agent. Its terminal client is not claimed.
- Work in Figma is done from Claude Code, Codex or Cursor. Gemini CLI cannot write to a Figma file.
- The vendored skills are never edited here. Repo-specific behaviour stays in `AGENTS.md` and `docs/agents/`, and an update is one pull request that copies a newer version.
- The three platforms are a guideline that CI does not prove. CI runs on Linux only, and byte-identical resume output on Windows is untested.
