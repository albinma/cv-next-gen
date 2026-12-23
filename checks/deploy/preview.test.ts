import { describe, expect, it } from "vitest";
import {
  commentBody,
  isCommit,
  marker,
  pickPullRequest,
  previewAddresses,
  previewName,
  stickyComment,
  type PullRequest,
} from "./preview.ts";

const repo = "owner/site";
const sha = "a".repeat(40);

function pull(change: {
  number?: number;
  state?: string;
  sha?: string;
  repo?: string | null;
}): PullRequest {
  const from = change.repo === undefined ? repo : change.repo;
  return {
    number: change.number ?? 7,
    state: change.state ?? "open",
    head: {
      sha: change.sha ?? sha,
      repo: from === null ? null : { full_name: from },
    },
  };
}

describe("isCommit", () => {
  it("accepts the full name of a SHA-256 commit, as this repository has", () => {
    expect(isCommit("5".repeat(64))).toBe(true);
  });

  it("accepts the full name of a SHA-1 commit", () => {
    expect(isCommit(sha)).toBe(true);
  });

  it.each([
    ["a short name", "a".repeat(7)],
    ["a length between the two", "a".repeat(50)],
    ["capitals", "A".repeat(40)],
    ["a path", `${"a".repeat(39)}/`],
    ["a name with a line after it", `${"a".repeat(40)}\nx`],
    ["nothing", ""],
  ])("refuses %s", (_name, value) => {
    expect(isCommit(value)).toBe(false);
  });
});

describe("previewName", () => {
  it("names a preview after its pull request", () => {
    expect(previewName(70)).toBe("pr-70");
  });
});

describe("pickPullRequest", () => {
  it("finds the open pull request whose head is the commit", () => {
    expect(pickPullRequest([pull({})], sha, repo)).toBe(7);
  });

  it("finds nothing for a closed pull request", () => {
    expect(pickPullRequest([pull({ state: "closed" })], sha, repo)).toBe(
      undefined,
    );
  });

  it("finds nothing once a newer push replaced the commit", () => {
    expect(pickPullRequest([pull({ sha: "b".repeat(40) })], sha, repo)).toBe(
      undefined,
    );
  });

  it("gives a pull request from a fork no preview", () => {
    expect(pickPullRequest([pull({ repo: "stranger/site" })], sha, repo)).toBe(
      undefined,
    );
    expect(pickPullRequest([pull({ repo: null })], sha, repo)).toBe(undefined);
  });

  it("takes the oldest when two pull requests share the commit", () => {
    expect(
      pickPullRequest([pull({ number: 9 }), pull({ number: 8 })], sha, repo),
    ).toBe(8);
  });
});

describe("previewAddresses", () => {
  const answer = (preview: unknown, deployment: unknown) =>
    JSON.stringify(
      {
        preview: { name: "pr-7", urls: preview },
        deployment: { urls: deployment },
      },
      null,
      2,
    );

  it("reads the address of the preview and of the deployment", () => {
    expect(
      previewAddresses(
        answer(
          ["https://pr-7-site.owner.workers.dev"],
          ["https://abc123-site.owner.workers.dev/"],
        ),
      ),
    ).toEqual({
      preview: "https://pr-7-site.owner.workers.dev",
      deployment: "https://abc123-site.owner.workers.dev",
    });
  });

  it("skips the lines Wrangler prints before the answer", () => {
    const output = `Uploading assets\n{ not the answer }\n${answer(["https://pr-7-site.owner.workers.dev"], [])}\n`;
    expect(previewAddresses(output).preview).toBe(
      "https://pr-7-site.owner.workers.dev",
    );
  });

  it("uses the one address there is for both", () => {
    expect(
      previewAddresses(
        answer(undefined, ["https://abc-site.owner.workers.dev"]),
      ),
    ).toEqual({
      preview: "https://abc-site.owner.workers.dev",
      deployment: "https://abc-site.owner.workers.dev",
    });
  });

  it("fails loudly when the preview has no address", () => {
    expect(() => previewAddresses(answer([], []))).toThrow("preview_urls");
    expect(() => previewAddresses(answer(undefined, undefined))).toThrow(
      "no address",
    );
  });

  it("takes nothing that is not an https address", () => {
    expect(() =>
      previewAddresses(
        answer(["http://plain.example", "not an address", 4], []),
      ),
    ).toThrow("no address");
  });

  it("keeps the origin and drops whatever follows it", () => {
    expect(
      previewAddresses(answer(["https://pr-7.example/path\nname=value"], []))
        .preview,
    ).toBe("https://pr-7.example");
  });

  it("fails when Wrangler printed no JSON", () => {
    expect(() => previewAddresses("Something went wrong\n")).toThrow(
      "did not print the preview as JSON",
    );
  });
});

describe("the comment", () => {
  it("starts with the marker and carries the address and the commit", () => {
    const body = commentBody("https://pr-7-site.owner.workers.dev", sha);
    expect(body.startsWith(marker)).toBe(true);
    expect(body).toContain("https://pr-7-site.owner.workers.dev");
    expect(body).toContain(sha);
  });

  it("is found again, so that a pull request has one", () => {
    const bot = { login: "github-actions[bot]" };
    expect(
      stickyComment([
        { id: 1, body: "A review", user: bot },
        { id: 2, body: commentBody("https://a.example", sha), user: bot },
      ]),
    ).toBe(2);
  });

  it("is never somebody else's comment that holds the marker", () => {
    expect(
      stickyComment([
        { id: 1, body: `${marker} mine`, user: { login: "someone" } },
        { id: 2, body: null, user: null },
      ]),
    ).toBe(undefined);
  });
});
