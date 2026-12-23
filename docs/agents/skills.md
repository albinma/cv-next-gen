# Agents, skills and plugins

Any Supported Agent can run an authoring session here. The decision and its reasons are in `docs/adr/0007-any-supported-agent-can-author-on-three-platforms.md`.

## What each agent reads

| Agent | Instructions | Skills | Committed configuration |
| --- | --- | --- | --- |
| Claude Code | `AGENTS.md`, read directly (v2.1.277 or later) | `.claude/skills/` | `.claude/settings.json` |
| Codex | `AGENTS.md` | `.agents/skills/` | `.codex/rules/` |
| Gemini CLI | `AGENTS.md`, through `.gemini/settings.json` | `.agents/skills/` | `.gemini/settings.json` |
| Cursor | `AGENTS.md` | `.agents/skills/` | none |

- Cursor means its desktop agent. Its terminal client is not claimed.
- A file specific to one agent is committed only after someone has seen it work, or its vendor's own documentation states it. Do not add one on a guess.
- **Never commit a `CLAUDE.md` or a `GEMINI.md`**, at any depth. Either one makes its agent stop reading `AGENTS.md`. A local `CLAUDE.local.md` does the same to Claude Code and no check can see it.
- A folder that needs its own rules for agents carries its own `AGENTS.md`.

## Skills

`.agents/skills/` is the source, one flat folder per skill. Gemini CLI finds a skill only at `.agents/skills/<name>/SKILL.md`, so no category folders.

`.claude/skills/` is a generated copy, committed as real files because Claude Code reads no other folder. Never edit it.

```
node scripts/sync-skills.mjs            copy .agents/skills/ to .claude/skills/
pnpm skills:check                       fail if the copy differs
```

`pnpm verify` runs the check, and so does CI on every pull request. It also fails on a committed `CLAUDE.md` or `GEMINI.md`.

To add or change a skill written for this repo: edit it under `.agents/skills/<name>/`, run the copy, commit both folders.

## Skills written for this repo

| Skill | Does |
| --- | --- |
| `tailoring` | drafts the Tailoring of one Application and renders it: `docs/agents/tailoring.md` |

## Vendored skills

Every engineering and productivity skill of [mattpocock/skills](https://github.com/mattpocock/skills) is copied unchanged, under its MIT licence: 27 skills, named in `.agents/skills/UPSTREAM.json`. Upstream's other folders (`misc`, `in-progress`, `deprecated`) are left out.

- `.agents/skills/UPSTREAM.json` records the source, the version and the commit. `.agents/skills/UPSTREAM-LICENSE` is the upstream licence.
- **Never edit a vendored skill.** Repo-specific behaviour goes in `AGENTS.md` or in `docs/agents/`.
- They say "call the Skill tool", which is Claude Code's wording. In another agent, read it as "use the skill of that name".
- Two of them carry a POSIX shell template (`wizard`, `diagnosing-bugs`). Those are upstream's files, not repo scripts, and on Windows they need the `sh` that Git for Windows ships.
- `setup-matt-pocock-skills` has already been run here: its output is `docs/agents/`. Do not run it again.
- To update: set `version` in `UPSTREAM.json` to an upstream release, run `node scripts/sync-skills.mjs --update`, read the diff, and open one pull request. To add or drop an upstream skill, edit `skills` and do the same.

## Plugins

A plugin may be a dependency only when it exists for both Claude Code and Codex. Today that is Figma's plugin and nothing else. Anything else an agent has installed is that person's own setup.

No agent installs a plugin because a repo names it. Install it once:

| Agent | Install |
| --- | --- |
| Claude Code | `claude plugin install figma@claude-plugins-official`. `.claude/settings.json` already enables it for this project |
| Codex | The Figma plugin from the `openai-curated` marketplace, through `/plugins` |
| Cursor | `/add-plugin figma` |

Work in Figma is done from Claude Code, Codex or Cursor. Gemini CLI cannot write to a Figma file.

## Commands no agent runs

No agent runs `gh pr merge` or applies the `review-overridden` label. `AGENTS.md` states this for every agent.

- Claude Code: `.claude/settings.json` denies both.
- Codex: `.codex/rules/no-merge.rules` forbids `gh pr merge`. Codex loads it only in a project marked as trusted.
- Gemini CLI and Cursor: no project setting can deny a command, so the rule in `AGENTS.md` is all there is.

None of this is a control. The ruleset on `main` is.
