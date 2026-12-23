// The smoke check (docs/SPEC.md sections 11 and 13): after a deploy, the
// edge serves the bytes that were built.
//
//   node checks/deploy/smoke.ts <address> <built directory>
//
// It fetches the main page and the Generic Resume from the address and
// fails when the main page does not answer 200, when a header the built
// `_headers` file gives that address is missing or different, or when
// either body differs from the built file by one byte.
//
// The jobs that run it hold a secret and install nothing of the project, so
// this file imports nothing but Node's own modules. The built directory is
// data: it is read, never run.

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

/** The rules of a `_headers` file: each address pattern with its headers. */
export function parseHeaders(text: string): Map<string, Map<string, string>> {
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

/**
 * Whether a `_headers` pattern covers an address. A pattern is a path, or a
 * whole address when it names a host. `*` stands for anything, and a
 * placeholder such as `:preview` for one part of a host or a path.
 */
export function patternCovers(pattern: string, address: URL): boolean {
  const target = pattern.startsWith("/")
    ? address.pathname
    : `${address.origin}${address.pathname}`;
  const source = pattern
    .split(/(\*|:[A-Za-z]\w*)/)
    .map((part) => {
      if (part === "*") return ".*";
      if (/^:[A-Za-z]\w*$/.test(part)) return "[^./]+";
      return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("");
  return new RegExp(`^${source}$`).test(target);
}

/** Every header the built `_headers` file gives an address. */
export function expectedHeaders(
  rules: Map<string, Map<string, string>>,
  address: URL,
): Map<string, string> {
  const expected = new Map<string, string>();
  for (const [pattern, headers] of rules) {
    if (!patternCovers(pattern, address)) continue;
    for (const [name, value] of headers) expected.set(name, value);
  }
  return expected;
}

/** One answer from the edge. */
export interface Served {
  status: number;
  /** The value of a header, or null when it was not sent. */
  header: (name: string) => string | null;
  body: Uint8Array;
}

export interface Built {
  page: Uint8Array;
  resume: Uint8Array;
  /** The headers the main page must be served with. */
  headers: Map<string, string>;
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, index) => byte === b[index]);
}

// Cloudflare marks a workers.dev address `noindex` itself, and `_headers`
// says it again, so a value may arrive twice.
function sameHeader(served: string, expected: string): boolean {
  return (
    served === expected ||
    served.split(",").every((part) => part.trim() === expected)
  );
}

function bodyProblem(
  name: string,
  served: Uint8Array,
  built: Uint8Array,
): string[] {
  if (sameBytes(served, built)) return [];
  return [
    `${name} is not the built file: ${served.length} bytes served, ${built.length} bytes built`,
  ];
}

/** Everything wrong with what the edge served. Empty when nothing is. */
export function compare(
  built: Built,
  served: { page: Served; resume: Served },
): string[] {
  const problems: string[] = [];
  if (served.page.status !== 200) {
    problems.push(`The main page answered ${served.page.status}, not 200`);
  }
  if (built.headers.size === 0) {
    problems.push("The built _headers file gives the main page no header");
  }
  for (const [name, expected] of built.headers) {
    const value = served.page.header(name);
    if (value === null) {
      problems.push(`The header ${name} is missing`);
    } else if (!sameHeader(value, expected)) {
      problems.push(`The header ${name} is not the one in _headers`);
    }
  }
  problems.push(...bodyProblem("The main page", served.page.body, built.page));
  if (served.resume.status !== 200) {
    problems.push(`/resume.pdf answered ${served.resume.status}, not 200`);
  }
  problems.push(
    ...bodyProblem("/resume.pdf", served.resume.body, built.resume),
  );
  return problems;
}

/** What the built directory says the address must serve. */
export function readBuilt(directory: string, address: URL): Built {
  const rules = parseHeaders(
    fs.readFileSync(path.join(directory, "_headers"), "utf8"),
  );
  return {
    page: fs.readFileSync(path.join(directory, "index.html")),
    resume: fs.readFileSync(path.join(directory, "resume.pdf")),
    headers: expectedHeaders(rules, new URL("/", address)),
  };
}

export type Get = (address: URL) => Promise<Served>;

const get: Get = async (address) => {
  // A redirect is an answer that is not 200, never something to follow.
  const response = await fetch(address, {
    redirect: "manual",
    cache: "no-store",
  });
  return {
    status: response.status,
    header: (name) => response.headers.get(name),
    body: new Uint8Array(await response.arrayBuffer()),
  };
};

export interface Options {
  get?: Get;
  /** A new deployment takes a moment to reach the edge, so it is asked again. */
  attempts?: number;
  wait?: () => Promise<void>;
}

/** Ask the edge until it serves the build, and return what is still wrong. */
export async function smoke(
  address: URL,
  built: Built,
  options: Options = {},
): Promise<string[]> {
  const ask = options.get ?? get;
  const attempts = options.attempts ?? 6;
  const wait =
    options.wait ?? (() => new Promise((done) => setTimeout(done, 10_000)));
  let problems: string[] = [];
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      problems = compare(built, {
        page: await ask(new URL("/", address)),
        resume: await ask(new URL("/resume.pdf", address)),
      });
    } catch (error) {
      problems = [
        `The address did not answer: ${error instanceof Error ? error.message : String(error)}`,
      ];
    }
    if (problems.length === 0) return [];
    if (attempt < attempts) await wait();
  }
  return problems;
}

if (import.meta.main) {
  const [given, directory] = process.argv.slice(2);
  if (given === undefined || directory === undefined) {
    throw new Error(
      "Usage: node checks/deploy/smoke.ts <address> <built directory>",
    );
  }
  const address = new URL(given);
  const problems = await smoke(address, readBuilt(directory, address));
  if (problems.length > 0) {
    console.error(`The smoke check failed for ${address.origin}:`);
    for (const problem of problems) console.error(`- ${problem}`);
    process.exit(1);
  }
  console.log(
    `The smoke check passed: ${address.origin} serves the bytes that were built`,
  );
}
