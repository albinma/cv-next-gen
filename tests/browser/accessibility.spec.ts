// axe on every page, at both widths and in each colour mode: zero
// violations at WCAG 2.2 AA (docs/SPEC.md section 14).

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { notFound, open, sitePages, views } from "./pages.ts";

/** WCAG 2.2 AA, and the levels and versions it includes. */
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const view of views([...sitePages(), notFound])) {
  test(`${view.name} has no accessibility violation`, async ({ page }) => {
    await open(page, view);
    const results = await new AxeBuilder({ page }).withTags(tags).analyze();
    expect(
      results.violations.map((violation) => ({
        rule: violation.id,
        help: violation.help,
        elements: violation.nodes.map((node) => node.target.join(" ")),
      })),
    ).toEqual([]);
  });
}

test("a collapsed Position passes axe once it is open", async ({ page }) => {
  await page.goto("/");
  await page.locator("details > summary").first().click();
  const results = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
});
