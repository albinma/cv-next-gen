// The merge policy, as pure functions: which pull requests may auto-merge
// (docs/SPEC.md section 15, ADR 0001).
//
// The policy fails closed. `.github/merge-policy.yml` lists what may
// auto-merge, and a path that is not on it waits for the owner. So does
// anything this file cannot read with certainty: a line of the policy file
// it does not understand, or a list of changed files that is not complete.
//
// Nothing here is imported from a package: the workflow that runs it
// installs nothing.

import { overrideLabel } from "../review/review.ts";

/** Where the eligible list lives. Always read from `main`. */
export const policyFile = ".github/merge-policy.yml";

/** One changed file, as the pull request files API returns it. */
export interface ChangedFile {
  filename: string;
  /** The old name, when the file was renamed. */
  previous_filename?: string;
}

export interface PullRequest {
  /** The login of whoever opened it. */
  author: string;
  draft: boolean;
  labels: string[];
  /** The branch it merges into. */
  base: string;
  /** How many files the pull request says it changes. */
  changedFiles: number;
  files: ChangedFile[];
}

export interface Decision {
  eligible: boolean;
  /** Why it waits for the owner. Empty when it is eligible. */
  reasons: string[];
}

// Two shapes and no more: one exact path, or everything under one folder.
// Whatever a fuller pattern language could do, it could also do by mistake.
const folderSuffix = "/**";

function checkPattern(pattern: string, line: number): void {
  const fail = (why: string): never => {
    throw new Error(`${policyFile} line ${line}: ${why}: ${pattern}`);
  };
  const path = pattern.endsWith(folderSuffix)
    ? pattern.slice(0, -folderSuffix.length)
    : pattern;
  if (path === "") fail("a pattern needs a path");
  if (/[*?[\]{}!\\"'#\s]/.test(path)) {
    fail("only an exact path or a folder followed by /** is understood");
  }
  if (path.startsWith("/") || path.endsWith("/")) {
    fail("a path neither starts nor ends with a slash");
  }
  if (path.split("/").some((part) => part === "" || /^\.+$/.test(part))) {
    fail("a path has no empty, . or .. part");
  }
}

/**
 * The patterns of the policy file: a list with one pattern on each line,
 * and nothing else. Anything else in the file is an error, never skipped.
 */
export function parsePolicy(text: string): string[] {
  const patterns: string[] = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    if (raw.trim() === "") return;
    const item = /^- (\S+)$/.exec(raw);
    if (item?.[1] === undefined) {
      throw new Error(
        `${policyFile} line ${index + 1}: not a list item with one pattern: ${raw}`,
      );
    }
    checkPattern(item[1], index + 1);
    patterns.push(item[1]);
  });
  return patterns;
}

/** Whether one path is on the list. Paths are compared exactly, by case. */
export function listed(patterns: string[], path: string): boolean {
  return patterns.some((pattern) =>
    pattern.endsWith(folderSuffix)
      ? path.startsWith(pattern.slice(0, -folderSuffix.length + 1))
      : path === pattern,
  );
}

/**
 * Every path a pull request touches. A delete touches the path it deletes,
 * and a rename touches both the old name and the new one.
 */
export function touched(files: ChangedFile[]): string[] {
  const paths = files.flatMap((file) =>
    file.previous_filename === undefined
      ? [file.filename]
      : [file.previous_filename, file.filename],
  );
  return [...new Set(paths)];
}

/** Whether a pull request may auto-merge, and if not, why. */
export function decide(
  pullRequest: PullRequest,
  patterns: string[],
  repository: { owner: string; defaultBranch: string },
): Decision {
  const reasons: string[] = [];
  if (pullRequest.author !== repository.owner) {
    reasons.push("The owner did not open it.");
  }
  if (pullRequest.draft) reasons.push("It is a draft.");
  if (pullRequest.labels.includes(overrideLabel)) {
    reasons.push(`It carries the ${overrideLabel} label.`);
  }
  if (pullRequest.base !== repository.defaultBranch) {
    reasons.push(`It does not merge into ${repository.defaultBranch}.`);
  }
  if (
    pullRequest.files.length === 0 ||
    pullRequest.files.length !== pullRequest.changedFiles
  ) {
    reasons.push(
      `The list of its changed files is not complete: ${pullRequest.files.length} of ${pullRequest.changedFiles}.`,
    );
  }
  for (const path of touched(pullRequest.files)) {
    if (!listed(patterns, path)) {
      reasons.push(`Not on the eligible list: ${path}`);
    }
  }
  return { eligible: reasons.length === 0, reasons };
}

/**
 * Whether auto-merge is enabled on a pull request the policy does not
 * allow. The auto-merge workflow disables it, but that run can fail or
 * come late, so the required review check asks the same question and
 * never passes while the answer is yes.
 */
export function strayAutoMerge(decision: Decision, enabled: boolean): boolean {
  return enabled && !decision.eligible;
}

export type Switch = "on" | "off";

/** The switch of the workflow. Anything but the exact word "on" is off. */
export function readSwitch(value: string | undefined): Switch {
  return value === "on" ? "on" : "off";
}

export type Action = "enable" | "disable" | "none";

/**
 * What to do to GitHub auto-merge on the pull request. Switched off, the
 * decision is only reported and nothing is touched.
 */
export function nextAction(
  mode: Switch,
  decision: Decision,
  enabled: boolean,
): Action {
  if (mode === "off") return "none";
  if (decision.eligible) return enabled ? "none" : "enable";
  return enabled ? "disable" : "none";
}

/** The decision as the job summary shows it. */
export function report(
  number: number,
  sha: string,
  mode: Switch,
  decision: Decision,
  action: Action,
): string {
  const did = {
    enable: "Auto-merge was enabled.",
    disable: "Auto-merge was disabled.",
    none:
      mode === "off"
        ? "Auto-merge is switched off, so nothing was changed."
        : "Nothing had to change.",
  }[action];
  return [
    `## Merge policy: ${decision.eligible ? "eligible" : "waits for the owner"}`,
    "",
    `Pull request #${number} at ${sha.slice(0, 7)}. ${did}`,
    "",
    ...decision.reasons.map((reason) => `- ${reason}`),
    "",
  ].join("\n");
}
