// The site build as a script runs it: the Astro CLI, started without a
// shell (docs/SPEC.md section 12). The site check and the browser suite
// both build the site first, so neither ever judges a stale build.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { root } from "../resume/render.ts";

/** Where the build writes. Never committed. */
export const buildFolder = path.join(root, "dist");

/** Build the site. Throws when the build fails. */
export function buildSite(): void {
  const cli = path.join(root, "node_modules", "astro", "bin", "astro.mjs");
  const result = spawnSync(process.execPath, [cli, "build"], {
    cwd: root,
    stdio: "inherit",
  });
  if (result.status !== 0) throw new Error("The site build failed");
}

/**
 * Every file of the build, by its path within it, with "/" between the
 * parts on every platform.
 */
export function readBuild(
  folder: string = buildFolder,
): Map<string, Uint8Array> {
  return new Map(
    fs
      .readdirSync(folder, { recursive: true, encoding: "utf8" })
      .sort()
      .filter((name) => fs.statSync(path.join(folder, name)).isFile())
      .map((name) => [
        name.split(path.sep).join("/"),
        fs.readFileSync(path.join(folder, name)),
      ]),
  );
}
