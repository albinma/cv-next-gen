import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { canonical, compare, type Expected, type Live } from "./rules.ts";

const root = path.join(import.meta.dirname, "..", "..");
const expected = JSON.parse(
  fs.readFileSync(path.join(root, "checks", "ruleset.json"), "utf8"),
) as Expected;

/** The settings GitHub would hold if they matched the file exactly. */
function matching(): Live & { ruleset: NonNullable<Live["ruleset"]> } {
  const shown: Partial<Expected["ruleset"]> = structuredClone(expected.ruleset);
  delete shown.bypass_actors;
  return {
    repository: {
      pull_request_creation_policy: expected.pull_request_creation_policy,
    },
    // GitHub adds fields of its own, and hides the bypass list.
    ruleset: { ...shown, id: 1, source: "owner/repo" } as never,
  };
}

const checks = (live: ReturnType<typeof matching>) =>
  (
    live.ruleset.rules?.find((rule) => rule.type === "required_status_checks")
      ?.parameters as { required_status_checks: { context: string }[] }
  ).required_status_checks;

describe("the ruleset file", () => {
  it("requires a pull request and exactly two checks, with no bypass", () => {
    const rules = expected.ruleset.rules;
    expect(rules.map((rule) => rule.type).sort()).toEqual([
      "pull_request",
      "required_status_checks",
    ]);
    expect(checks(matching()).map((check) => check.context)).toEqual([
      "CI",
      "Review",
    ]);
    expect(expected.ruleset.bypass_actors).toEqual([]);
    expect(expected.ruleset.enforcement).toBe("active");
    expect(expected.pull_request_creation_policy).toBe("collaborators_only");
  });
});

describe("canonical", () => {
  it("ignores the order of keys and of list items", () => {
    expect(canonical({ b: [2, 1], a: { d: 1, c: 2 } })).toBe(
      canonical({ a: { c: 2, d: 1 }, b: [1, 2] }),
    );
  });

  it("tells different values apart", () => {
    expect(canonical({ a: [1] })).not.toBe(canonical({ a: [1, 1] }));
    expect(canonical({ a: null })).not.toBe(canonical({}));
  });
});

describe("compare", () => {
  it("finds nothing when the settings match the file", () => {
    expect(compare(expected, matching())).toEqual([]);
  });

  it("finds nothing when only the order differs", () => {
    const live = matching();
    live.ruleset.rules?.reverse();
    checks(live).reverse();
    expect(compare(expected, live)).toEqual([]);
  });

  it("finds a pull request creation policy that is open to all", () => {
    const live = matching();
    live.repository.pull_request_creation_policy = "all";
    expect(compare(expected, live)).toHaveLength(1);
  });

  it("finds a pull request creation policy that is not shown", () => {
    const live = matching();
    live.repository = {};
    expect(compare(expected, live)).toHaveLength(1);
  });

  it("finds a missing ruleset", () => {
    const { repository } = matching();
    expect(compare(expected, { repository })).toEqual([
      "There is no ruleset named main.",
    ]);
  });

  it("finds a ruleset that is not enforced", () => {
    const live = matching();
    live.ruleset.enforcement = "disabled";
    expect(compare(expected, live)[0]).toContain("enforcement");
  });

  it("finds a ruleset that covers another branch", () => {
    const live = matching();
    live.ruleset.conditions = {
      ref_name: { include: ["refs/heads/other"], exclude: [] },
    };
    expect(compare(expected, live)[0]).toContain("conditions");
  });

  it("finds a required check that was removed", () => {
    const live = matching();
    checks(live).pop();
    expect(compare(expected, live)[0]).toContain("required_status_checks");
  });

  it("finds a required check that was added", () => {
    const live = matching();
    checks(live).push({ context: "extra" });
    expect(compare(expected, live)).toHaveLength(1);
  });

  it("finds a rule that was removed", () => {
    const live = matching();
    live.ruleset.rules = live.ruleset.rules?.filter(
      (rule) => rule.type !== "pull_request",
    );
    expect(compare(expected, live)).toEqual([
      "The ruleset lacks the rule pull_request.",
    ]);
  });

  it("finds a rule the file does not have", () => {
    const live = matching();
    live.ruleset.rules?.push({ type: "deletion" });
    expect(compare(expected, live)).toEqual([
      "The ruleset has a rule the file does not: deletion.",
    ]);
  });

  it("finds a changed parameter of a rule", () => {
    const live = matching();
    const rule = live.ruleset.rules?.find(
      (item) => item.type === "pull_request",
    );
    (
      rule?.parameters as { allowed_merge_methods: string[] }
    ).allowed_merge_methods.push("merge");
    expect(compare(expected, live)[0]).toContain("pull_request");
  });

  it("finds a bypass, when GitHub shows the list", () => {
    const live = matching();
    live.ruleset.bypass_actors = [{ actor_type: "RepositoryRole" }];
    expect(compare(expected, live)[0]).toContain("bypass");
  });

  it("accepts an empty bypass list, when GitHub shows it", () => {
    const live = matching();
    live.ruleset.bypass_actors = [];
    expect(compare(expected, live)).toEqual([]);
  });
});
