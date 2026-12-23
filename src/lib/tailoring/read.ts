// Reads a Tailoring: the file tailoring.md of one Application
// (docs/SPEC.md section 8). The front matter is YAML, validated against
// data/schemas/tailoring.schema.json. The body is the Cover Letter text.
//
// Nothing here reads private/ by itself: the caller gives the file.

import fs from "node:fs";
import { parse } from "yaml";
import type { Problem, Tailoring } from "../career-data/load.ts";
import { schemaErrors } from "../career-data/schema.ts";

/** A Tailoring as its file holds it. */
export interface TailoringFile {
  /** The front matter. */
  tailoring: Tailoring;
  /** The Cover Letter text. Empty means no letter. */
  letter: string;
}

const fence = "---";

/**
 * A Tailoring read from a file, or everything that is wrong with the file.
 * The Tailoring is absent when there is any problem.
 */
export function readTailoring(file: string): {
  tailoring?: TailoringFile;
  problems: Problem[];
} {
  const problems: Problem[] = [];
  const fail = (rule: string, message: string) => {
    problems.push({ rule, file, message });
    return { problems };
  };

  let text: string;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    return fail("file", "the file is missing");
  }
  // The same lines on every platform, with or without a byte order mark.
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  if (lines[0]?.trimEnd() !== fence) {
    return fail(
      "file",
      "the file must start with front matter: a line of ---, the YAML, and a line of ---",
    );
  }
  const end = lines.findIndex(
    (line, index) => index > 0 && line.trimEnd() === fence,
  );
  if (end === -1) {
    return fail(
      "file",
      "the front matter never ends: there is no closing line of ---",
    );
  }

  let value: unknown;
  try {
    // The opening line stays, as an empty one, so that an error names the
    // line of the file.
    value = parse(["", ...lines.slice(1, end)].join("\n"), {
      logLevel: "error",
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message.split("\n")[0] : "";
    return fail("yaml", `not valid YAML: ${reason}`);
  }
  const errors = schemaErrors("tailoring", value);
  if (errors.length > 0) {
    for (const message of errors)
      problems.push({ rule: "schema", file, message });
    return { problems };
  }
  return {
    tailoring: {
      tailoring: value as Tailoring,
      letter: lines
        .slice(end + 1)
        .join("\n")
        .trim(),
    },
    problems,
  };
}
