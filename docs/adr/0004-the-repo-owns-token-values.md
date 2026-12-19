# The repo owns token values, Figma owns the look

Design has two sources of truth, split by kind. Figma is the source of truth for how the site and the resume look: layout, composition and component design. The repo is the source of truth for token values (colour, type scale, spacing), held in one DTCG JSON file. Values are exported from Figma once, when the visual direction is chosen. After that a change lands in the repo first and an agent pushes it into Figma variables.

The reason is that only one direction can be checked. Reading variables out of Figma in CI needs the Variables REST API, which is Enterprise only, so a Figma-owned token could never be diffed, reviewed in a pull request or verified. A file in the repo can be all three. When the two disagree, the repo is right and Figma is stale.

## Considered Options

- **Figma owns everything, tokens included**: rejected. No plan below Enterprise lets CI read variables, so every token change would be a manual export that nothing verifies.
- **The repo owns everything and Figma is generated from code**: rejected. The owner makes the taste calls in Figma, and a file generated from code is a picture of the site, not a place to design it.

## Consequences

- The token file has two layers, raw values and semantic names with a mode dimension, so a second colour mode is a change to values and not to components.
- A component never holds a raw colour or size value. A check enforces this.
- Pushing the token file into Figma is a manual, repeated step done by an agent. It relies on a paid Figma seat with agent write access. Without one the Figma side is read-only and goes stale.

Research: `docs/research/figma-workflow.md` on the `research/figma-workflow` branch.
