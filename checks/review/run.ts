// The review check: one run of .github/workflows/review.yml (docs/SPEC.md
// section 15). It runs from `main`, on `pull_request_target`, so this file,
// the reviewer's definition in .claude/agents/ and the settings beside it
// are always the ones on `main`, never the pull request's.
//
// The pull request is read, never run: its diff and its tree are written
// to a folder outside the working directory, as files for the reviewer to
// read. Nothing from it is installed, built or executed, and this job
// installs no dependency of the project either (docs/SPEC.md section 13).
//
// It needs, in the environment:
//
//   GH_TOKEN                   the workflow token, to read the pull request
//                              and to comment and label
//   CLAUDE_CODE_OAUTH_TOKEN    the reviewer's subscription token
//   GITHUB_REPOSITORY          owner/name
//   GITHUB_REPOSITORY_OWNER    the owner
//   PR_NUMBER, EVENT_ACTION    from the pull request event
//   RUNNER_TEMP                a folder outside the working directory

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import {
  atLeast,
  failedRounds,
  formatComment,
  holdsSecret,
  humanLabel,
  instructionFiles,
  minimumVersion,
  needsHuman,
  nextStep,
  parseReview,
  renamedSuffix,
  reviewRequest,
  roundsOf,
  type Comment,
  type Round,
} from "./review.ts";
import {
  decide,
  parsePolicy,
  policyFile,
  strayAutoMerge,
  type ChangedFile,
} from "../merge-policy/policy.ts";

const root = path.join(import.meta.dirname, "..", "..");

function need(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === "") {
    throw new Error(`The review check needs ${name} in its environment`);
  }
  return value;
}

/** Run a program without a shell and return what it printed. */
function run(
  program: string,
  args: string[],
  options: { input?: string; env?: NodeJS.ProcessEnv; timeout?: number } = {},
): string {
  const result = spawnSync(program, args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    ...options,
  });
  if (result.error !== undefined) {
    throw new Error(`Cannot run ${program}: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(
      `${program} ${args[0] ?? ""} failed:\n${result.stderr.trim() || result.stdout.trim()}`,
    );
  }
  return result.stdout;
}

const api = (args: string[], input?: string) =>
  run("gh", ["api", ...args], input === undefined ? {} : { input });

/**
 * A tree made safe to read: every symbolic link and every .claude folder
 * removed, and every file that instructs an agent renamed.
 */
export function strip(folder: string): void {
  for (const item of fs.readdirSync(folder, { withFileTypes: true })) {
    const file = path.join(folder, item.name);
    // A link could point at a file outside the tree, and the reviewer would
    // read it as if it were part of the pull request.
    if (item.isSymbolicLink()) {
      fs.rmSync(file, { force: true });
    } else if (item.isDirectory()) {
      // The reviewer's rules come from main. A copy in the pull request
      // must never be picked up as configuration.
      if (item.name === ".claude" || item.name === ".git") {
        fs.rmSync(file, { recursive: true, force: true });
      } else {
        strip(file);
      }
    } else if (item.name === ".git") {
      fs.rmSync(file, { force: true });
    } else if (instructionFiles.includes(item.name)) {
      // Under its own name the reviewer could load it as its own rules.
      fs.renameSync(file, `${file}${renamedSuffix}`);
    }
  }
}

/**
 * The pull request as files to read: its diff against main and its tree.
 * Returns where they are and the commit they were read from.
 */
export function materialize(
  number: number,
  work: string,
): { sha: string; diffFile: string; treeFolder: string } {
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  const ref = "refs/remotes/review/head";
  run("git", [
    "fetch",
    "--no-tags",
    "origin",
    `+refs/pull/${number}/head:${ref}`,
  ]);
  const sha = run("git", ["rev-parse", ref]).trim();
  const base = run("git", ["merge-base", "HEAD", sha]).trim();
  const diffFile = path.join(work, "diff.patch");
  fs.writeFileSync(
    diffFile,
    run("git", ["diff", "--no-ext-diff", "--no-textconv", `${base}..${sha}`]),
  );
  const treeFolder = path.join(work, "tree");
  // No hook runs: the job never installed any, and a checkout of a
  // worktree runs none from the commit it checks out.
  run("git", ["worktree", "add", "--detach", "--force", treeFolder, sha]);
  strip(treeFolder);
  run("git", ["worktree", "prune"]);
  return { sha, diffFile, treeFolder };
}

/** The version of the Claude Code on the path. */
function claudeVersion(): string {
  const version = /^(\d+\.\d+\.\d+)/.exec(run("claude", ["--version"]))?.[1];
  if (version === undefined)
    throw new Error("Cannot read the Claude Code version");
  return version;
}

/** Run the reviewer on the files and return what it printed. */
export function review(
  request: string,
  treeFolder: string,
  work: string,
): string {
  // The reviewer gets its own token and nothing else of this job's.
  const env: NodeJS.ProcessEnv = { ...process.env, DISABLE_UPDATES: "1" };
  delete env.GH_TOKEN;
  delete env.GITHUB_TOKEN;
  delete env.ANTHROPIC_API_KEY;
  return run(
    "claude",
    [
      "--print",
      "--agent",
      "reviewer",
      "--output-format",
      "json",
      "--json-schema",
      fs.readFileSync(path.join(import.meta.dirname, "schema.json"), "utf8"),
      // Read-only, three times over: the tools it has at all, a mode that
      // refuses whatever would ask, and no server or command from anywhere.
      "--tools",
      "Read,Grep,Glob",
      "--permission-mode",
      "dontAsk",
      "--strict-mcp-config",
      "--disable-slash-commands",
      "--no-session-persistence",
      "--add-dir",
      work,
      "--add-dir",
      treeFolder,
    ],
    { input: request, env, timeout: 15 * 60 * 1000 },
  );
}

if (import.meta.main) {
  const repo = need("GITHUB_REPOSITORY");
  const number = Number(need("PR_NUMBER"));
  const action = need("EVENT_ACTION");
  const token = need("CLAUDE_CODE_OAUTH_TOKEN");
  if (!Number.isInteger(number) || number <= 0) {
    throw new Error("PR_NUMBER is not a pull request number");
  }

  const readPullRequest = () =>
    JSON.parse(api([`repos/${repo}/pulls/${number}`])) as {
      node_id: string;
      title: string;
      body: string | null;
      draft: boolean;
      changed_files: number;
      user: { login: string } | null;
      head: { sha: string };
      base: { ref: string; repo: { default_branch: string } };
      labels: { name: string }[];
      auto_merge: object | null;
    };
  const pullRequest = readPullRequest();
  const changed = (
    JSON.parse(
      api(["--paginate", "--slurp", `repos/${repo}/pulls/${number}/files`]),
    ) as (ChangedFile & { status: string })[][]
  ).flat();

  // The merge policy, asked a second time. This check is required and runs
  // on every push and every label, so a pull request the policy does not
  // allow can never pass it with auto-merge still enabled: not when the
  // auto-merge workflow failed, and not when the override label made this
  // check pass before that workflow ran.
  const decision = decide(
    {
      author: pullRequest.user?.login ?? "",
      draft: pullRequest.draft,
      labels: pullRequest.labels.map((label) => label.name),
      base: pullRequest.base.ref,
      changedFiles: pullRequest.changed_files,
      files: changed,
    },
    parsePolicy(
      fs.readFileSync(path.join(root, ...policyFile.split("/")), "utf8"),
    ),
    {
      owner: need("GITHUB_REPOSITORY_OWNER"),
      defaultBranch: pullRequest.base.repo.default_branch,
    },
  );
  if (strayAutoMerge(decision, pullRequest.auto_merge !== null)) {
    console.log(
      "Auto-merge is enabled, and the merge policy does not allow it here. Disabling it.",
    );
    api([
      "graphql",
      "-f",
      "query=mutation ($id: ID!) { disablePullRequestAutoMerge(input: { pullRequestId: $id }) { clientMutationId } }",
      "-f",
      `id=${pullRequest.node_id}`,
    ]);
    if (readPullRequest().auto_merge !== null) {
      throw new Error(
        "Auto-merge is still enabled on a pull request the merge policy does not allow",
      );
    }
  }
  const comments = (
    JSON.parse(
      api(["--paginate", "--slurp", `repos/${repo}/issues/${number}/comments`]),
    ) as { user: { login: string } | null; body: string | null }[][]
  )
    .flat()
    .map((comment): Comment => ({
      author: comment.user?.login ?? "",
      body: comment.body ?? "",
    }));
  const rounds = roundsOf(comments);

  const step = nextStep({
    action,
    draft: pullRequest.draft,
    labels: pullRequest.labels.map((label) => label.name),
    headSha: pullRequest.head.sha,
    rounds,
  });
  if (step.kind === "draft") {
    console.log("A draft is not reviewed. Mark it ready to start the review.");
    process.exit(1);
  }
  if (step.kind === "overridden") {
    console.log(
      "The owner overruled the review. Its findings stay on the pull request.",
    );
    process.exit(0);
  }
  if (step.kind === "repeat") {
    console.log(
      "This commit already failed its review, and a label does not change that.",
    );
    process.exit(1);
  }

  const version = claudeVersion();
  if (!atLeast(version, minimumVersion)) {
    throw new Error(
      `The reviewer needs Claude Code ${minimumVersion} or later, and this is ${version}`,
    );
  }

  const work = path.join(need("RUNNER_TEMP"), "review");
  const { sha, diffFile, treeFolder } = materialize(number, work);
  const files = changed.map((file) => `${file.status} ${file.filename}`);

  const result = parseReview(
    review(
      reviewRequest({
        number,
        title: pullRequest.title,
        body: pullRequest.body ?? "",
        files,
        diffFile,
        treeFolder,
      }),
      treeFolder,
      work,
    ),
  );
  const round: Round = { sha, verdict: result.verdict };
  const waitsForOwner = needsHuman(rounds, round);
  const comment = formatComment(result, round, waitsForOwner);
  if (holdsSecret(comment, [token, process.env.GH_TOKEN])) {
    throw new Error("The review holds a secret, so it is not posted");
  }

  api(
    [
      "--method",
      "POST",
      `repos/${repo}/issues/${number}/comments`,
      "--input",
      "-",
    ],
    JSON.stringify({ body: comment }),
  );
  if (waitsForOwner) {
    api(
      [
        "--method",
        "POST",
        `repos/${repo}/issues/${number}/labels`,
        "--input",
        "-",
      ],
      JSON.stringify({ labels: [humanLabel] }),
    );
  }
  console.log(
    `Review of ${sha.slice(0, 7)}: ${result.verdict} (${failedRounds(rounds, round)} failed so far)`,
  );
  process.exit(result.verdict === "pass" ? 0 : 1);
}
