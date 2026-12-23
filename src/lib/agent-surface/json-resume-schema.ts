// The pinned JSON Resume schema, compiled (docs/SPEC.md section 4). The
// file beside this one is version 1.0.0 as its repo publishes it, byte for
// byte. To move to another version, replace the file and the address in
// json-resume.ts in one pull request.

import fs from "node:fs";
import path from "node:path";
import { Ajv } from "ajv";

const schemaFile = path.join(import.meta.dirname, "json-resume.schema.json");

// The schema is written in draft 04 and uses none of what later drafts
// changed, so it is compiled as it stands, without its "$schema" line: Ajv
// would look for the draft 04 meta-schema, which it does not ship.
const schema = JSON.parse(fs.readFileSync(schemaFile, "utf8")) as Record<
  string,
  unknown
>;
delete schema.$schema;

// Not strict: the schema is another project's file, and Ajv's strict mode
// refuses a few harmless things it writes, such as "additionalItems"
// beside a single "items" schema.
const ajv = new Ajv({ allErrors: true, strict: false });
// The formats the schema names. Ajv ships none.
ajv.addFormat("uri", (value) => URL.canParse(value));
ajv.addFormat("email", /^[^\s@]+@[^\s@]+\.[^\s@]+$/);
ajv.addFormat("date", /^\d{4}-\d{2}-\d{2}$/);
const validate = ajv.compile(schema);

/**
 * Everything the pinned schema rejects in a value, one sentence each.
 * Empty when the value is a valid JSON Resume.
 */
export function jsonResumeErrors(value: unknown): string[] {
  if (validate(value)) return [];
  return (validate.errors ?? []).map(
    (error) =>
      `${error.instancePath === "" ? "the file" : error.instancePath} ${error.message ?? "is not valid"}`,
  );
}
