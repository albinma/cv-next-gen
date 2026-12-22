// The Generic Resume, rendered: `pnpm resume` and `pnpm resume:snapshots`
// (docs/SPEC.md section 6).
//
// Neither command accepts contact input of any kind, or any argument at
// all. The Public Contact Channel shown comes from the Profile, which is
// Career Data.

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import {
  loadCareerData,
  loadGenericResumeSelection,
  type ResolvedResume,
} from "../career-data/load.ts";
import { commitTime, renderPages, renderPdf, root } from "./render.ts";
import { resolveGenericResume } from "./resolve.ts";

/**
 * The canonical address of the public site (docs/SPEC.md section 18). The
 * site's own config takes this over when the site exists.
 */
export const siteUrl = "https://albinma.com";

/** Where `pnpm resume` writes. dist/ is never committed. */
export const genericResumeFile = path.join(root, "dist", "resume.pdf");

/** The committed page snapshots of the Generic Resume. */
export const snapshotFolder = path.join(root, "tests", "snapshots");

/** The snapshots are named resume-<page>.png. */
export const snapshotStem = "resume";

/** The resolved document of the Generic Resume, from the repo's own data. */
export function genericResume(): ResolvedResume {
  return resolveGenericResume(
    loadCareerData(),
    loadGenericResumeSelection(),
    siteUrl,
  );
}

/** The snapshot files of a folder, sorted. */
export function snapshotsIn(folder: string): string[] {
  if (!fs.existsSync(folder)) return [];
  return fs
    .readdirSync(folder)
    .filter((name) => name.startsWith(`${snapshotStem}-`))
    .sort();
}

if (import.meta.main) {
  const [command, ...rest] = process.argv.slice(2);
  if (rest.length > 0 || (command !== "pdf" && command !== "snapshots")) {
    console.error("The Generic Resume takes no input: pnpm resume");
    process.exit(1);
  }
  const options = { timestamp: commitTime() };
  if (command === "pdf") {
    renderPdf(genericResume(), genericResumeFile, options);
    console.log(`Wrote ${path.relative(root, genericResumeFile)}`);
  } else {
    // Every old page goes first, so a resume that got shorter leaves no
    // stale page behind.
    for (const name of snapshotsIn(snapshotFolder)) {
      fs.rmSync(path.join(snapshotFolder, name));
    }
    const pages = renderPages(
      genericResume(),
      snapshotFolder,
      snapshotStem,
      options,
    );
    for (const name of pages) {
      console.log(
        `Wrote ${path.relative(root, path.join(snapshotFolder, name))}`,
      );
    }
  }
}
