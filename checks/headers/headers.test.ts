// The `_headers` test (docs/SPEC.md sections 11 and 14): the hand-kept file
// carries exactly the content security policy of the spec, the rest of the
// header set, and the rules that keep the unfinished addresses unindexed.

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const file = path.join(
  import.meta.dirname,
  "..",
  "..",
  "src",
  "site",
  "public",
  "_headers",
);

/** The rules of a `_headers` file: each address pattern with its headers. */
function parse(text: string): Map<string, Map<string, string>> {
  const rules = new Map<string, Map<string, string>>();
  let headers: Map<string, string> | undefined;
  for (const line of text.split("\n")) {
    if (line.trim() === "" || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      headers = new Map();
      rules.set(line.trim(), headers);
      continue;
    }
    const colon = line.indexOf(":");
    if (headers === undefined || colon === -1) {
      throw new Error(`Not a header: ${line}`);
    }
    headers.set(line.slice(0, colon).trim(), line.slice(colon + 1).trim());
  }
  return rules;
}

const rules = parse(fs.readFileSync(file, "utf8"));
const everywhere = rules.get("/*") ?? new Map<string, string>();

describe("_headers", () => {
  it("carries exactly the content security policy of the spec", () => {
    expect(everywhere.get("Content-Security-Policy")).toBe(
      "default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'; upgrade-insecure-requests",
    );
  });

  it("sends the rest of the header set on every address", () => {
    expect([...everywhere.keys()].sort()).toEqual([
      "Content-Security-Policy",
      "Cross-Origin-Opener-Policy",
      "Permissions-Policy",
      "Referrer-Policy",
      "Strict-Transport-Security",
      "X-Content-Type-Options",
    ]);
    expect(everywhere.get("X-Content-Type-Options")).toBe("nosniff");
    expect(everywhere.get("Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(everywhere.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
    expect(everywhere.get("Strict-Transport-Security")).toMatch(
      /^max-age=\d{8,}/,
    );
  });

  it("denies every feature in the permissions policy", () => {
    const features = (everywhere.get("Permissions-Policy") ?? "").split(", ");
    expect(features.length).toBeGreaterThan(10);
    for (const feature of features) expect(feature).toMatch(/^[a-z-]+=\(\)$/);
  });

  it("never reports anywhere and never allows anything inline", () => {
    const policy = everywhere.get("Content-Security-Policy") ?? "";
    expect(policy).not.toMatch(/report-|unsafe-|data:|nonce-|sha\d+-/);
  });

  it("keeps preview addresses and the temporary hostname unindexed", () => {
    for (const address of [
      "https://:preview.:account.workers.dev/*",
      "https://next.albinma.com/*",
    ]) {
      expect(rules.get(address)?.get("X-Robots-Tag")).toBe("noindex");
    }
  });

  it("has no other rule", () => {
    expect(rules.size).toBe(3);
  });
});
