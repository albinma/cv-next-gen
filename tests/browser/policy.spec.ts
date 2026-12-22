// The content security policy, as local Wrangler serves it (docs/SPEC.md
// sections 11 and 14): the headers of _headers are on every response, no
// page violates the policy, and nothing is fetched from another origin.

import { expect, test } from "@playwright/test";
import { notFound, sitePages } from "./pages.ts";

const policy =
  "default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'; upgrade-insecure-requests";

declare global {
  interface Window {
    policyViolations: string[];
  }
}

for (const sitePage of [...sitePages(), notFound]) {
  test(`${sitePage.name} keeps to the policy`, async ({ page, baseURL }) => {
    const origin = new URL(baseURL ?? "").origin;
    const errors: string[] = [];
    const elsewhere: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (request) => {
      if (new URL(request.url()).origin !== origin)
        elsewhere.push(request.url());
    });
    await page.addInitScript(() => {
      window.policyViolations = [];
      document.addEventListener("securitypolicyviolation", (event) => {
        window.policyViolations.push(
          `${event.violatedDirective}: ${event.blockedURI}`,
        );
      });
    });

    const response = await page.goto(sitePage.path, {
      waitUntil: "networkidle",
    });
    const headers = response?.headers() ?? {};
    expect(headers["content-security-policy"]).toBe(policy);
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
    expect(headers["strict-transport-security"]).toMatch(/^max-age=\d+/);
    expect(headers["permissions-policy"]).toContain("camera=()");

    expect(await page.evaluate(() => window.policyViolations)).toEqual([]);
    // The 404 page logs the failed request for itself, and nothing else.
    expect(
      errors.filter((error) => !(sitePage === notFound && /404/.test(error))),
    ).toEqual([]);
    expect(elsewhere).toEqual([]);
  });
}

test("the policy refuses an inline script", async ({ page }) => {
  await page.goto("/");
  const refused = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        document.addEventListener("securitypolicyviolation", (event) =>
          resolve(event.violatedDirective),
        );
        const script = document.createElement("script");
        script.textContent = "document.title = 'inline script ran'";
        document.head.append(script);
      }),
  );
  expect(refused).toBe("script-src-elem");
  await expect(page).not.toHaveTitle("inline script ran");
});

test("an address that does not exist gets the 404 page", async ({ page }) => {
  const response = await page.goto(notFound.path);
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Page not found",
  );
  await page.getByRole("link", { name: "Go to the main page" }).click();
  await expect(page).toHaveURL("/");
});

test("the Generic Resume is served as a PDF", async ({ request }) => {
  const response = await request.get("/resume.pdf");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("application/pdf");
});
