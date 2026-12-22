// The layout assertions axe cannot make (docs/SPEC.md section 14): no
// horizontal scroll at 320, collapsed Positions open by keyboard, focus is
// visible, and prefers-reduced-motion turns the motion off.

import { expect, test, type Page } from "@playwright/test";
import { notFound, sitePages } from "./pages.ts";

const pages = [...sitePages(), notFound];

for (const sitePage of pages) {
  test(`${sitePage.name} does not scroll sideways at 320`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(sitePage.path);
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
}

/** Press Tab until the focused element matches, and say whether it did. */
async function tabTo(page: Page, selector: string): Promise<boolean> {
  for (let presses = 0; presses < 200; presses += 1) {
    await page.keyboard.press("Tab");
    const there = await page.evaluate(
      (wanted) => document.activeElement?.matches(wanted) ?? false,
      selector,
    );
    if (there) return true;
  }
  return false;
}

test("a collapsed Position opens by keyboard", async ({ page }) => {
  await page.goto("/");
  const collapsed = page.locator("#work details").first();
  await expect(collapsed).not.toHaveAttribute("open");
  // Its content is in the served HTML all the same.
  expect((await collapsed.locator("li").allTextContents()).join("")).not.toBe(
    "",
  );
  await expect(collapsed.locator("li").first()).toBeHidden();

  expect(await tabTo(page, "#work details > summary")).toBe(true);
  await page.keyboard.press("Enter");
  await expect(collapsed).toHaveAttribute("open");
  await expect(collapsed.locator("li").first()).toBeVisible();
});

test("focus is visible", async ({ page }) => {
  await page.goto("/");
  for (const selector of ["header a", "#work details > summary", "footer a"]) {
    expect(await tabTo(page, selector)).toBe(true);
    const outline = await page.evaluate(() => {
      const style = getComputedStyle(document.activeElement ?? document.body);
      return {
        style: style.outlineStyle,
        width: parseFloat(style.outlineWidth),
      };
    });
    expect(outline.style).not.toBe("none");
    expect(outline.width).toBeGreaterThan(0);
  }
});

/** What moves on the page as it is now. */
async function motion(page: Page) {
  return page.evaluate(() => {
    const seconds = (value: string) =>
      Math.max(...value.split(",").map((part) => parseFloat(part) || 0));
    const moving = [...document.querySelectorAll("*")].filter((element) => {
      const style = getComputedStyle(element);
      return (
        style.animationName !== "none" || seconds(style.transitionDuration) > 0
      );
    });
    return {
      scroll: getComputedStyle(document.documentElement).scrollBehavior,
      moving: moving.length,
      running: document.getAnimations().length,
    };
  });
}

for (const sitePage of pages) {
  test(`${sitePage.name} has no motion when less is asked for`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(sitePage.path);
    expect(await motion(page)).toEqual({
      scroll: "auto",
      moving: 0,
      running: 0,
    });
  });
}

test("the motion that reduced motion turns off is really there", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  expect((await motion(page)).scroll).toBe("smooth");
});

test("the header is the name and the resume link on a small screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  const header = page.locator("header");
  await expect(header.getByRole("link")).toHaveCount(2);
  await expect(header.getByRole("link", { name: /resume/i })).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(header.getByRole("link", { name: "Work" })).toBeVisible();
  await expect(header.getByRole("link", { name: "Contact" })).toBeVisible();
});

test("the header stays pinned", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator("header")).toBeInViewport();
});
