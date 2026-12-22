// The two leak guards of docs/SPEC.md section 7, as functions. tracked.ts
// and staged.ts in this folder run them against the real repo.
//
// Nothing here ever returns or prints a value from the contact file in a
// message: a hook's output ends up in terminals, logs and agent transcripts.

import { spawnSync } from "node:child_process";
import { parse } from "yaml";

/** The one folder that holds Private Material. */
export const privateFolder = "private";

/** The contact file, as path parts below the repo root. */
export const contactFile = [privateFolder, "contact.yaml"];

/** A value shorter than this matches too much to be guarded. */
const shortestValue = 4;

/** A phone number is matched on this many of its last digits. */
const phoneDigits = 8;

export interface ContactValue {
  key: string;
  value: string;
}

/**
 * The paths under private/, out of paths as git prints them (always with
 * forward slashes). Case is ignored because macOS and Windows treat
 * Private/ and private/ as one folder.
 */
export function privatePaths(paths: string[]): string[] {
  return paths.filter(
    (file) => file.split("/")[0]?.toLowerCase() === privateFolder,
  );
}

/**
 * Every value of the contact file, which is a flat YAML map. Throws when
 * the file holds something the scan could not guard, so that a contact file
 * in the wrong shape stops a commit and never passes one quietly.
 */
export function contactValues(yaml: string): ContactValue[] {
  let data: unknown;
  try {
    // "error" keeps the parser from printing a warning, which could quote
    // the file. It still throws. "silent" would not throw at all.
    data = parse(yaml, { logLevel: "error" });
  } catch {
    // The parser's own message quotes the line it stopped on, which may
    // hold a value. So it is dropped, cause and all.
    throw new Error("The contact file is not valid YAML");
  }
  if (data === null || data === undefined) return [];
  if (typeof data !== "object" || Array.isArray(data)) {
    throw new Error("The contact file must be a flat map of keys to values");
  }
  const values: ContactValue[] = [];
  for (const [key, raw] of Object.entries(data)) {
    if (raw === null || raw === undefined) continue;
    if (typeof raw === "object") {
      throw new Error(
        `The contact file must be a flat map: "${key}" holds a list or a map`,
      );
    }
    const value = String(raw).trim();
    if (value === "") continue;
    if (value.length < shortestValue) {
      throw new Error(
        `The value of "${key}" in the contact file is shorter than ${shortestValue} characters, which is too short to guard`,
      );
    }
    values.push({ key, value });
  }
  return values;
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// A phone number is written many ways: with spaces, dots, dashes or
// brackets, and with or without its country code. So it is matched on its
// last digits with any of those between them, and not inside a longer run
// of digits. Any other value is matched as written, ignoring case and with
// any whitespace where it has whitespace.
function pattern(value: string): RegExp {
  const digits = value.replace(/\D/g, "");
  if (/^\+?[\d\s().-]+$/.test(value) && digits.length >= 7) {
    const tail = [...digits.slice(-phoneDigits)];
    return new RegExp(`${tail.join("[\\s().-]*")}(?!\\d)`);
  }
  return new RegExp(value.split(/\s+/).map(escape).join("\\s+"), "i");
}

/** The keys of the contact values that appear in the content. */
export function findLeaks(content: string, values: ContactValue[]): string[] {
  return values
    .filter(({ value }) => pattern(value).test(content))
    .map(({ key }) => key);
}

/**
 * Run git in the current directory and return what it printed. git is a
 * real program on every platform, so it starts without a shell. A hook
 * passes GIT_INDEX_FILE on, so this reads the index being committed.
 */
export function git(args: string[]): string {
  const result = spawnSync("git", args, {
    encoding: "utf8",
    maxBuffer: 1024 * 1024 * 1024,
  });
  if (result.status !== 0) {
    throw new Error(
      `git ${args.join(" ")} failed: ${result.stderr || String(result.error)}`,
    );
  }
  return result.stdout;
}

/** Split the output of a git command run with -z. */
export function lines(output: string): string[] {
  return output.split("\0").filter((line) => line !== "");
}
