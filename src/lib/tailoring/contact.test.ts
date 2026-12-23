import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { ContactFileError, readContact } from "./contact.ts";

const work = fs.mkdtempSync(path.join(os.tmpdir(), "contact-file-"));
afterAll(() => fs.rmSync(work, { recursive: true }));

/** A contact file with this text. Fake details only. */
function contactFile(text: string): string {
  const file = path.join(work, "contact.yaml");
  fs.writeFileSync(file, text);
  return file;
}

/** What reading the file throws, as text. */
function failure(file: string): string {
  try {
    readContact(file);
  } catch (error) {
    expect(error).toBeInstanceOf(ContactFileError);
    return String(error);
  }
  return "";
}

describe("readContact", () => {
  it("reads the email and the phone", () => {
    const file = contactFile(
      'email: private@example.com\nphone: "+1 202 555 0143"\n',
    );
    expect(readContact(file)).toEqual({
      email: "private@example.com",
      phone: "+1 202 555 0143",
    });
  });

  it("leaves any other key alone: it is guarded, not shown", () => {
    const file = contactFile(
      'email: private@example.com\nphone: "+1 202 555 0143"\nstreet: 1 Fixture Lane\n',
    );
    expect(Object.keys(readContact(file))).toEqual(["email", "phone"]);
  });

  it("says that the file is missing", () => {
    expect(failure(path.join(work, "nowhere.yaml"))).toContain(
      "The contact file is missing",
    );
  });

  it("names a missing key and never a value", () => {
    const message = failure(contactFile("email: private@example.com\n"));
    expect(message).toContain('The contact file has no "phone"');
    expect(message).not.toContain("private@example.com");
  });

  it("refuses a file that is not a flat map, without quoting it", () => {
    const message = failure(
      contactFile('phone:\n  mobile: "+1 202 555 0143"\n'),
    );
    expect(message).toContain('"phone" holds a list or a map');
    expect(message).not.toContain("555");
  });

  it("refuses broken YAML without quoting it", () => {
    const message = failure(contactFile("email: [private@example.com\n"));
    expect(message).toContain("The contact file is not valid YAML");
    expect(message).not.toContain("private@example.com");
  });
});
