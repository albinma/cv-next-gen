// The auto-merge workflow: one run of .github/workflows/auto-merge.yml
// (docs/SPEC.md section 15). It runs from `main`, on `pull_request_target`,
// so this file and the policy file are always the ones on `main`, never the
// pull request's.
//
// It checks out nothing from the pull request and installs nothing: the
// pull request reaches it only as answers from the API (docs/SPEC.md
// section 13).
//
// It needs, in the environment:
//
//   GH_TOKEN                   the workflow token, to read the pull request
//   GITHUB_REPOSITORY          owner/name
//   GITHUB_REPOSITORY_OWNER    the owner
//   PR_NUMBER                  from the pull request event
//   AUTO_MERGE                 the switch: "on" or "off"
//
// and, to change anything, the GitHub App that enables auto-merge:
//
//   MERGE_APP_CLIENT_ID        its client ID
//   MERGE_APP_PRIVATE_KEY      its private key, in PEM

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import {
  decide,
  nextAction,
  parsePolicy,
  policyFile,
  readSwitch,
  report,
  type ChangedFile,
} from "./policy.ts";

const root = path.join(import.meta.dirname, "..", "..");
const apiUrl = process.env.GITHUB_API_URL ?? "https://api.github.com";

function need(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === "") {
    throw new Error(`The auto-merge workflow needs ${name} in its environment`);
  }
  return value;
}

/** One call to the GitHub API. Anything but a success is an error. */
async function github(
  token: string,
  method: string,
  url: string,
  body?: unknown,
): Promise<unknown> {
  const response = await fetch(`${apiUrl}${url}`, {
    method,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${token}`,
      "x-github-api-version": "2022-11-28",
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${method} ${url} answered ${response.status}: ${text}`);
  }
  return text === "" ? null : JSON.parse(text);
}

async function graphql(
  token: string,
  query: string,
  variables: Record<string, string>,
): Promise<void> {
  const answer = (await github(token, "POST", "/graphql", {
    query,
    variables,
  })) as { errors?: { message: string }[] };
  if (answer.errors !== undefined && answer.errors.length > 0) {
    throw new Error(answer.errors.map((error) => error.message).join("\n"));
  }
}

/** Every changed file of a pull request, page by page. */
async function changedFiles(
  token: string,
  repo: string,
  number: number,
): Promise<ChangedFile[]> {
  const files: ChangedFile[] = [];
  const perPage = 100;
  for (let page = 1; ; page += 1) {
    const batch = (await github(
      token,
      "GET",
      `/repos/${repo}/pulls/${number}/files?per_page=${perPage}&page=${page}`,
    )) as ChangedFile[];
    files.push(...batch);
    if (batch.length < perPage) return files;
  }
}

const base64url = (value: string | Buffer) =>
  Buffer.from(value).toString("base64url");

/**
 * The signed statement a GitHub App proves itself with. It is good for a
 * few minutes and only buys a short-lived token.
 */
export function appJwt(
  clientId: string,
  privateKey: string,
  now: Date,
): string {
  const seconds = Math.floor(now.getTime() / 1000);
  const unsigned = [
    base64url(JSON.stringify({ alg: "RS256", typ: "JWT" })),
    // Issued a minute ago, in case the two clocks disagree.
    base64url(
      JSON.stringify({ iat: seconds - 60, exp: seconds + 300, iss: clientId }),
    ),
  ].join(".");
  const signature = crypto
    .createSign("RSA-SHA256")
    .update(unsigned)
    .sign(privateKey);
  return `${unsigned}.${base64url(signature)}`;
}

/** A token of the App for this one repository, good for an hour at most. */
async function appToken(
  repo: string,
  clientId: string,
  privateKey: string,
): Promise<string> {
  const jwt = appJwt(clientId, privateKey, new Date());
  const installation = (await github(
    jwt,
    "GET",
    `/repos/${repo}/installation`,
  )) as { id: number };
  const granted = (await github(
    jwt,
    "POST",
    `/app/installations/${installation.id}/access_tokens`,
    {
      repositories: [repo.split("/")[1]],
      // Verify-first item 16: these two are all that enabling auto-merge
      // takes.
      permissions: { pull_requests: "write", contents: "write" },
    },
  )) as { token: string };
  return granted.token;
}

const enable = `mutation ($id: ID!, $sha: GitObjectID!) {
  enablePullRequestAutoMerge(
    input: { pullRequestId: $id, mergeMethod: SQUASH, expectedHeadOid: $sha }
  ) { clientMutationId }
}`;

const disable = `mutation ($id: ID!) {
  disablePullRequestAutoMerge(input: { pullRequestId: $id }) {
    clientMutationId
  }
}`;

if (import.meta.main) {
  const repo = need("GITHUB_REPOSITORY");
  const owner = need("GITHUB_REPOSITORY_OWNER");
  const token = need("GH_TOKEN");
  const number = Number(need("PR_NUMBER"));
  const mode = readSwitch(process.env.AUTO_MERGE);
  if (!Number.isInteger(number) || number <= 0) {
    throw new Error("PR_NUMBER is not a pull request number");
  }

  // The pull request as it is now, not as the event described it.
  const pullRequest = (await github(
    token,
    "GET",
    `/repos/${repo}/pulls/${number}`,
  )) as {
    node_id: string;
    state: string;
    draft: boolean;
    changed_files: number;
    user: { login: string } | null;
    labels: { name: string }[];
    head: { sha: string };
    base: { ref: string; repo: { default_branch: string } };
    auto_merge: object | null;
  };
  if (pullRequest.state !== "open") {
    console.log("The pull request is not open. Nothing to decide.");
    process.exit(0);
  }

  // The working directory is a checkout of main, and of nothing else.
  const patterns = parsePolicy(
    fs.readFileSync(path.join(root, ...policyFile.split("/")), "utf8"),
  );
  const decision = decide(
    {
      author: pullRequest.user?.login ?? "",
      draft: pullRequest.draft,
      labels: pullRequest.labels.map((label) => label.name),
      base: pullRequest.base.ref,
      changedFiles: pullRequest.changed_files,
      files: await changedFiles(token, repo, number),
    },
    patterns,
    { owner, defaultBranch: pullRequest.base.repo.default_branch },
  );
  const action = nextAction(mode, decision, pullRequest.auto_merge !== null);

  const clientId = process.env.MERGE_APP_CLIENT_ID ?? "";
  const privateKey = process.env.MERGE_APP_PRIVATE_KEY ?? "";
  if (action !== "none") {
    const app = await appToken(
      repo,
      need("MERGE_APP_CLIENT_ID"),
      need("MERGE_APP_PRIVATE_KEY"),
    );
    if (action === "enable") {
      // The commit that was judged is named, so a push that lands in
      // between is refused and judged by its own run.
      await graphql(app, enable, {
        id: pullRequest.node_id,
        sha: pullRequest.head.sha,
      });
    } else {
      await graphql(app, disable, { id: pullRequest.node_id });
    }
  } else if (mode === "off" && clientId !== "" && privateKey !== "") {
    // Switched off, the App is still asked for a token and the token is
    // thrown away: the owner sees that the App works before it matters.
    await appToken(repo, clientId, privateKey);
    console.log("The GitHub App answered with a token. It was not used.");
  }

  const summary = report(number, pullRequest.head.sha, mode, decision, action);
  console.log(summary);
  const summaryFile = process.env.GITHUB_STEP_SUMMARY;
  if (summaryFile !== undefined && summaryFile !== "") {
    fs.appendFileSync(summaryFile, summary);
  }
}
