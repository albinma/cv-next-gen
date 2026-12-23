import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  compare,
  expectedHeaders,
  parseHeaders,
  patternCovers,
  smoke,
  type Built,
  type Served,
} from "./smoke.ts";

const root = path.join(import.meta.dirname, "..", "..");
const bytes = (text: string) => new TextEncoder().encode(text);

const built: Built = {
  page: bytes("<!doctype html><title>Built</title>"),
  resume: bytes("%PDF-built"),
  headers: new Map([
    ["Content-Security-Policy", "default-src 'self'"],
    ["X-Content-Type-Options", "nosniff"],
  ]),
};

function served(
  body: Uint8Array,
  headers: Record<string, string> = {},
  status = 200,
): Served {
  const lower = new Map(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]),
  );
  return {
    status,
    header: (name) => lower.get(name.toLowerCase()) ?? null,
    body,
  };
}

const good = {
  "content-security-policy": "default-src 'self'",
  "x-content-type-options": "nosniff",
};
const page = () => served(built.page, good);
const resume = () => served(built.resume);

describe("compare", () => {
  it("finds nothing wrong when the edge serves the build", () => {
    expect(compare(built, { page: page(), resume: resume() })).toEqual([]);
  });

  it("fails when the main page does not answer 200", () => {
    const problems = compare(built, {
      page: served(built.page, good, 503),
      resume: resume(),
    });
    expect(problems).toEqual(["The main page answered 503, not 200"]);
  });

  it("fails when a header of _headers is missing", () => {
    const problems = compare(built, {
      page: served(built.page, { "x-content-type-options": "nosniff" }),
      resume: resume(),
    });
    expect(problems).toEqual(["The header Content-Security-Policy is missing"]);
  });

  it("fails when a header is not the one in _headers", () => {
    const problems = compare(built, {
      page: served(built.page, {
        ...good,
        "content-security-policy": "default-src *",
      }),
      resume: resume(),
    });
    expect(problems).toEqual([
      "The header Content-Security-Policy is not the one in _headers",
    ]);
  });

  it("accepts a header that arrives twice with the same value", () => {
    const twice: Built = {
      ...built,
      headers: new Map([["X-Robots-Tag", "noindex"]]),
    };
    const problems = compare(twice, {
      page: served(built.page, { "x-robots-tag": "noindex, noindex" }),
      resume: resume(),
    });
    expect(problems).toEqual([]);
  });

  it("fails when the built _headers gives the main page nothing", () => {
    const problems = compare(
      { ...built, headers: new Map() },
      { page: page(), resume: resume() },
    );
    expect(problems).toEqual([
      "The built _headers file gives the main page no header",
    ]);
  });

  it("fails when the main page differs by one byte", () => {
    const changed = built.page.slice();
    changed[3] = 0x21;
    const problems = compare(built, {
      page: served(changed, good),
      resume: resume(),
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^The main page is not the built file/);
  });

  it("fails when the main page was added to on its way out", () => {
    const problems = compare(built, {
      page: served(
        bytes(`${new TextDecoder().decode(built.page)}<script>`),
        good,
      ),
      resume: resume(),
    });
    expect(problems[0]).toMatch(/^The main page is not the built file/);
  });

  it("fails when the resume is missing or is not the built file", () => {
    expect(
      compare(built, { page: page(), resume: served(bytes(""), {}, 404) }),
    ).toEqual([
      "/resume.pdf answered 404, not 200",
      "/resume.pdf is not the built file: 0 bytes served, 10 bytes built",
    ]);
  });
});

describe("patternCovers", () => {
  const preview = new URL("https://pr-70-albinma-com.owner.workers.dev/");

  it("matches a path pattern against the path", () => {
    expect(patternCovers("/*", preview)).toBe(true);
    expect(patternCovers("/resume.pdf", preview)).toBe(false);
  });

  it("matches a host pattern with placeholders", () => {
    const pattern = "https://:preview.:account.workers.dev/*";
    expect(patternCovers(pattern, preview)).toBe(true);
    expect(patternCovers(pattern, new URL("https://next.albinma.com/"))).toBe(
      false,
    );
  });

  it("does not let a placeholder span two parts of a host", () => {
    expect(
      patternCovers(
        "https://:preview.workers.dev/*",
        new URL("https://a.b.workers.dev/"),
      ),
    ).toBe(false);
  });

  it("reads a dot as a dot", () => {
    expect(
      patternCovers(
        "https://next.albinma.com/*",
        new URL("https://nextxalbinma.com/"),
      ),
    ).toBe(false);
  });
});

describe("expectedHeaders", () => {
  // The real file: what the smoke check holds each address to.
  const rules = parseHeaders(
    fs.readFileSync(
      path.join(root, "src", "site", "public", "_headers"),
      "utf8",
    ),
  );

  it("holds the temporary hostname to the header set and noindex", () => {
    const headers = expectedHeaders(
      rules,
      new URL("https://next.albinma.com/"),
    );
    expect(headers.get("X-Robots-Tag")).toBe("noindex");
    expect([...headers.keys()]).toContain("Content-Security-Policy");
    expect([...headers.keys()]).toContain("Strict-Transport-Security");
  });

  it("holds a preview address to the header set and noindex", () => {
    const headers = expectedHeaders(
      rules,
      new URL("https://pr-70-albinma-com.owner.workers.dev/"),
    );
    expect(headers.get("X-Robots-Tag")).toBe("noindex");
    expect(headers.size).toBe(7);
  });

  it("does not ask the final address for noindex", () => {
    const headers = expectedHeaders(rules, new URL("https://albinma.com/"));
    expect(headers.has("X-Robots-Tag")).toBe(false);
    expect(headers.size).toBe(6);
  });
});

describe("smoke", () => {
  const address = new URL("https://next.albinma.com");
  const answer = (target: URL) =>
    Promise.resolve(target.pathname === "/" ? page() : resume());

  it("asks for the main page and the resume", async () => {
    const asked: string[] = [];
    const problems = await smoke(address, built, {
      get: (target) => {
        asked.push(target.href);
        return answer(target);
      },
    });
    expect(problems).toEqual([]);
    expect(asked).toEqual([
      "https://next.albinma.com/",
      "https://next.albinma.com/resume.pdf",
    ]);
  });

  it("asks again while the edge still serves something else", async () => {
    let calls = 0;
    let waits = 0;
    const problems = await smoke(address, built, {
      get: (target) => {
        calls += 1;
        return calls <= 2
          ? Promise.resolve(served(bytes("old"), good))
          : answer(target);
      },
      wait: () => {
        waits += 1;
        return Promise.resolve();
      },
    });
    expect(problems).toEqual([]);
    expect(waits).toBe(1);
  });

  it("gives up after its attempts and says what is wrong", async () => {
    let waits = 0;
    const problems = await smoke(address, built, {
      get: () => Promise.reject(new Error("no such host")),
      attempts: 3,
      wait: () => {
        waits += 1;
        return Promise.resolve();
      },
    });
    expect(problems).toEqual(["The address did not answer: no such host"]);
    expect(waits).toBe(2);
  });
});
