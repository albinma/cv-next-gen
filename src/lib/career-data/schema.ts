// The JSON Schemas of data/schemas/, compiled. They are the only validator
// of Career Data, and of the files beside it: docs/SPEC.md section 2.

import fs from "node:fs";
import path from "node:path";
import { Ajv2020, type ErrorObject } from "ajv/dist/2020.js";

const schemaFolder = path.join(
  import.meta.dirname,
  "..",
  "..",
  "..",
  "data",
  "schemas",
);

/** What a value can be validated as: a schema, or one definition of it. */
const targets = {
  profile: "career-data#/$defs/profile",
  employer: "career-data#/$defs/employer",
  project: "career-data#/$defs/project",
  projectOrder: "career-data#/$defs/projectOrder",
  skills: "career-data#/$defs/skills",
  educationList: "career-data#/$defs/educationList",
  genericResume: "generic-resume",
  identifiers: "identifiers",
  resolvedResume: "resolved-resume",
  resolvedCoverLetter: "resolved-cover-letter",
  tailoring: "tailoring",
  application: "application",
  sentManifest: "sent-manifest",
} as const;

export type SchemaTarget = keyof typeof targets;

// allErrors: one run reports everything that is wrong with a file.
const ajv = new Ajv2020({ allErrors: true });
for (const name of [
  "career-data",
  "generic-resume",
  "identifiers",
  "resolved-resume",
  "resolved-cover-letter",
  "tailoring",
  "application",
  "sent-manifest",
]) {
  const file = path.join(schemaFolder, `${name}.schema.json`);
  ajv.addSchema(JSON.parse(fs.readFileSync(file, "utf8")), name);
}

/** Where in the file an error is, as a reader would write it. */
function where(error: ErrorObject): string {
  const at = error.instancePath
    .split("/")
    .slice(1)
    .map((part) => (/^\d+$/.test(part) ? `[${part}]` : `.${part}`))
    .join("")
    .replace(/^\./, "");
  return at === "" ? "the file" : at;
}

function describe(error: ErrorObject): string {
  const params = error.params as Record<string, unknown>;
  switch (error.keyword) {
    case "additionalProperties":
      return `${where(error)} has an unknown field "${String(params.additionalProperty)}"`;
    case "required":
      return `${where(error)} is missing the field "${String(params.missingProperty)}"`;
    case "dependentRequired":
      return `${where(error)} has "${String(params.property)}" but no "${String(params.missingProperty)}"`;
    case "enum":
      return `${where(error)} must be one of: ${(params.allowedValues as unknown[]).join(", ")}`;
    case "pattern":
      return `${where(error)} does not match ${String(params.pattern)}`;
    case "false schema":
      return `${where(error)} is not allowed here`;
    default:
      return `${where(error)} ${error.message ?? "is not valid"}`;
  }
}

/**
 * Everything the schema rejects in a value, one sentence each. Empty when
 * the value is valid.
 */
export function schemaErrors(target: SchemaTarget, value: unknown): string[] {
  const validate = ajv.getSchema(targets[target]);
  if (validate === undefined) {
    throw new Error(`No schema for ${target}`);
  }
  if (validate(value)) return [];
  // An "if" error only says that a branch failed. The branch's own errors
  // say what is wrong.
  const errors = (validate.errors ?? []).filter(
    (error) => error.keyword !== "if",
  );
  return [...new Set(errors.map(describe))];
}
