// The pinned Playwright container: the one place a browser of the browser
// suite ever runs, so that a screenshot has the same pixels on every
// machine (docs/SPEC.md section 14).
//
// The pin is two things that move together:
//
//   the tag      worked out from the Playwright version the lockfile
//                installs, so the browser always matches the library
//   the digest   the constant below, so the image cannot change under
//                its tag
//
// A Playwright bump is therefore one pull request that changes the lockfile,
// this constant and the screenshots (docs/SPEC.md section 17).

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

/** The image the digest below was read from. */
export const pinnedImage = {
  /** The Playwright version the digest belongs to. */
  version: "1.66.1",
  /** The digest of the image index, which covers every platform. */
  digest:
    "sha256:6e51ecafc37cbc4a35e851b5610767561f89e7f0de7d2e91032b74a24f854199",
};

/** The folder of the installed playwright-core package, and its version. */
export function installedPlaywright(): { folder: string; version: string } {
  // playwright-core is a dependency of a dependency, so it is found by
  // walking the same way Node would: @playwright/test, playwright, then it.
  let from = import.meta.filename;
  let manifest = "";
  for (const name of ["@playwright/test", "playwright", "playwright-core"]) {
    manifest = createRequire(from).resolve(`${name}/package.json`);
    from = manifest;
  }
  const { version } = JSON.parse(fs.readFileSync(manifest, "utf8")) as {
    version: string;
  };
  return { folder: fs.realpathSync(path.dirname(manifest)), version };
}

/**
 * The full reference of the pinned image. Throws when the installed
 * Playwright is not the version the digest was read for.
 */
export function imageReference(installed: string): string {
  if (installed !== pinnedImage.version) {
    throw new Error(
      `Playwright ${installed} is installed, but the container digest in tests/browser/container.ts is for ${pinnedImage.version}. Update both together`,
    );
  }
  return `mcr.microsoft.com/playwright:v${installed}-noble@${pinnedImage.digest}`;
}

function docker(args: string[]): string {
  // No shell: `docker` resolves to docker.exe on Windows by itself.
  const result = spawnSync("docker", args, { encoding: "utf8" });
  if (result.error !== undefined) {
    throw new Error(
      `Cannot run Docker (${result.error.message}). The browser suite needs Docker installed and running`,
    );
  }
  if (result.status !== 0) {
    throw new Error(`Docker failed:\n${result.stderr.trim()}`);
  }
  return result.stdout.trim();
}

/** The port inside the container that the browser server listens on. */
const serverPort = 3000;

/**
 * Start the browser server in the pinned container. It runs the installed
 * playwright-core, mounted read-only, so nothing is downloaded and the
 * server is the version the tests speak. Returns the container and the
 * address the tests connect to.
 */
export function startBrowserServer(): { container: string; endpoint: string } {
  const { folder, version } = installedPlaywright();
  const container = docker([
    "run",
    "--detach",
    "--rm",
    "--init",
    // Chromium needs more shared memory than a container gets by default.
    "--ipc=host",
    "--user",
    "pwuser",
    "--workdir",
    "/home/pwuser",
    // Only this machine can reach the server, on a port Docker picks.
    "--publish",
    `127.0.0.1::${serverPort}`,
    "--volume",
    `${folder}:/playwright-core:ro`,
    imageReference(version),
    "node",
    "/playwright-core/cli.js",
    "run-server",
    "--port",
    String(serverPort),
    "--host",
    "0.0.0.0",
  ]);
  const published = docker(["port", container, `${serverPort}/tcp`]);
  const port = /:(\d+)\s*$/m.exec(published)?.[1];
  if (port === undefined) {
    stopBrowserServer(container);
    throw new Error(`Cannot read the browser server's port: ${published}`);
  }
  return { container, endpoint: `ws://127.0.0.1:${port}/` };
}

/** Stop the container. `--rm` removes it. */
export function stopBrowserServer(container: string): void {
  docker(["stop", "--time", "2", container]);
}

/** What the container printed, for when the server never answers. */
export function browserServerLog(container: string): string {
  const result = spawnSync("docker", ["logs", container], { encoding: "utf8" });
  return `${result.stdout}${result.stderr}`.trim();
}
