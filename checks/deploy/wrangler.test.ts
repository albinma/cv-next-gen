import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { manifest, pinnedVersion, wranglerLockfile } from "./wrangler.ts";

const root = path.join(import.meta.dirname, "..", "..");
const read = (name: string) => fs.readFileSync(path.join(root, name), "utf8");

const packages = [
  "packages:",
  "",
  "  '@scope/left@1.0.0':",
  "    resolution: {integrity: sha512-bbb}",
  "",
  "  wrangler@4.0.0:",
  "    resolution: {integrity: sha512-aaa}",
  "",
  "snapshots:",
  "",
  "  wrangler@4.0.0(left@1.0.0):",
  "    dependencies:",
  "      '@scope/left': 1.0.0",
  "",
];
const head = [
  "lockfileVersion: '9.0'",
  "",
  "importers:",
  "",
  "  .:",
  "    devDependencies:",
];
const wrangler = [
  "      wrangler:",
  "        specifier: 4.0.0",
  "        version: 4.0.0(left@1.0.0)",
];
const lockfile = [
  ...head,
  "      '@scope/left':",
  "        specifier: 1.0.0",
  "        version: 1.0.0",
  ...wrangler,
  "      yaml:",
  "        specifier: 2.0.0",
  "        version: 2.0.0",
  "",
  ...packages,
].join("\n");

describe("pinnedVersion", () => {
  it("reads the exact version", () => {
    expect(
      pinnedVersion(
        JSON.stringify({ devDependencies: { wrangler: "4.176.2" } }),
      ),
    ).toBe("4.176.2");
  });

  it("refuses a version that is not exact", () => {
    for (const version of ["^4.176.2", "latest", "4", undefined]) {
      expect(() =>
        pinnedVersion(
          JSON.stringify({ devDependencies: { wrangler: version } }),
        ),
      ).toThrow("exact version");
    }
  });
});

describe("manifest", () => {
  it("names Wrangler and nothing else, with no script", () => {
    expect(JSON.parse(manifest("4.176.2"))).toEqual({
      private: true,
      devDependencies: { wrangler: "4.176.2" },
    });
  });
});

describe("wranglerLockfile", () => {
  it("keeps Wrangler as the one thing the project asks for", () => {
    expect(wranglerLockfile(lockfile, "4.0.0")).toBe(
      [...head, ...wrangler, "", ...packages].join("\n"),
    );
  });

  it("leaves what each package resolves to untouched", () => {
    const cut = wranglerLockfile(lockfile, "4.0.0");
    expect(cut.slice(cut.indexOf("packages:"))).toBe(
      lockfile.slice(lockfile.indexOf("packages:")),
    );
  });

  it("fails when the lockfile holds another Wrangler", () => {
    expect(() => wranglerLockfile(lockfile, "4.0.1")).toThrow(
      "does not hold Wrangler 4.0.1",
    );
  });

  it("cuts the lockfile of this repo down to its pinned Wrangler", () => {
    const whole = read("pnpm-lock.yaml");
    const version = pinnedVersion(read("package.json"));
    const cut = wranglerLockfile(whole, version);
    const importers = cut.slice(
      cut.indexOf("importers:"),
      cut.indexOf("packages:"),
    );
    expect(importers.match(/^ {6}\S.*:$/gm)).toEqual(["      wrangler:"]);
    expect(importers).toContain(`specifier: ${version}`);
    expect(cut.slice(cut.indexOf("packages:"))).toBe(
      whole.slice(whole.indexOf("packages:")),
    );
  });
});
