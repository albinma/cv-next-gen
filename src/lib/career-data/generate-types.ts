// Generates the Career Data types from the JSON Schemas: `pnpm career:types`.
//
// The JSON Schema is the only validator (docs/SPEC.md section 2), so the
// types are never written by hand. types.gen.ts is committed, and a unit
// test fails when it no longer matches the schemas.

import fs from "node:fs";
import path from "node:path";
import { compile, type JSONSchema } from "json-schema-to-typescript";
import prettier from "prettier";

const root = path.join(import.meta.dirname, "..", "..", "..");

/** The schema files, in the order their types are written. */
const schemaFiles = [
  "career-data.schema.json",
  "generic-resume.schema.json",
  "identifiers.schema.json",
  "resolved-resume.schema.json",
  "resolved-cover-letter.schema.json",
  "tailoring.schema.json",
  "application.schema.json",
  "sent-manifest.schema.json",
];

/** The generated file. */
export const typesFile = path.join(import.meta.dirname, "types.gen.ts");

const banner = `// Generated from data/schemas/ by \`pnpm career:types\`. Never edit it by hand.
`;

/** The text types.gen.ts must hold for the schemas as they are now. */
export async function generateTypes(): Promise<string> {
  const parts: string[] = [];
  for (const file of schemaFiles) {
    const schema = JSON.parse(
      fs.readFileSync(path.join(root, "data", "schemas", file), "utf8"),
    ) as JSONSchema;
    parts.push(
      await compile(schema, file, {
        bannerComment: "",
        additionalProperties: false,
        // The formatting is ours, below, so that `pnpm format` agrees.
        format: false,
        unreachableDefinitions: true,
      }),
    );
  }
  const config = await prettier.resolveConfig(typesFile);
  return prettier.format(banner + "\n" + parts.join("\n"), {
    ...config,
    filepath: typesFile,
  });
}

if (import.meta.main) {
  fs.writeFileSync(typesFile, await generateTypes());
  console.log(`Wrote ${path.relative(root, typesFile)}`);
}
