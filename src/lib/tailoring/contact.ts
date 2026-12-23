// Reads the contact file: the Private Contact Details a Tailored Resume
// and a Cover Letter show (docs/SPEC.md section 7).
//
// The file is private/contact.yaml, a flat YAML map. `email` and `phone`
// are what the documents show. Any other key is only guarded by the
// pre-commit scan, and is never read here.
//
// Nothing here puts a value of the file in a message: an error names the
// file and the key, and that is all.

import fs from "node:fs";
import { contactValues } from "../../../checks/private-material/guards.ts";
import type { ResolvedPrivateContact } from "../career-data/load.ts";

/** The name of the contact file, in the folder of Private Material. */
export const contactFileName = "contact.yaml";

/** The keys of the contact file that the documents show. */
const shown = ["email", "phone"] as const;

/** Thrown when the contact file cannot give the Private Contact Details. */
export class ContactFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContactFileError";
  }
}

/** The Private Contact Details, or a ContactFileError that names no value. */
export function readContact(file: string): ResolvedPrivateContact {
  let text: string;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    throw new ContactFileError(
      "The contact file is missing. A Tailored Resume needs private/contact.yaml, with an email and a phone: docs/agents/private-material.md",
    );
  }
  let values: Map<string, string>;
  try {
    values = new Map(
      contactValues(text).map(({ key, value }) => [key, value] as const),
    );
  } catch (error) {
    // The messages of contactValues name keys only, never a value.
    throw new ContactFileError(
      error instanceof Error ? error.message : "The contact file is not valid",
    );
  }
  const missing = shown.filter((key) => !values.has(key));
  if (missing.length > 0) {
    throw new ContactFileError(
      `The contact file has no ${missing.map((key) => `"${key}"`).join(" and no ")}`,
    );
  }
  return {
    email: values.get("email") as string,
    phone: values.get("phone") as string,
  };
}
