// The repository settings check, as pure functions: the settings GitHub
// holds against `checks/ruleset.json` (docs/SPEC.md section 14, item 9).
//
// Only what GitHub shows without a credential is compared: the ruleset on
// `main` and the pull request creation policy. The ruleset's bypass list,
// the security features and the auto-merge setting are shown to an
// administrator only, so they are lines of the Audit checklist in
// `docs/RUNBOOK.md` (docs/SPEC.md section 21, item 15).

export interface Expected {
  pull_request_creation_policy: string;
  ruleset: Ruleset;
}

export interface Ruleset {
  name: string;
  target: string;
  enforcement: string;
  bypass_actors?: unknown[];
  conditions: unknown;
  rules: Rule[];
}

export interface Rule {
  type: string;
  parameters?: unknown;
}

export interface Live {
  /** The repository, as `GET /repos/{owner}/{repo}` answers. */
  repository: { pull_request_creation_policy?: unknown };
  /** The ruleset with the expected name, or nothing when there is none. */
  ruleset?: Partial<Ruleset>;
}

/**
 * A value in one fixed form, so that two values that mean the same compare
 * equal: the keys of an object in order, and the items of a list in order.
 * No list in a ruleset has an order that matters.
 */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonical).sort().join(",")}]`;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

const differs = (what: string, expected: unknown, live: unknown) =>
  `${what} differs.\n  expected: ${canonical(expected)}\n  live:     ${canonical(live)}`;

/** Everything in which the live settings differ from the file. */
export function compare(expected: Expected, live: Live): string[] {
  const problems: string[] = [];
  const policy = live.repository.pull_request_creation_policy;
  if (policy !== expected.pull_request_creation_policy) {
    problems.push(
      differs(
        "The pull request creation policy",
        expected.pull_request_creation_policy,
        policy,
      ),
    );
  }

  const wanted = expected.ruleset;
  const ruleset = live.ruleset;
  if (ruleset === undefined) {
    problems.push(`There is no ruleset named ${wanted.name}.`);
    return problems;
  }
  for (const key of ["target", "enforcement", "conditions"] as const) {
    if (canonical(ruleset[key]) !== canonical(wanted[key])) {
      problems.push(differs(`The ruleset's ${key}`, wanted[key], ruleset[key]));
    }
  }
  // GitHub leaves the bypass list out for a reader who is not an
  // administrator. When it is shown, it is compared.
  if (
    ruleset.bypass_actors !== undefined &&
    canonical(ruleset.bypass_actors) !== canonical(wanted.bypass_actors ?? [])
  ) {
    problems.push(
      differs(
        "The ruleset's bypass list",
        wanted.bypass_actors ?? [],
        ruleset.bypass_actors,
      ),
    );
  }

  const liveRules = ruleset.rules ?? [];
  const types = new Set(
    [...wanted.rules, ...liveRules].map((rule) => rule.type),
  );
  for (const type of [...types].sort()) {
    const want = wanted.rules.filter((rule) => rule.type === type);
    const have = liveRules.filter((rule) => rule.type === type);
    if (want.length === 0) {
      problems.push(`The ruleset has a rule the file does not: ${type}.`);
    } else if (have.length === 0) {
      problems.push(`The ruleset lacks the rule ${type}.`);
    } else if (canonical(have) !== canonical(want)) {
      problems.push(differs(`The ruleset's rule ${type}`, want, have));
    }
  }
  return problems;
}
