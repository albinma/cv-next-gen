// The rules of the site build gates (docs/SPEC.md section 14). Each rule is
// a pure function of the built site, held as a map from a file's path
// within the build output (index.html, _astro/x.css) to its bytes, so that
// a unit test can give it a site of two lines.

import { gzipSync } from "node:zlib";
import { parse } from "parse5";

export type Gate =
  | "inline"
  | "origins"
  | "images"
  | "fonts"
  | "pages"
  | "links"
  | "budgets"
  | "html"
  | "agent-surface"
  | "scan";

export interface Finding {
  gate: Gate;
  /** The file of the build output, or none for a finding about all of it. */
  file?: string;
  message: string;
}

/** The built site: every file by its path, with "/" between the parts. */
export type Site = Map<string, Uint8Array>;

export interface Budgets {
  scriptPerPage: number;
  cssPerPage: number;
  fontsTotal: number;
  image: number;
  mainPageTotal: number;
}

/** One element of a parsed page. */
export interface Element {
  name: string;
  attributes: Record<string, string>;
  /** The text directly and indirectly inside the element. */
  text: string;
  /** Whether the element sits inside an svg element. */
  inSvg: boolean;
  /** Whether the element sits inside the main element. */
  inMain: boolean;
}

interface Node {
  nodeName: string;
  tagName?: string;
  value?: string;
  attrs?: { name: string; value: string }[];
  childNodes?: Node[];
  content?: Node;
}

const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

const textOf = (node: Node): string =>
  node.nodeName === "#text"
    ? (node.value ?? "")
    : (node.childNodes ?? []).map(textOf).join("");

/** Every element of an HTML document, in document order. */
export function elementsOf(html: string): Element[] {
  const elements: Element[] = [];
  const walk = (node: Node, inSvg: boolean, inMain: boolean) => {
    if (node.tagName !== undefined) {
      elements.push({
        name: node.tagName,
        attributes: Object.fromEntries(
          (node.attrs ?? []).map((attribute) => [
            attribute.name,
            attribute.value,
          ]),
        ),
        text: textOf(node),
        inSvg,
        inMain,
      });
    }
    const svg = inSvg || node.tagName === "svg";
    const main = inMain || node.tagName === "main";
    for (const child of node.childNodes ?? []) walk(child, svg, main);
    if (node.content !== undefined) walk(node.content, svg, main);
  };
  walk(parse(html) as unknown as Node, false, false);
  return elements;
}

const isHtml = (file: string) => file.endsWith(".html");
const isCss = (file: string) => file.endsWith(".css");

/** The pages of a site, parsed. */
function pagesOf(site: Site): { file: string; elements: Element[] }[] {
  return [...site]
    .filter(([file]) => isHtml(file))
    .map(([file, bytes]) => ({ file, elements: elementsOf(text(bytes)) }));
}

/** The words of a rel attribute. */
const rels = (element: Element) =>
  (element.attributes.rel ?? "").toLowerCase().split(/\s+/);

/** The addresses in a srcset attribute. */
const srcset = (value: string | undefined) =>
  (value ?? "")
    .split(",")
    .map((candidate) => candidate.trim().split(/\s+/)[0] ?? "")
    .filter((address) => address !== "");

/** The addresses a stylesheet makes the browser fetch. */
export function cssAddresses(css: string): string[] {
  const addresses: string[] = [];
  const pattern =
    /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)|@import\s+(?:"([^"]*)"|'([^']*)')/gi;
  for (const match of css.matchAll(pattern)) {
    addresses.push(match.slice(1).find((group) => group !== undefined) ?? "");
  }
  return addresses;
}

/** A link element whose address the browser fetches by itself. */
const fetchedRels = [
  "stylesheet",
  "icon",
  "apple-touch-icon",
  "manifest",
  "preload",
  "modulepreload",
  "prefetch",
  "preconnect",
  "dns-prefetch",
];

/** What kind of thing an address a page fetches is. */
type Kind = "script" | "style" | "image" | "other";

/** Every address a page makes the browser fetch without a click. */
export function fetchedBy(
  elements: Element[],
): { address: string; kind: Kind }[] {
  const fetched: { address: string; kind: Kind }[] = [];
  const add = (address: string | undefined, kind: Kind) => {
    if (address !== undefined && address !== "")
      fetched.push({ address, kind });
  };
  for (const element of elements) {
    const { attributes } = element;
    switch (element.name) {
      case "script":
        add(attributes.src, "script");
        break;
      case "link":
        if (rels(element).some((rel) => fetchedRels.includes(rel))) {
          const kind = rels(element).includes("stylesheet")
            ? "style"
            : rels(element).includes("modulepreload")
              ? "script"
              : rels(element).includes("icon")
                ? "image"
                : "other";
          add(attributes.href, kind);
        }
        break;
      case "img":
      case "source":
        add(attributes.src, "image");
        for (const address of srcset(attributes.srcset)) add(address, "image");
        break;
      case "video":
        add(attributes.poster, "image");
        add(attributes.src, "other");
        break;
      case "audio":
      case "iframe":
      case "embed":
      case "track":
        add(attributes.src, "other");
        break;
      case "object":
        add(attributes.data, "other");
        break;
      case "use":
      case "image":
        add(attributes.href ?? attributes["xlink:href"], "image");
        break;
    }
  }
  return fetched;
}

/**
 * Nothing is inline: no script without src that is not JSON-LD, no style
 * element, no style attribute, and no data: URI in HTML or CSS.
 */
export function inlineFindings(site: Site): Finding[] {
  const findings: Finding[] = [];
  const add = (file: string, message: string) =>
    findings.push({ gate: "inline", file, message });
  for (const { file, elements } of pagesOf(site)) {
    for (const element of elements) {
      const { attributes } = element;
      if (
        element.name === "script" &&
        attributes.src === undefined &&
        attributes.type?.toLowerCase() !== "application/ld+json"
      ) {
        add(file, "an inline script");
      }
      // A style element inside an svg is as inline as one outside it.
      if (element.name === "style") add(file, "a style element");
      if ("style" in attributes) {
        add(file, `a style attribute on <${element.name}>`);
      }
      for (const [name, value] of Object.entries(attributes)) {
        if (
          /^\s*data:/i.test(value) ||
          /,\s*data:/i.test(name === "srcset" ? value : "")
        ) {
          add(file, `a data: URI in ${name} on <${element.name}>`);
        }
      }
    }
  }
  for (const [file, bytes] of site) {
    if (!isCss(file)) continue;
    if (cssAddresses(text(bytes)).some((address) => /^data:/i.test(address))) {
      add(file, "a data: URI");
    }
  }
  return findings;
}

/** Whether an address leaves the site: it names a scheme or a host. */
const isAbsolute = (address: string) =>
  /^([a-z][a-z0-9+.-]*:|\/\/)/i.test(address);

/** A visit makes zero requests to any other origin. */
export function originFindings(site: Site): Finding[] {
  const findings: Finding[] = [];
  const add = (file: string, address: string) =>
    findings.push({
      gate: "origins",
      file,
      message: `fetches from another origin: ${address}`,
    });
  for (const { file, elements } of pagesOf(site)) {
    for (const { address } of fetchedBy(elements)) {
      if (isAbsolute(address) && !/^data:/i.test(address)) add(file, address);
    }
  }
  for (const [file, bytes] of site) {
    if (!isCss(file)) continue;
    for (const address of cssAddresses(text(bytes))) {
      if (isAbsolute(address) && !/^data:/i.test(address)) add(file, address);
    }
  }
  return findings;
}

/** Every image says how large it is, so nothing moves when it loads. */
export function imageFindings(site: Site): Finding[] {
  const findings: Finding[] = [];
  for (const { file, elements } of pagesOf(site)) {
    for (const element of elements) {
      const { attributes } = element;
      const sized = "width" in attributes && "height" in attributes;
      if (element.name === "img" && !sized) {
        findings.push({
          gate: "images",
          file,
          message: `an img without width and height: ${attributes.src ?? ""}`,
        });
      }
      if (element.name === "svg" && !element.inSvg && !sized) {
        findings.push({
          gate: "images",
          file,
          message: "an svg without width and height",
        });
      }
    }
  }
  return findings;
}

/** No desktop font file reaches the build output. */
export function fontFindings(site: Site): Finding[] {
  return [...site.keys()]
    .filter((file) => /\.(ttf|otf)$/i.test(file))
    .map((file) => ({
      gate: "fonts",
      file,
      message: "a desktop font file is in the build output",
    }));
}

/** The file of the build output an address on this site names, if any. */
export function fileAt(site: Site, pathname: string): string | undefined {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return undefined;
  }
  const file = decoded.replace(/^\//, "");
  if (file === "" || file.endsWith("/")) {
    return site.has(`${file}index.html`) ? `${file}index.html` : undefined;
  }
  return site.has(file) ? file : undefined;
}

/** The address a page of the build output is served at. */
export function addressOf(file: string): string {
  return `/${file.replace(/(^|\/)index\.html$/, "$1")}`;
}

/** The meta element's content, by its name or property. */
function meta(elements: Element[], key: string): string | undefined {
  return elements.find(
    (element) =>
      element.name === "meta" &&
      (element.attributes.name === key || element.attributes.property === key),
  )?.attributes.content;
}

/** The page that answers an address that does not exist. It has no address. */
const notFoundPage = "404.html";

/**
 * Every page has its own title, a description, a preview image that is in
 * the build, and a canonical link on its own apex address.
 */
export function pageFindings(site: Site, siteUrl: string): Finding[] {
  const findings: Finding[] = [];
  const titles = new Map<string, string>();
  for (const { file, elements } of pagesOf(site)) {
    const add = (message: string) =>
      findings.push({ gate: "pages", file, message });
    const title = elements
      .find((element) => element.name === "title")
      ?.text.trim();
    if (title === undefined || title === "") {
      add("the page has no title");
    } else if (titles.has(title)) {
      add(`the page has the same title as ${titles.get(title)}`);
    } else {
      titles.set(title, file);
    }
    if ((meta(elements, "description") ?? "").trim() === "") {
      add("the page has no description");
    }
    const preview = meta(elements, "og:image");
    if (preview === undefined) {
      add("the page has no preview image");
    } else if (!preview.startsWith(`${siteUrl}/`)) {
      add(`the preview image is not on ${siteUrl}: ${preview}`);
    } else if (fileAt(site, new URL(preview).pathname) === undefined) {
      add(`the preview image is not in the build: ${preview}`);
    }
    const canonical = elements.find(
      (element) =>
        element.name === "link" && rels(element).includes("canonical"),
    )?.attributes.href;
    if (file === notFoundPage) continue;
    const expected = `${siteUrl}${addressOf(file)}`;
    if (canonical !== expected) {
      add(
        `the canonical link must be ${expected}, and is ${canonical ?? "missing"}`,
      );
    }
  }
  return findings;
}

/**
 * Every internal link, and every address a page fetches, resolves to a
 * file of the build, and every anchor to an identifier on its page.
 */
export function linkFindings(site: Site, siteUrl: string): Finding[] {
  const findings: Finding[] = [];
  const pages = pagesOf(site);
  const ids = new Map(
    pages.map(({ file, elements }) => [
      file,
      new Set(elements.flatMap((element) => element.attributes.id ?? [])),
    ]),
  );
  for (const { file, elements } of pages) {
    const base = new URL(addressOf(file), siteUrl);
    const addresses = [
      ...elements
        .filter((element) => element.name === "a" || element.name === "area")
        .flatMap((element) => element.attributes.href ?? []),
      ...fetchedBy(elements).map((fetched) => fetched.address),
    ];
    for (const address of new Set(addresses)) {
      let url: URL;
      try {
        url = new URL(address, base);
      } catch {
        findings.push({
          gate: "links",
          file,
          message: `not an address: ${address}`,
        });
        continue;
      }
      if (url.origin !== base.origin) continue;
      const target = fileAt(site, url.pathname);
      if (target === undefined) {
        findings.push({
          gate: "links",
          file,
          message: `links ${address}, which is not in the build`,
        });
        continue;
      }
      const anchor = decodeURIComponent(url.hash.slice(1));
      // "#top" and "#" are the top of the page, by the HTML standard.
      if (anchor === "" || anchor.toLowerCase() === "top") continue;
      if (ids.get(target)?.has(anchor) !== true) {
        findings.push({
          gate: "links",
          file,
          message: `links ${address}, but ${target} has no element with the identifier "${anchor}"`,
        });
      }
    }
  }
  return findings;
}

/** A size as the budgets count it: text compressed, everything else whole. */
export function budgetSize(file: string, bytes: Uint8Array): number {
  return /\.(html|css|js|mjs|svg|json|txt|xml)$/i.test(file)
    ? gzipSync(bytes, { level: 9 }).length
    : bytes.length;
}

const kilobytes = (bytes: number) => `${(bytes / 1000).toFixed(1)} KB`;

/** The byte budgets, enforced from the budget file. */
export function budgetFindings(
  site: Site,
  budgets: Budgets,
  siteUrl: string,
): Finding[] {
  const findings: Finding[] = [];
  const over = (file: string, what: string, size: number, limit: number) => {
    if (size > limit) {
      findings.push({
        gate: "budgets",
        file,
        message: `${what} is ${kilobytes(size)}. The budget is ${kilobytes(limit)}`,
      });
    }
  };
  const sizeOf = (file: string) =>
    budgetSize(file, site.get(file) ?? new Uint8Array());

  for (const { file, elements } of pagesOf(site)) {
    const base = new URL(addressOf(file), siteUrl);
    const local = (address: string) => {
      const url = new URL(address, base);
      return url.origin === base.origin
        ? fileAt(site, url.pathname)
        : undefined;
    };
    const fetched = fetchedBy(elements).flatMap(({ address, kind }) => {
      const target = local(address);
      return target === undefined ? [] : [{ file: target, kind }];
    });
    const unique = (kind: Kind) => [
      ...new Set(
        fetched.filter((item) => item.kind === kind).map((item) => item.file),
      ),
    ];
    const total = (files: string[]) =>
      files.reduce((sum, item) => sum + sizeOf(item), 0);
    const styles = unique("style");
    over(
      file,
      "the client JavaScript of the page",
      total(unique("script")),
      budgets.scriptPerPage,
    );
    over(file, "the CSS of the page", total(styles), budgets.cssPerPage);
    if (file === "index.html") {
      // What the stylesheets of the page fetch in turn: fonts and images.
      const fromCss = styles.flatMap((style) => {
        const styleBase = new URL(`/${style}`, siteUrl);
        return cssAddresses(text(site.get(style) ?? new Uint8Array())).flatMap(
          (address) => {
            const url = new URL(address, styleBase);
            return url.origin === styleBase.origin
              ? (fileAt(site, url.pathname) ?? [])
              : [];
          },
        );
      });
      const everything = new Set([
        file,
        ...fetched.map((item) => item.file),
        ...fromCss,
      ]);
      over(
        file,
        "the main page with everything it fetches",
        total([...everything]),
        budgets.mainPageTotal,
      );
    }
  }

  const fonts = [...site.keys()].filter((file) => /\.woff2$/i.test(file));
  over(
    fonts.join(", "),
    "the fonts together",
    fonts.reduce((sum, file) => sum + (site.get(file)?.length ?? 0), 0),
    budgets.fontsTotal,
  );
  for (const [file, bytes] of site) {
    if (/\.(png|jpe?g|webp|avif|gif|svg|ico)$/i.test(file)) {
      over(file, "the image", budgetSize(file, bytes), budgets.image);
    }
  }
  return findings;
}
