import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { overrideLabel } from "../review/review.ts";
import {
  decide,
  listed,
  nextAction,
  parsePolicy,
  policyFile,
  readSwitch,
  report,
  strayAutoMerge,
  touched,
  type Decision,
  type PullRequest,
} from "./policy.ts";
import { appJwt } from "./run.ts";

const root = path.join(import.meta.dirname, "..", "..");
const read = (...parts: string[]) =>
  fs.readFileSync(path.join(root, ...parts), "utf8");

const patterns = ["src/lib/**", "README.md"];
const repository = { owner: "owner", defaultBranch: "main" };
const eligible: PullRequest = {
  author: "owner",
  draft: false,
  labels: [],
  base: "main",
  changedFiles: 2,
  files: [{ filename: "src/lib/a.ts" }, { filename: "README.md" }],
};
const withFiles = (files: PullRequest["files"]): PullRequest => ({
  ...eligible,
  changedFiles: files.length,
  files,
});

describe("the policy file", () => {
  it("holds the eligible list of the spec and nothing else", () => {
    expect(read(...policyFile.split("/"))).toBe(
      "- src/lib/**\n- README.md\n- GLOSSARY.md\n- docs/research/**\n",
    );
  });

  it("parses to that list", () => {
    expect(parsePolicy(read(...policyFile.split("/")))).toEqual([
      "src/lib/**",
      "README.md",
      "GLOSSARY.md",
      "docs/research/**",
    ]);
  });
});

describe("parsePolicy", () => {
  it("reads one pattern from each list item", () => {
    expect(parsePolicy("- a/**\n- b.md\n")).toEqual(["a/**", "b.md"]);
  });

  it("reads an empty file as a list with nothing on it", () => {
    expect(parsePolicy("\n")).toEqual([]);
  });

  it.each([
    ["a comment", "# everything\n- a.md\n"],
    ["a key", "eligible:\n  - a.md\n"],
    ["a bare line", "a.md\n"],
    ["an indented item", "  - a.md\n"],
    ["two patterns on a line", "- a.md b.md\n"],
    ["a quoted pattern", '- "a.md"\n'],
    ["a wildcard that matches everything", "- **\n"],
    ["a wildcard in a name", "- src/*.ts\n"],
    ["a wildcard in the middle", "- src/**/a.ts\n"],
    ["a folder wildcard with one star", "- src/*\n"],
    ["a negation", "- !src/lib/secret.ts\n"],
    ["a path from the root", "- /src/lib/**\n"],
    ["a path that climbs", "- src/../.github/**\n"],
    ["a folder with a trailing slash", "- src/lib/\n"],
    ["a flow list", "[a.md, b.md]\n"],
  ])("refuses %s", (_name, text) => {
    expect(() => parsePolicy(text)).toThrow(policyFile);
  });
});

describe("listed", () => {
  it("matches an exact path", () => {
    expect(listed(patterns, "README.md")).toBe(true);
  });

  it("matches everything under a folder, at any depth", () => {
    expect(listed(patterns, "src/lib/a.ts")).toBe(true);
    expect(listed(patterns, "src/lib/site/view.test.ts")).toBe(true);
  });

  it.each([
    "src/library/a.ts",
    "src/lib",
    "src/site/README.md",
    "docs/README.md",
    "readme.md",
    "README.md.bak",
    "other/src/lib/a.ts",
    "AGENTS.md",
  ])("does not match %s", (file) => {
    expect(listed(patterns, file)).toBe(false);
  });

  it("matches nothing when the list is empty", () => {
    expect(listed([], "README.md")).toBe(false);
  });
});

describe("touched", () => {
  it("counts both names of a rename", () => {
    expect(
      touched([{ filename: "src/lib/b.ts", previous_filename: "AGENTS.md" }]),
    ).toEqual(["AGENTS.md", "src/lib/b.ts"]);
  });

  it("counts a path once", () => {
    expect(touched([{ filename: "a" }, { filename: "a" }])).toEqual(["a"]);
  });
});

describe("decide", () => {
  it("lets a pull request through when every file is on the list", () => {
    expect(decide(eligible, patterns, repository)).toEqual({
      eligible: true,
      reasons: [],
    });
  });

  it("fails closed: a path that is not on the list waits for the owner", () => {
    const decision = decide(
      withFiles([{ filename: "src/lib/a.ts" }, { filename: "new/thing.ts" }]),
      patterns,
      repository,
    );
    expect(decision.eligible).toBe(false);
    expect(decision.reasons).toEqual([
      "Not on the eligible list: new/thing.ts",
    ]);
  });

  it("fails closed: nothing is eligible when the list is empty", () => {
    expect(decide(eligible, [], repository).eligible).toBe(false);
  });

  it("counts a deleted file like any other", () => {
    // The API reports a delete as one more file, with its path.
    const decision = decide(
      withFiles([{ filename: ".github/workflows/ci.yml" }]),
      patterns,
      repository,
    );
    expect(decision.eligible).toBe(false);
  });

  it("checks the old name of a rename", () => {
    const decision = decide(
      withFiles([
        { filename: "src/lib/rules.ts", previous_filename: "checks/rules.ts" },
      ]),
      patterns,
      repository,
    );
    expect(decision.reasons).toEqual([
      "Not on the eligible list: checks/rules.ts",
    ]);
  });

  it("checks the new name of a rename", () => {
    const decision = decide(
      withFiles([
        { filename: "checks/a.ts", previous_filename: "src/lib/a.ts" },
      ]),
      patterns,
      repository,
    );
    expect(decision.reasons).toEqual(["Not on the eligible list: checks/a.ts"]);
  });

  it("never lets a draft through", () => {
    expect(decide({ ...eligible, draft: true }, patterns, repository)).toEqual({
      eligible: false,
      reasons: ["It is a draft."],
    });
  });

  it("never lets through what the owner did not open", () => {
    const decision = decide(
      { ...eligible, author: "someone" },
      patterns,
      repository,
    );
    expect(decision.eligible).toBe(false);
    expect(
      decide({ ...eligible, author: "" }, patterns, repository).eligible,
    ).toBe(false);
    expect(
      decide({ ...eligible, author: "Owner" }, patterns, repository).eligible,
    ).toBe(false);
  });

  it("never lets through a pull request with the override label", () => {
    const decision = decide(
      { ...eligible, labels: ["bug", overrideLabel] },
      patterns,
      repository,
    );
    expect(decision.eligible).toBe(false);
    expect(decision.reasons[0]).toContain(overrideLabel);
  });

  it("never lets through a pull request into another branch", () => {
    expect(
      decide({ ...eligible, base: "other" }, patterns, repository).eligible,
    ).toBe(false);
  });

  it("never lets through a list of files that is not complete", () => {
    expect(
      decide({ ...eligible, changedFiles: 3001 }, patterns, repository)
        .eligible,
    ).toBe(false);
  });

  it("never lets through a pull request that changes no file", () => {
    expect(decide(withFiles([]), patterns, repository).eligible).toBe(false);
  });

  it("gives every reason at once", () => {
    const decision = decide(
      {
        ...withFiles([{ filename: "AGENTS.md" }, { filename: "mise.toml" }]),
        draft: true,
      },
      patterns,
      repository,
    );
    expect(decision.reasons).toHaveLength(3);
  });

  it("keeps the rule files of the repo off the committed list", () => {
    const committed = parsePolicy(read(...policyFile.split("/")));
    for (const file of [
      policyFile,
      ".github/workflows/auto-merge.yml",
      ".claude/agents/reviewer.md",
      ".claude/settings.json",
      ".agents/skills/pr/SKILL.md",
      "AGENTS.md",
      "src/site/AGENTS.md",
      "docs/agents/merge.md",
      "docs/adr/0001-agents-review-a-policy-decides-github-merges.md",
      "docs/SPEC.md",
      "docs/RUNBOOK.md",
      "checks/ruleset.json",
      "checks/budgets.json",
      "checks/merge-policy/policy.ts",
      "checks/verify.ts",
      "checks/verify.test.ts",
      "checks/review/run.ts",
      "data/career/profile.yaml",
      "src/site/styles/base.css",
      "src/design/tokens.json",
      "tests/screenshots/main-light-desktop.png",
      "pnpm-lock.yaml",
      "mise.toml",
      "package.json",
      "wrangler.jsonc",
      "lefthook.yml",
      "eslint.config.js",
    ]) {
      expect(
        decide(withFiles([{ filename: file }]), committed, repository).eligible,
        file,
      ).toBe(false);
    }
  });
});

describe("nextAction", () => {
  const yes: Decision = { eligible: true, reasons: [] };
  const no: Decision = { eligible: false, reasons: ["It is a draft."] };

  it("enables auto-merge on an eligible pull request", () => {
    expect(nextAction("on", yes, false)).toBe("enable");
  });

  it("disables it when a later push makes the pull request ineligible", () => {
    expect(nextAction("on", no, true)).toBe("disable");
  });

  it("changes nothing when it is already as it should be", () => {
    expect(nextAction("on", yes, true)).toBe("none");
    expect(nextAction("on", no, false)).toBe("none");
  });

  it("changes nothing while it is switched off", () => {
    expect(nextAction("off", yes, false)).toBe("none");
    expect(nextAction("off", no, true)).toBe("none");
  });
});

describe("strayAutoMerge", () => {
  const yes: Decision = { eligible: true, reasons: [] };
  const no: Decision = { eligible: false, reasons: ["It is a draft."] };

  it("is auto-merge enabled where the policy does not allow it", () => {
    expect(strayAutoMerge(no, true)).toBe(true);
  });

  it("is nothing else", () => {
    expect(strayAutoMerge(no, false)).toBe(false);
    expect(strayAutoMerge(yes, true)).toBe(false);
    expect(strayAutoMerge(yes, false)).toBe(false);
  });
});

describe("the review check", () => {
  const source = read("checks", "review", "run.ts");

  it("asks the merge policy before anything can make it pass", () => {
    const guard = source.indexOf("strayAutoMerge(decision");
    const firstExit = source.indexOf("process.exit(");
    expect(guard).toBeGreaterThan(0);
    expect(guard).toBeLessThan(firstExit);
  });

  it("fails when auto-merge stays enabled against the policy", () => {
    expect(source).toContain("disablePullRequestAutoMerge");
    expect(source).toMatch(
      /readPullRequest\(\)\.auto_merge !== null\) \{\s+throw new Error/,
    );
  });
});

describe("the gate runner", () => {
  it("is not in a folder that may auto-merge", () => {
    expect(fs.existsSync(path.join(root, "checks", "verify.ts"))).toBe(true);
    expect(fs.existsSync(path.join(root, "src", "lib", "verify.ts"))).toBe(
      false,
    );
    expect(read("package.json")).toContain('"verify": "node checks/verify.ts"');
  });
});

describe("readSwitch", () => {
  it("is on for the exact word and off for anything else", () => {
    expect(readSwitch("on")).toBe("on");
    for (const value of ["off", "", undefined, "ON", "true", "1", " on"]) {
      expect(readSwitch(value)).toBe("off");
    }
  });
});

describe("report", () => {
  it("says why a pull request waits", () => {
    const text = report(
      7,
      "abcdef1234",
      "off",
      { eligible: false, reasons: ["It is a draft."] },
      "none",
    );
    expect(text).toContain("waits for the owner");
    expect(text).toContain("#7 at abcdef1");
    expect(text).toContain("- It is a draft.");
    expect(text).toContain("switched off");
  });
});

describe("appJwt", () => {
  it("is a statement the App's public key verifies", () => {
    const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", {
      modulusLength: 2048,
    });
    const pem = privateKey.export({ type: "pkcs1", format: "pem" }).toString();
    const now = new Date("2026-01-01T00:00:00Z");
    const [header, payload, signature] = appJwt("Iv23client", pem, now).split(
      ".",
    );
    expect(
      JSON.parse(Buffer.from(header ?? "", "base64url").toString()),
    ).toEqual({ alg: "RS256", typ: "JWT" });
    const seconds = now.getTime() / 1000;
    expect(
      JSON.parse(Buffer.from(payload ?? "", "base64url").toString()),
    ).toEqual({ iat: seconds - 60, exp: seconds + 300, iss: "Iv23client" });
    expect(
      crypto
        .createVerify("RSA-SHA256")
        .update(`${header}.${payload}`)
        .verify(publicKey, Buffer.from(signature ?? "", "base64url")),
    ).toBe(true);
  });
});

describe("the workflow", () => {
  const workflow = read(".github", "workflows", "auto-merge.yml");
  const code = workflow.replace(/#.*$/gm, "");

  it("is switched on, in one place", () => {
    expect(code).toMatch(/^ {2}AUTO_MERGE: "on"$/m);
    expect(code.match(/AUTO_MERGE/g)).toHaveLength(1);
  });

  it("runs from main and holds its key in an environment", () => {
    expect(code).toContain("pull_request_target:");
    expect(code).toMatch(
      /environment:\n {6}name: merge\n {6}deployment: false\n/,
    );
    expect(code).toContain("permissions: {}");
  });

  it("takes nothing from the pull request and installs nothing", () => {
    expect(code).not.toMatch(/\bref:/);
    expect(code).not.toContain("head.");
    expect(code).not.toMatch(/pnpm|npm|npx/);
    expect(code).toContain("install_args: node\n");
  });

  it("runs again on every event that can change the answer", () => {
    for (const type of [
      "opened",
      "reopened",
      "synchronize",
      "edited",
      "ready_for_review",
      "converted_to_draft",
      "labeled",
      "unlabeled",
    ]) {
      expect(code).toContain(`- ${type}\n`);
    }
  });

  it("never cancels a run", () => {
    expect(code).toContain("cancel-in-progress: false");
  });

  it("gets no write permission from the workflow token", () => {
    expect(code).not.toMatch(/: write/);
  });
});

describe("the scripts of the workflow", () => {
  it("import nothing that would have to be installed", () => {
    for (const file of ["policy.ts", "run.ts"]) {
      const imports = [
        ...read("checks", "merge-policy", file).matchAll(
          /^import[^;]*?from "([^"]+)";/gms,
        ),
      ].map((match) => match[1] ?? "");
      expect(imports.length).toBeGreaterThan(0);
      for (const source of imports) {
        expect(source, `${file} imports ${source}`).toMatch(/^(node:|\.)/);
      }
    }
  });

  it("never run a merge command", () => {
    for (const file of ["policy.ts", "run.ts"]) {
      const source = read("checks", "merge-policy", file);
      expect(source).not.toMatch(
        /mergePullRequest|\/merge(?!-policy)\b|pr merge/,
      );
    }
  });
});
