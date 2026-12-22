import { describe, expect, it } from "vitest";
import { checkSite, htmlFindings, readBudgets } from "./check.ts";
import {
  addressOf,
  budgetFindings,
  cssAddresses,
  fileAt,
  fontFindings,
  imageFindings,
  inlineFindings,
  linkFindings,
  originFindings,
  pageFindings,
  type Budgets,
  type Site,
} from "./rules.ts";

const siteUrl = "https://site.example";

const encode = (value: string) => new TextEncoder().encode(value);

/** A site from a map of file to text. */
const siteOf = (files: Record<string, string>): Site =>
  new Map(Object.entries(files).map(([file, value]) => [file, encode(value)]));

/** A page that passes every gate, with something in its head and body. */
const page = (address: string, head = "", body = "") =>
  `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Page ${address}</title>` +
  `<meta name="description" content="About ${address}">` +
  `<link rel="canonical" href="${siteUrl}${address}">` +
  `<meta property="og:image" content="${siteUrl}/preview.png">${head}</head>` +
  `<body><h1 id="top-heading">Heading</h1>${body}</body></html>`;

const clean = (): Record<string, string> => ({
  "index.html": page(
    "/",
    '<link rel="stylesheet" href="/_astro/a.css">',
    '<a href="/about/#top-heading">About</a><a href="https://other.example/">Out</a>',
  ),
  "about/index.html": page("/about/"),
  "404.html": page("/404").replace(/<link rel="canonical"[^>]*>/, ""),
  "_astro/a.css": "body{margin:0}",
  "preview.png": "png",
});

const budgets: Budgets = {
  scriptPerPage: 10000,
  cssPerPage: 30000,
  fontsTotal: 150000,
  image: 200000,
  mainPageTotal: 500000,
};

const messages = (findings: { message: string }[]) =>
  findings.map((finding) => finding.message);

describe("a clean site", () => {
  it("passes every gate", () => {
    expect(checkSite(siteOf(clean()), budgets, siteUrl)).toEqual([]);
  });
});

describe("inlineFindings", () => {
  const find = (head: string, body = "") =>
    messages(inlineFindings(siteOf({ "index.html": page("/", head, body) })));

  it("refuses a script without src", () => {
    expect(find("<script>let a = 1;</script>")).toEqual(["an inline script"]);
  });

  it("allows a script with src, and JSON-LD", () => {
    expect(
      find(
        '<script src="/a.js"></script><script type="application/ld+json">{}</script>',
      ),
    ).toEqual([]);
  });

  it("refuses a style element, in an svg too", () => {
    expect(find("<style>p{margin:0}</style>")).toEqual(["a style element"]);
    expect(find("", "<svg><style>p{margin:0}</style></svg>")).toEqual([
      "a style element",
    ]);
  });

  it("refuses a style attribute", () => {
    expect(find("", '<p style="margin:0">x</p>')).toEqual([
      "a style attribute on <p>",
    ]);
  });

  it("refuses a data: URI in HTML", () => {
    expect(find("", '<img src="data:image/png;base64,AAAA" alt="">')).toEqual([
      "a data: URI in src on <img>",
    ]);
  });

  it("refuses a data: URI in CSS", () => {
    const site = siteOf({
      "a.css": "p{background:url(data:image/png;base64,AA)}",
    });
    expect(messages(inlineFindings(site))).toEqual(["a data: URI"]);
  });
});

describe("cssAddresses", () => {
  it("finds every url() and @import", () => {
    expect(
      cssAddresses(
        "@import \"a.css\";p{background:url( 'b.png' )}q{src:url(c.woff2)}",
      ),
    ).toEqual(["a.css", "b.png", "c.woff2"]);
  });
});

describe("originFindings", () => {
  it("refuses a script, stylesheet or image from another origin", () => {
    const site = siteOf({
      "index.html": page(
        "/",
        '<script src="https://cdn.example/a.js"></script><link rel="stylesheet" href="//cdn.example/a.css">',
        '<img src="http://cdn.example/a.png" alt="" width="1" height="1">',
      ),
    });
    expect(messages(originFindings(site))).toEqual([
      "fetches from another origin: https://cdn.example/a.js",
      "fetches from another origin: //cdn.example/a.css",
      "fetches from another origin: http://cdn.example/a.png",
    ]);
  });

  it("refuses a font from another origin in CSS", () => {
    const site = siteOf({
      "a.css": "@font-face{src:url(https://fonts.example/a.woff2)}",
    });
    expect(messages(originFindings(site))).toEqual([
      "fetches from another origin: https://fonts.example/a.woff2",
    ]);
  });

  it("allows a link a visitor has to click, and a canonical link", () => {
    expect(originFindings(siteOf(clean()))).toEqual([]);
  });
});

describe("imageFindings", () => {
  const find = (body: string) =>
    messages(imageFindings(siteOf({ "index.html": page("/", "", body) })));

  it("refuses an img without width and height", () => {
    expect(find('<img src="/a.png" alt="" width="4">')).toEqual([
      "an img without width and height: /a.png",
    ]);
  });

  it("refuses an svg without width and height, but not one nested in an svg", () => {
    expect(find('<svg viewBox="0 0 1 1"></svg>')).toEqual([
      "an svg without width and height",
    ]);
    expect(find('<svg width="1" height="1"><svg></svg></svg>')).toEqual([]);
  });
});

describe("fontFindings", () => {
  it("refuses a desktop font file, and allows a WOFF2 file", () => {
    const site = siteOf({
      "fonts/a.ttf": "",
      "fonts/b.OTF": "",
      "fonts/a.woff2": "",
    });
    expect(fontFindings(site).map((finding) => finding.file)).toEqual([
      "fonts/a.ttf",
      "fonts/b.OTF",
    ]);
  });
});

describe("fileAt and addressOf", () => {
  const site = siteOf(clean());

  it("reads a folder address as its index.html", () => {
    expect(fileAt(site, "/")).toBe("index.html");
    expect(fileAt(site, "/about/")).toBe("about/index.html");
    expect(fileAt(site, "/preview.png")).toBe("preview.png");
    expect(fileAt(site, "/gone/")).toBeUndefined();
  });

  it("gives a page the address it is served at", () => {
    expect(addressOf("index.html")).toBe("/");
    expect(addressOf("about/index.html")).toBe("/about/");
    expect(addressOf("404.html")).toBe("/404.html");
  });
});

describe("pageFindings", () => {
  const find = (change: (html: string) => string, extra = {}) =>
    messages(
      pageFindings(
        siteOf({ ...clean(), "index.html": change(page("/")), ...extra }),
        siteUrl,
      ),
    );

  it("refuses a page with no title", () => {
    expect(find((html) => html.replace(/<title>.*<\/title>/, ""))).toEqual([
      "the page has no title",
    ]);
  });

  it("refuses two pages with one title", () => {
    expect(
      find((html) => html.replace("<title>Page /<", "<title>Page /about/<")),
    ).toEqual(["the page has the same title as index.html"]);
  });

  it("refuses a page with no description", () => {
    expect(
      find((html) => html.replace(/<meta name="description"[^>]*>/, "")),
    ).toEqual(["the page has no description"]);
  });

  it("refuses a page with no preview image", () => {
    expect(
      find((html) => html.replace(/<meta property="og:image"[^>]*>/, "")),
    ).toEqual(["the page has no preview image"]);
  });

  it("refuses a preview image that is not in the build", () => {
    expect(find((html) => html.replace("/preview.png", "/gone.png"))).toEqual([
      `the preview image is not in the build: ${siteUrl}/gone.png`,
    ]);
  });

  it("refuses a canonical link that is not the page's own apex address", () => {
    expect(
      find((html) =>
        html.replace(`href="${siteUrl}/"`, 'href="https://www.site.example/"'),
      ),
    ).toEqual([
      `the canonical link must be ${siteUrl}/, and is https://www.site.example/`,
    ]);
  });
});

describe("linkFindings", () => {
  const find = (body: string) =>
    messages(
      linkFindings(
        siteOf({ ...clean(), "index.html": page("/", "", body) }),
        siteUrl,
      ),
    );

  it("refuses a link to a page that is not in the build", () => {
    expect(find('<a href="/gone/">x</a>')).toEqual([
      "links /gone/, which is not in the build",
    ]);
  });

  it("refuses a page address without its trailing slash", () => {
    expect(find('<a href="/about">x</a>')).toEqual([
      "links /about, which is not in the build",
    ]);
  });

  it("refuses an anchor that its page does not have", () => {
    expect(find('<a href="/about/#gone">x</a><a href="#gone">y</a>')).toEqual([
      'links /about/#gone, but about/index.html has no element with the identifier "gone"',
      'links #gone, but index.html has no element with the identifier "gone"',
    ]);
  });

  it("refuses a fetched file that is not in the build", () => {
    expect(find('<img src="/gone.png" alt="" width="1" height="1">')).toEqual([
      "links /gone.png, which is not in the build",
    ]);
  });

  it("allows an anchor that exists, the site's own full address and another site", () => {
    expect(
      find(
        `<a href="#top-heading">a</a><a href="${siteUrl}/about/">b</a><a href="mailto:a@b.example">c</a>`,
      ),
    ).toEqual([]);
  });
});

describe("budgetFindings", () => {
  // Bytes that do not compress, so a size is what it says.
  const noise = (length: number) => {
    let seed = 1;
    return Uint8Array.from({ length }, () => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      return (seed >>> 16) & 255;
    });
  };
  const find = (extra: Record<string, Uint8Array>, head = "", limits = {}) => {
    const site = siteOf({ ...clean(), "index.html": page("/", head) });
    for (const [file, bytes] of Object.entries(extra)) site.set(file, bytes);
    return messages(budgetFindings(site, { ...budgets, ...limits }, siteUrl));
  };

  it("refuses a page with too much client JavaScript", () => {
    expect(
      find({ "a.js": noise(11000) }, '<script src="/a.js"></script>')[0],
    ).toMatch(/^the client JavaScript of the page is 11\.\d KB/);
  });

  it("refuses a page with too much CSS", () => {
    expect(
      find(
        { "b.css": noise(31000) },
        '<link rel="stylesheet" href="/b.css">',
      )[0],
    ).toMatch(/^the CSS of the page is 3\d\.\d KB/);
  });

  it("refuses fonts that are too large together", () => {
    expect(
      find({ "fonts/a.woff2": noise(80000), "fonts/b.woff2": noise(80000) }),
    ).toEqual(["the fonts together is 160.0 KB. The budget is 150.0 KB"]);
  });

  it("refuses one image that is too large", () => {
    expect(find({ "big.png": noise(200001) })).toEqual([
      "the image is 200.0 KB. The budget is 200.0 KB",
    ]);
  });

  it("refuses a main page that is too large with everything it fetches", () => {
    expect(
      find(
        {
          "c.css": encode("@font-face{src:url(/fonts/a.woff2)}"),
          "fonts/a.woff2": noise(900),
        },
        '<link rel="stylesheet" href="/c.css">',
        { mainPageTotal: 1000 },
      )[0],
    ).toMatch(/^the main page with everything it fetches is 1\.\d KB/);
  });
});

describe("htmlFindings", () => {
  it("refuses HTML that does not validate", () => {
    const site = siteOf({
      "index.html": page("/", "", "<p><div>a block in a paragraph</div></p>"),
    });
    expect(htmlFindings(site).length).toBeGreaterThan(0);
  });
});

describe("checks/budgets.json", () => {
  it("holds the limits of the spec", () => {
    expect(readBudgets()).toMatchObject(budgets);
  });
});
