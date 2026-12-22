import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { contactValues, findLeaks, privatePaths } from "./guards.ts";

// Every detail in this file is fake. example.com is reserved for examples
// and 555-01xx numbers are reserved for fiction.
const fakeContact = [
  "email: jane.doe@example.com",
  'phone: "+1 202 555 0143"',
  "address: 12 Fake Street, Springfield",
  "",
].join("\n");

describe("privatePaths", () => {
  it("returns nothing when no path is under private/", () => {
    expect(privatePaths(["README.md", "src/private/a.ts"])).toEqual([]);
  });

  it("returns every path under private/", () => {
    expect(
      privatePaths(["README.md", "private/contact.yaml", "private/a/b.md"]),
    ).toEqual(["private/contact.yaml", "private/a/b.md"]);
  });

  // macOS and Windows treat Private/ and private/ as one folder.
  it("ignores case in the folder name", () => {
    expect(privatePaths(["Private/contact.yaml"])).toEqual([
      "Private/contact.yaml",
    ]);
  });

  it("leaves a file that only starts with the word alone", () => {
    expect(privatePaths(["private.md", "privateer/a.md"])).toEqual([]);
  });
});

describe("contactValues", () => {
  it("reads every value of the flat map", () => {
    expect(contactValues(fakeContact)).toEqual([
      { key: "email", value: "jane.doe@example.com" },
      { key: "phone", value: "+1 202 555 0143" },
      { key: "address", value: "12 Fake Street, Springfield" },
    ]);
  });

  it("reads a number as its text", () => {
    expect(contactValues("postcode: 90210")).toEqual([
      { key: "postcode", value: "90210" },
    ]);
  });

  it("skips an empty value", () => {
    expect(contactValues('email: ""\nphone:')).toEqual([]);
  });

  it("returns nothing for an empty file", () => {
    expect(contactValues("")).toEqual([]);
  });

  it("rejects a file that is not YAML, without printing any of it", () => {
    const broken = 'email: "jane.doe@example.com\nphone: [202 555 0143';
    let message = "";
    try {
      contactValues(broken);
    } catch (error) {
      message = String(error) + String((error as Error).cause ?? "");
    }
    expect(message).toContain("not valid YAML");
    expect(message).not.toContain("jane");
    expect(message).not.toContain("555");
  });

  it("rejects a file that is not a map", () => {
    expect(() => contactValues("- jane.doe@example.com")).toThrow("flat map");
  });

  it("rejects a nested value, which it could not guard", () => {
    expect(() => contactValues("address:\n  street: 12 Fake Street")).toThrow(
      "address",
    );
  });

  it("rejects a value too short to guard, without printing it", () => {
    expect(() => contactValues("country: SE")).toThrow(/^(?!.*SE\b).*country/s);
  });
});

describe("findLeaks", () => {
  const values = contactValues(fakeContact);

  it("finds nothing in clean content", () => {
    expect(findLeaks("Reach me through the site.", values)).toEqual([]);
  });

  it("names the key of a value that appears, never the value", () => {
    expect(findLeaks("mail jane.doe@example.com today", values)).toEqual([
      "email",
    ]);
  });

  it("ignores case", () => {
    expect(findLeaks("Jane.Doe@Example.COM", values)).toEqual(["email"]);
  });

  it("finds a value broken over two lines", () => {
    expect(findLeaks("12 Fake Street,\n  Springfield", values)).toEqual([
      "address",
    ]);
  });

  it.each([
    "+1 202 555 0143",
    "+12025550143",
    "+1 (202) 555-0143",
    "202.555.0143",
  ])("finds the phone number written as %s", (written) => {
    expect(findLeaks(`call ${written}`, values)).toEqual(["phone"]);
  });

  it("does not match the phone number inside a longer number", () => {
    expect(findLeaks("id 9120255501439", values)).toEqual([]);
  });

  it("names every value that appears", () => {
    expect(
      findLeaks("jane.doe@example.com, 12 Fake Street, Springfield", values),
    ).toEqual(["email", "address"]);
  });
});

// The two scripts, run as the hook and CI run them, in a throwaway repo.
describe("the guards in a git repo", () => {
  const here = import.meta.dirname;
  let repo: string;

  // A hook exports GIT_DIR and GIT_INDEX_FILE. Without them the commands
  // below always act on the throwaway repo.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")),
  );

  function git(...args: string[]) {
    const result = spawnSync("git", args, { cwd: repo, env, encoding: "utf8" });
    expect(result.status, result.stderr).toBe(0);
  }

  function write(file: string, content: string) {
    const target = path.join(repo, ...file.split("/"));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }

  function guard(script: string) {
    const result = spawnSync(process.execPath, [path.join(here, script)], {
      cwd: repo,
      env,
      encoding: "utf8",
    });
    return { status: result.status, output: result.stdout + result.stderr };
  }

  beforeEach(() => {
    repo = fs.mkdtempSync(path.join(os.tmpdir(), "private-material-"));
    git("init", "--quiet");
    write(".gitignore", "private/\n");
    write("README.md", "Reach me through the site.\n");
    git("add", ".");
  });

  afterEach(() => {
    fs.rmSync(repo, { recursive: true, force: true });
  });

  describe("tracked.ts", () => {
    it("passes when nothing under private/ is tracked", () => {
      write("private/contact.yaml", fakeContact);
      git("add", ".");
      expect(guard("tracked.ts").status).toBe(0);
    });

    it("fails when a path under private/ is tracked, and names it", () => {
      write("private/notes.md", "raw material\n");
      git("add", "--force", "private/notes.md");
      const result = guard("tracked.ts");
      expect(result.status).toBe(1);
      expect(result.output).toContain("private/notes.md");
    });
  });

  describe("staged.ts", () => {
    it("passes when there is no contact file", () => {
      write("about.md", "jane.doe@example.com\n");
      git("add", ".");
      expect(guard("staged.ts").status).toBe(0);
    });

    it("passes when staged content holds no value", () => {
      write("private/contact.yaml", fakeContact);
      write("about.md", "Nothing to see.\n");
      git("add", ".");
      expect(guard("staged.ts").status).toBe(0);
    });

    it("fails when staged content holds a value, and names the file and key only", () => {
      write("private/contact.yaml", fakeContact);
      write("docs/about.md", "Call +1 (202) 555-0143.\n");
      git("add", ".");
      const result = guard("staged.ts");
      expect(result.status).toBe(1);
      expect(result.output).toContain("docs/about.md");
      expect(result.output).toContain("phone");
      expect(result.output).not.toContain("555");
    });

    it("reads what is staged, not what is on disk", () => {
      write("private/contact.yaml", fakeContact);
      write("about.md", "jane.doe@example.com\n");
      git("add", ".");
      write("about.md", "Fixed on disk, still staged.\n");
      expect(guard("staged.ts").status).toBe(1);
    });

    it("leaves content that is not staged alone", () => {
      write("private/contact.yaml", fakeContact);
      write("about.md", "jane.doe@example.com\n");
      expect(guard("staged.ts").status).toBe(0);
    });

    it("fails on a contact file that is not YAML, without printing any of it", () => {
      write("private/contact.yaml", 'email: "jane.doe@example.com\n');
      const result = guard("staged.ts");
      expect(result.status).toBe(1);
      expect(result.output).not.toContain("jane");
    });

    it("fails when the contact file cannot be guarded", () => {
      write("private/contact.yaml", "- jane.doe@example.com\n");
      expect(guard("staged.ts").status).toBe(1);
    });
  });
});
