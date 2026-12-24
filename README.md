# cv-next-gen

The source of the next [albinma.com](https://albinma.com): the public site, the resume rendering and the local Tailoring workflow. `docs/SPEC.md` is what it is built from.

## Setup

The toolchain is pinned in `mise.toml`. With [mise](https://mise.jdx.dev) installed:

```
mise install
pnpm install
pnpm verify
```

Every command is a package script, so `pnpm <name>` is the whole interface.

| Command | What it does |
| --- | --- |
| `pnpm lint` | ESLint |
| `pnpm format` | Prettier, writing the changes |
| `pnpm typecheck` | `astro check` |
| `pnpm test` | The unit tests |
| `pnpm dev`, `pnpm build`, `pnpm preview` | The site, through the Astro CLI |
| `pnpm career:check` | Career Data against its schemas, its rules and the identifier ledger |
| `pnpm case-studies:check` | Every Case Study: the number check against its Project's metrics, and the skeleton gate |
| `pnpm resume:check` | Renders the Generic Resume and runs its gates, the page snapshots included |
| `pnpm app check <tailoring.md>` | The Tailoring check: fails a Tailoring that adds a claim that is not in Career Data |
| `pnpm app render <Application folder>` | Runs the Tailoring check, then renders the Tailored Resume, the Cover Letter and the review report into `out/`. Needs the contact file in `private/` |
| `pnpm app new <company> <role> <posting link>` | Scaffolds an Application folder under `private/applications/`, with its record and an empty `posting.md` |
| `pnpm app list` | Lists every Application with its Application Status, and checks every `sent/` folder against its manifest |
| `pnpm app approve <Application folder>` | Freezes the Sent Documents of one Application, after a typed confirmation. Only the owner runs it |
| `pnpm values:check` | Fails on a raw colour or size value in the styles of the site |
| `pnpm site:check` | Builds the site and runs the build gates, the Agent Surface gates and the scan of the output |
| `pnpm test:browser` | Builds the site and runs the browser suite. Needs Docker |
| `pnpm screenshots` | Regenerates the page screenshots in the pinned container. Needs Docker |
| `pnpm settings:check` | Compares the ruleset on `main` and the pull request creation policy, as GitHub holds them, with `checks/ruleset.json`. Needs the network |
| `pnpm skills:check` | Fails when `.claude/skills/` differs from `.agents/skills/` |
| `pnpm verify` | Everything the aggregate check runs, locally. `pnpm verify <step>` runs one step |

## Licence

The code is MIT. The content (everything under `data/`, and any image of the owner's work) is all rights reserved, and each font keeps its upstream licence. See `LICENSE`.
