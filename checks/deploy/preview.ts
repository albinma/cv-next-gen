// The preview of a pull request (docs/SPEC.md section 13): which pull
// request a finished CI run belongs to, and the one comment that carries
// the address.
//
//   node checks/deploy/preview.ts find
//   node checks/deploy/preview.ts comment <output of wrangler preview --json>
//
// Both run from `main`, in a job that holds the deploy token, so this file
// imports nothing but Node's own modules. The pull request number comes
// from the head commit through the API, never from the built site: the
// built site is a pull request's data.
//
// It needs, in the environment:
//
//   GH_TOKEN             the workflow token
//   GITHUB_REPOSITORY    owner/name
//   HEAD_SHA             the commit CI ran on, from the workflow_run event
//   PR_NUMBER            for `comment`: what `find` found

import fs from "node:fs";
import process from "node:process";

/** A Worker Preview is named after its pull request. */
export function previewName(number: number): string {
  return `pr-${number}`;
}

export interface PullRequest {
  number: number;
  state: string;
  head: { sha: string; repo: { full_name: string } | null };
}

/**
 * The open pull request of this repo whose head is the commit, or nothing.
 * A pull request from a fork gets no preview, and neither does a commit
 * that a newer push has already replaced.
 */
export function pickPullRequest(
  pulls: PullRequest[],
  sha: string,
  repo: string,
): number | undefined {
  return pulls
    .filter(
      (pull) =>
        pull.state === "open" &&
        pull.head.sha === sha &&
        pull.head.repo?.full_name === repo,
    )
    .map((pull) => pull.number)
    .sort((a, b) => a - b)[0];
}

export interface Addresses {
  /** The address that follows the pull request from push to push. */
  preview: string;
  /** The address of this one deployment, to check what was just uploaded. */
  deployment: string;
}

function firstAddress(urls: unknown): string | undefined {
  if (!Array.isArray(urls)) return undefined;
  for (const url of urls) {
    if (typeof url !== "string") continue;
    const address = URL.parse(url);
    if (address?.protocol === "https:") return address.origin;
  }
  return undefined;
}

/**
 * The addresses in what `wrangler preview --json` printed. Wrangler may
 * print other lines first, so the answer is the last JSON object.
 */
export function previewAddresses(output: string): Addresses {
  const lines = output.split("\n");
  const start = lines.lastIndexOf("{");
  let answer: { preview?: { urls?: unknown }; deployment?: { urls?: unknown } };
  try {
    if (start === -1) throw new Error("no JSON object");
    answer = JSON.parse(lines.slice(start).join("\n"));
  } catch {
    throw new Error("Wrangler did not print the preview as JSON");
  }
  const preview = firstAddress(answer.preview?.urls);
  const deployment = firstAddress(answer.deployment?.urls);
  if (preview === undefined && deployment === undefined) {
    throw new Error(
      "The preview has no address. Preview URLs are off on the Worker: " +
        "`preview_urls` in wrangler.jsonc on main must be true, and main " +
        "must have been deployed once since (docs/agents/deploy.md)",
    );
  }
  return {
    preview: preview ?? deployment ?? "",
    deployment: deployment ?? preview ?? "",
  };
}

/** What marks the one comment this workflow keeps on a pull request. */
export const marker = "<!-- preview -->";

export function commentBody(address: string, sha: string): string {
  return [
    marker,
    `**Preview**: ${address}`,
    "",
    `Built from ${sha}. Public and unindexed, and removed when this pull request closes.`,
    "",
  ].join("\n");
}

export interface Comment {
  id: number;
  body?: string | null;
  user: { login: string } | null;
}

/** The comment to update, so that a pull request only ever has one. */
export function stickyComment(comments: Comment[]): number | undefined {
  return comments.find(
    (comment) =>
      comment.user?.login === "github-actions[bot]" &&
      (comment.body ?? "").startsWith(marker),
  )?.id;
}

const apiUrl = process.env.GITHUB_API_URL ?? "https://api.github.com";

function need(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === "") {
    throw new Error(`The preview needs ${name} in its environment`);
  }
  return value;
}

/** One call to the GitHub API. Anything but a success is an error. */
async function github(
  method: string,
  url: string,
  body?: unknown,
): Promise<unknown> {
  const response = await fetch(`${apiUrl}${url}`, {
    method,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${need("GH_TOKEN")}`,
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

/** Every page of a list. */
async function list<T>(url: string): Promise<T[]> {
  const all: T[] = [];
  const perPage = 100;
  for (let page = 1; ; page += 1) {
    const batch = (await github(
      "GET",
      `${url}?per_page=${perPage}&page=${page}`,
    )) as T[];
    all.push(...batch);
    if (batch.length < perPage) return all;
  }
}

/**
 * Whether a value is the full name of a commit: 40 hex digits in a SHA-1
 * repository, 64 in a SHA-256 one. This repository is SHA-256.
 */
export function isCommit(value: string): boolean {
  return /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(value);
}

/** Hand a value to the steps that follow. */
function output(name: string, value: string): void {
  const file = process.env.GITHUB_OUTPUT;
  if (file !== undefined && file !== "") {
    fs.appendFileSync(file, `${name}=${value}\n`);
  }
}

if (import.meta.main) {
  const [command, file] = process.argv.slice(2);
  const repo = need("GITHUB_REPOSITORY");
  const sha = need("HEAD_SHA");
  if (!isCommit(sha)) throw new Error("HEAD_SHA is not a commit");

  if (command === "find") {
    const number = pickPullRequest(
      await list<PullRequest>(`/repos/${repo}/commits/${sha}/pulls`),
      sha,
      repo,
    );
    if (number === undefined) {
      console.log(`No open pull request of ${repo} has the head ${sha}.`);
    } else {
      console.log(`Pull request ${number}: the preview ${previewName(number)}`);
      output("number", String(number));
    }
  } else if (command === "comment" && file !== undefined) {
    const number = Number(need("PR_NUMBER"));
    if (!Number.isInteger(number) || number <= 0) {
      throw new Error("PR_NUMBER is not a pull request number");
    }
    const addresses = previewAddresses(fs.readFileSync(file, "utf8"));
    const body = commentBody(addresses.preview, sha);
    const existing = stickyComment(
      await list<Comment>(`/repos/${repo}/issues/${number}/comments`),
    );
    if (existing === undefined) {
      await github("POST", `/repos/${repo}/issues/${number}/comments`, {
        body,
      });
    } else {
      await github("PATCH", `/repos/${repo}/issues/comments/${existing}`, {
        body,
      });
    }
    console.log(`The preview of pull request ${number}: ${addresses.preview}`);
    output("address", addresses.deployment);
  } else {
    throw new Error(
      "Usage: node checks/deploy/preview.ts find | comment <file>",
    );
  }
}
