// The repository settings check: `pnpm settings:check`. It reads the
// settings GitHub holds and compares them with `checks/ruleset.json`.
//
// It asks GitHub without a credential. In CI the workflow token is passed
// in, only because requests without one are refused when too many come
// from the same address. The token shows nothing more.

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { compare, type Expected, type Ruleset } from "./rules.ts";

const root = path.join(import.meta.dirname, "..", "..");
const apiUrl = process.env.GITHUB_API_URL ?? "https://api.github.com";
const repo = process.env.GITHUB_REPOSITORY ?? "albinma/cv-next-gen";

async function github(url: string): Promise<unknown> {
  const token = process.env.SETTINGS_TOKEN ?? "";
  const response = await fetch(`${apiUrl}${url}`, {
    headers: {
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      ...(token === "" ? {} : { authorization: `Bearer ${token}` }),
    },
  });
  if (!response.ok) {
    throw new Error(
      `GET ${url} answered ${response.status}: ${await response.text()}`,
    );
  }
  return response.json();
}

if (import.meta.main) {
  const expected = JSON.parse(
    fs.readFileSync(path.join(root, "checks", "ruleset.json"), "utf8"),
  ) as Expected;

  const repository = (await github(`/repos/${repo}`)) as {
    pull_request_creation_policy?: unknown;
  };
  const rulesets = (await github(
    `/repos/${repo}/rulesets?includes_parents=false&per_page=100`,
  )) as { id: number; name: string }[];
  const found = rulesets.filter(
    (ruleset) => ruleset.name === expected.ruleset.name,
  );
  const ruleset =
    found[0] === undefined
      ? undefined
      : ((await github(
          `/repos/${repo}/rulesets/${found[0].id}`,
        )) as Partial<Ruleset>);

  const problems = compare(expected, { repository, ruleset });
  if (rulesets.length !== 1) {
    problems.push(
      `The repository has ${rulesets.length} rulesets, and the file describes one.`,
    );
  }
  if (problems.length > 0) {
    console.error(
      `The settings of ${repo} differ from checks/ruleset.json:\n\n${problems.join("\n\n")}\n\nChange the setting by hand, or change the file in a pull request the owner merges. See docs/RUNBOOK.md.`,
    );
    process.exit(1);
  }
  console.log(`The settings of ${repo} match checks/ruleset.json.`);
}
