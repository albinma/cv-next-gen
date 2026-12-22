// The browser suite: `pnpm test:browser`, and `pnpm screenshots` with
// --update (docs/SPEC.md section 14).
//
// It builds the site, starts the browser server in the pinned container,
// and runs Playwright against the build served by local Wrangler. The tests
// and Wrangler run on this machine. Only the browser runs in the container,
// and it reaches Wrangler through the connection the tests open, so the
// page is always at http://localhost.
//
//   pnpm test:browser    every test, the stale screenshot check included
//   pnpm screenshots     regenerates tests/screenshots/ and runs nothing else
//
// Extra arguments go to Playwright: pnpm test:browser layout.spec.ts

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import process from "node:process";
import { root } from "../../src/lib/resume/render.ts";
import { buildSite } from "../../src/lib/site/build.ts";
import {
  browserServerLog,
  startBrowserServer,
  stopBrowserServer,
} from "./container.ts";

/** The committed screenshots. */
export const screenshotFolder = path.join(root, "tests", "screenshots");

/** Resolves once something accepts a connection at the address. */
async function listening(endpoint: string, attempts = 100): Promise<boolean> {
  const { hostname, port } = new URL(endpoint);
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const open = await new Promise<boolean>((resolve) => {
      const socket = net.connect(Number(port), hostname);
      socket.once("connect", () => {
        // Docker accepts the connection before the server is up, and then
        // closes it. A server that is up keeps it open.
        const timer = setTimeout(() => {
          socket.destroy();
          resolve(true);
        }, 200);
        socket.once("close", () => {
          clearTimeout(timer);
          resolve(false);
        });
      });
      socket.once("error", () => resolve(false));
    });
    if (open) return true;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return false;
}

if (import.meta.main) {
  process.chdir(root);
  const args = process.argv.slice(2);
  const update = args.includes("--update");
  const rest = args.filter((arg) => arg !== "--update");

  buildSite();
  if (update) {
    // Every old screenshot goes first, so a page that is gone leaves no
    // stale screenshot behind.
    fs.rmSync(screenshotFolder, { recursive: true, force: true });
  }

  const { container, endpoint } = startBrowserServer();
  let status: number | null;
  try {
    if (!(await listening(endpoint))) {
      throw new Error(
        `The browser server never answered:\n${browserServerLog(container)}`,
      );
    }
    const cli = createRequire(import.meta.filename).resolve(
      "@playwright/test/cli",
    );
    const result = spawnSync(
      process.execPath,
      [
        cli,
        "test",
        // The test for a stale file would race the files being written.
        ...(update
          ? [
              "screenshots.spec.ts",
              "--grep",
              "looks like",
              "--update-snapshots=all",
            ]
          : []),
        ...rest,
      ],
      {
        cwd: root,
        stdio: "inherit",
        env: { ...process.env, BROWSER_SERVER: endpoint },
      },
    );
    status = result.status;
  } finally {
    stopBrowserServer(container);
  }
  process.exit(status ?? 1);
}
