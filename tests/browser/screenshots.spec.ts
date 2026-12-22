// The committed page screenshots (docs/SPEC.md section 14): the main page
// and every Case Study, full page, at 320 and 1280 wide, in each shipped
// colour mode, with animations disabled. A fresh screenshot must equal the
// committed one exactly. `pnpm screenshots` regenerates them.

import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { open, sitePages, views } from "./pages.ts";

const all = views(sitePages());

for (const view of all) {
  test(`${view.name} looks like its committed screenshot`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, view);
    await expect(page).toHaveScreenshot(`${view.name}.png`, {
      fullPage: true,
      animations: "disabled",
      caret: "hide",
    });
  });
}

test("no screenshot is committed for a page that is gone", () => {
  const folder = path.join(import.meta.dirname, "..", "screenshots");
  const committed = fs.existsSync(folder) ? fs.readdirSync(folder).sort() : [];
  expect(committed).toEqual(all.map((view) => `${view.name}.png`).sort());
});
