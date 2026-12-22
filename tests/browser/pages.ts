// What the browser suite visits: every page of the build, at both widths
// and in each colour mode the site ships (docs/SPEC.md section 14).

import fs from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { buildFolder } from "../../src/lib/site/build.ts";
import { colourModes } from "../../src/site/config.ts";

export interface SitePage {
  /** A name for a file and a test title: main, case-study-<identifier>. */
  name: string;
  path: string;
}

/** The main page and every Case Study, read from the sitemap of the build. */
export function sitePages(): SitePage[] {
  const sitemap = fs.readFileSync(
    path.join(buildFolder, "sitemap.xml"),
    "utf8",
  );
  return [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => {
    const { pathname } = new URL(match[1] ?? "");
    const study = /^\/case-studies\/([^/]+)\/$/.exec(pathname)?.[1];
    if (pathname !== "/" && study === undefined) {
      throw new Error(`The browser suite does not know the page ${pathname}`);
    }
    return {
      name: study === undefined ? "main" : `case-study-${study}`,
      path: pathname,
    };
  });
}

/** An address that no page has: it gets the 404 page. */
export const notFound: SitePage = { name: "not-found", path: "/no-such-page/" };

/** The widths every page is checked at. */
export const widths = [320, 1280] as const;

export interface View {
  page: SitePage;
  width: (typeof widths)[number];
  mode: (typeof colourModes)[number];
  /** main-320-light */
  name: string;
}

/** Every page at every width in every colour mode. */
export function views(pages: SitePage[]): View[] {
  return pages.flatMap((page) =>
    widths.flatMap((width) =>
      colourModes.map((mode) => ({
        page,
        width,
        mode,
        name: `${page.name}-${width}-${mode}`,
      })),
    ),
  );
}

/** Open a view: the width, the colour mode, then the page. */
export async function open(page: Page, view: View): Promise<void> {
  await page.setViewportSize({ width: view.width, height: 800 });
  await page.emulateMedia({ colorScheme: view.mode });
  await page.goto(view.page.path);
}
