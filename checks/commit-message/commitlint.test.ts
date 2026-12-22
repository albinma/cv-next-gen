import lint from "@commitlint/lint";
import { describe, expect, it } from "vitest";
import config from "../../commitlint.config.js";

// The configuration is plain JavaScript, so its rule tuples reach TypeScript
// as arrays and are typed here.
const rules = config.rules as unknown as Parameters<typeof lint>[1];

// Runs the real configuration, so these cases are the rules of
// docs/agents/commits.md as commitlint enforces them.
async function check(message: string) {
  const result = await lint(message, rules, {
    parserOpts: config.parserPreset.parserOpts,
    plugins: { local: config.plugins[0] },
    ignores: config.ignores,
    defaultIgnores: config.defaultIgnores,
  });
  return { valid: result.valid, rules: result.errors.map((e) => e.name) };
}

describe("a commit message that passes", () => {
  it.each([
    "docs: fix a typo",
    "docs(research): add hosting platform findings",
    "feat(schema)!: drop the summary field",
    "chore!: drop Node 24",
    "docs: sharpen the Career Data definition",
    "feat(resume): render the Generic Resume as PDF",
    "chore: 2 pins bumped",
    "fix(site): stop the header overlapping on mobile\n\nThe body is free-form. It can end with a period.",
    "chore: update dependencies\n\nCo-Authored-By: Someone <someone@example.com>",
    "Merge branch 'main' into feature",
    "Merge pull request #1 from someone/branch",
    `chore: ${"a".repeat(65)}`,
  ])("%s", async (message) => {
    expect(await check(message)).toEqual({ valid: true, rules: [] });
  });
});

describe("a commit message that is rejected", () => {
  it.each([
    ["Docs: fix a typo", "type-enum"],
    ["research: add findings", "type-enum"],
    ["adr: record the merge policy", "type-enum"],
    ["fix a typo", "type-empty"],
    ["docs:fix a typo", "type-empty"],
    ["docs:  fix a typo", "type-empty"],
    ["docs(): fix a typo", "type-empty"],
    ["docs: ", "type-empty"],
    ["docs: Fix a typo", "subject-first-letter-lowercase"],
    [
      "docs: Career Data gets a sharper definition",
      "subject-first-letter-lowercase",
    ],
    ["docs: fix a typo.", "subject-full-stop"],
    [`chore: ${"a".repeat(66)}`, "header-max-length"],
    ["docs: fix a typo\nthe second line is not blank", "body-leading-blank"],
    ['Revert "docs: fix a typo"', "type-empty"],
    ["fixup! docs: fix a typo", "type-empty"],
  ])("%s", async (message, rule) => {
    const result = await check(message);
    expect(result.valid).toBe(false);
    expect(result.rules).toContain(rule);
  });
});
