// Wrangler for the jobs that hold the deploy token (docs/SPEC.md section
// 13): exactly one thing is installed there, Wrangler at the version in the
// lockfile of `main`, with install scripts disabled.
//
//   node checks/deploy/wrangler.ts stage <directory>
//   pnpm --dir <directory> install --frozen-lockfile --ignore-scripts
//   node checks/deploy/wrangler.ts verify <directory>
//
// `stage` writes a manifest that names Wrangler and nothing else, beside
// the lockfile of `main` with every other dependency of the project taken
// off its list. The packages and their checksums stay as they are, so the
// frozen install takes Wrangler and what Wrangler needs from the lockfile,
// or fails. `verify` fails when the Wrangler installed is not the pinned
// one.
//
// This file imports nothing but Node's own modules.

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const root = path.join(import.meta.dirname, "..", "..");

/** The exact Wrangler version the repo pins. */
export function pinnedVersion(packageJson: string): string {
  const version: unknown = JSON.parse(packageJson).devDependencies?.wrangler;
  if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error("package.json does not pin Wrangler to an exact version");
  }
  return version;
}

/** A manifest with Wrangler alone. */
export function manifest(version: string): string {
  const content = { private: true, devDependencies: { wrangler: version } };
  return `${JSON.stringify(content, null, 2)}\n`;
}

/**
 * A pnpm lockfile whose project depends on Wrangler alone. Only the list of
 * what the project asks for is cut. What each package resolves to is not
 * touched.
 */
export function wranglerLockfile(lockfile: string, version: string): string {
  const kept: string[] = [];
  let inImporters = false;
  let keep = true;
  let found = false;
  for (const line of lockfile.split("\n")) {
    if (/^\S/.test(line)) {
      inImporters = line === "importers:";
      keep = true;
    } else if (inImporters) {
      const dependency = /^ {6}(\S.*):$/.exec(line);
      if (dependency?.[1] !== undefined) {
        keep = dependency[1].replace(/^'|'$/g, "") === "wrangler";
      } else if (!/^ {8}/.test(line)) {
        keep = true;
      } else if (keep && line === `        specifier: ${version}`) {
        found = true;
      }
    }
    if (keep) kept.push(line);
  }
  if (!found) {
    throw new Error(`The lockfile does not hold Wrangler ${version}`);
  }
  return kept.join("\n");
}

function usage(): never {
  throw new Error(
    "Usage: node checks/deploy/wrangler.ts stage|verify <directory>",
  );
}

if (import.meta.main) {
  const [command, directory] = process.argv.slice(2);
  if (directory === undefined) usage();
  const read = (name: string) => fs.readFileSync(path.join(root, name), "utf8");
  const version = pinnedVersion(read("package.json"));

  if (command === "stage") {
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(path.join(directory, "package.json"), manifest(version));
    fs.writeFileSync(
      path.join(directory, "pnpm-lock.yaml"),
      wranglerLockfile(read("pnpm-lock.yaml"), version),
    );
    // The settings pnpm reads, so that it does not ask about install
    // scripts that never run here.
    fs.copyFileSync(
      path.join(root, "pnpm-workspace.yaml"),
      path.join(directory, "pnpm-workspace.yaml"),
    );
  } else if (command === "verify") {
    const installed: { version: string } = JSON.parse(
      fs.readFileSync(
        path.join(directory, "node_modules", "wrangler", "package.json"),
        "utf8",
      ),
    );
    if (installed.version !== version) {
      throw new Error(
        `Wrangler ${installed.version} is installed, not ${version}`,
      );
    }
    console.log(`Wrangler ${version}, from the lockfile`);
  } else {
    usage();
  }
}
