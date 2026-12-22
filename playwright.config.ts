import process from "node:process";
import { defineConfig } from "@playwright/test";

// The browser suite (docs/SPEC.md section 14): one suite, Chromium only,
// against the built site served by local Wrangler, because only Wrangler
// reads _headers. Run it with `pnpm test:browser`, never directly: that
// command builds the site and starts the pinned container.

const server = process.env.BROWSER_SERVER;
if (server === undefined) {
  throw new Error("Run the browser suite through pnpm: pnpm test:browser");
}

/** Where local Wrangler serves the build. */
const address = "http://localhost:8788";

export default defineConfig({
  testDir: "tests/browser",
  // The committed screenshots, one flat folder.
  snapshotPathTemplate: "tests/screenshots/{arg}{ext}",
  // A screenshot is only ever written by `pnpm screenshots`.
  updateSnapshots: "none",
  forbidOnly: true,
  // A flaky test is a failing test: nothing is retried.
  retries: 0,
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: address,
    browserName: "chromium",
    connectOptions: {
      wsEndpoint: server,
      // The browser in the container reaches this machine's localhost
      // through the connection, so the page keeps a localhost address.
      exposeNetwork: "<loopback>",
    },
  },
  expect: {
    // Compared exactly: no pixel tolerance.
    toHaveScreenshot: { threshold: 0, maxDiffPixels: 0 },
  },
  webServer: {
    command: "pnpm exec wrangler dev --port 8788",
    url: address,
    reuseExistingServer: false,
    env: { WRANGLER_SEND_METRICS: "false", WRANGLER_HIDE_BANNER: "true" },
  },
});
