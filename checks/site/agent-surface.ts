// The Agent Surface gates and the scan of the built output (docs/SPEC.md
// sections 4, 7 and 14). Like the other rules of the site check, each is a
// pure function of the built site, and here also of Career Data.
//
// The honesty rule is checked in both directions:
//
//   pages to files   every Achievement sentence, and every Case Study in
//                    full, is in /llms-full.txt
//   files to pages   every statement of /llms-full.txt and every value of
//                    /resume.json is something a page shows a visitor
//
// "A page shows it" means: it is the text of one element of a built page,
// or the label of one, or a run of the parts of one that commas separate
// ("Faketown, Nowhereland" out of "Faketown, Nowhereland, On-site"). A
// "Label: value" statement passes when a page shows the label and the
// value. An address passes when a page links it or the build holds it.

import type { CareerData } from "../../src/lib/career-data/load.ts";
import { jsonResumeErrors } from "../../src/lib/agent-surface/json-resume-schema.ts";
import { formatPeriod } from "../../src/lib/site/view.ts";
import {
  llmsFullPath,
  llmsPath,
  resumeJsonPath,
} from "../../src/site/config.ts";
import {
  addressOf,
  elementsOf,
  fileAt,
  type Element,
  type Finding,
  type Site,
} from "./rules.ts";

/** What the built site is compared with. */
export interface Source {
  data: CareerData;
  /** The Project identifier of every file in data/case-studies/. */
  caseStudies: string[];
}

const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

/** The file an address of the site is served from: "/a.txt" is "a.txt". */
const fileOf = (path: string) => path.replace(/^\//, "");

/**
 * Text as it is compared: one space wherever there is white space, and the
 * quotes, dashes and dots that Markdown rendering makes typographic taken
 * back to the plain ones.
 */
export function plain(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]|-{2,3}/g, "-")
    .replaceAll("\u2026", "...")
    .replace(/\s+/g, " ")
    .trim();
}

/** What the pages of a built site show a visitor. */
export interface Shown {
  /** The text of every element, and every label and text alternative. */
  texts: Set<string>;
  /** Every address a page links, and the address of every file. */
  addresses: Set<string>;
}

// Not one thing a visitor reads: what is never shown, and the containers,
// whose text is that of everything inside them run together.
const unseen = [
  "html",
  "head",
  "body",
  "title",
  "script",
  "style",
  "meta",
  "header",
  "main",
  "footer",
  "nav",
  "section",
  "article",
  "aside",
  "div",
  "ul",
  "ol",
  "dl",
  "details",
  "figure",
  "svg",
];

const pagesOf = (site: Site) =>
  [...site]
    .filter(([file]) => file.endsWith(".html"))
    .map(([file, bytes]) => ({ file, elements: elementsOf(decode(bytes)) }));

export function shownOn(site: Site, siteUrl: string): Shown {
  const texts = new Set<string>();
  const addresses = new Set<string>();
  for (const file of site.keys()) {
    addresses.add(new URL(addressOf(file), siteUrl).href);
  }
  for (const { file, elements } of pagesOf(site)) {
    const base = new URL(addressOf(file), siteUrl);
    for (const element of elements) {
      const { attributes } = element;
      if (!unseen.includes(element.name)) texts.add(plain(element.text));
      for (const name of ["aria-label", "alt"]) {
        const value = attributes[name];
        if (value !== undefined) texts.add(plain(value));
      }
      if (
        attributes.href !== undefined &&
        URL.canParse(attributes.href, base)
      ) {
        addresses.add(new URL(attributes.href, base).href);
      }
    }
  }
  texts.delete("");
  return { texts, addresses };
}

/** The parts of a text that commas separate. */
const parts = (text: string) => text.split(", ");

/** Whether a page shows the text, whole or as a run of parts of an element. */
export function shows(shown: Shown, text: string): boolean {
  const wanted = plain(text);
  if (shown.texts.has(wanted)) return true;
  for (const candidate of shown.texts) {
    if (`, ${candidate}, `.includes(`, ${wanted}, `)) return true;
  }
  return false;
}

/**
 * Whether a page shows a statement: the whole of it, or its label and its
 * value, where a value may also be a list of things each shown.
 */
export function showsStatement(shown: Shown, statement: string): boolean {
  if (shows(shown, statement)) return true;
  const colon = statement.indexOf(": ");
  if (colon === -1) return false;
  const label = statement.slice(0, colon);
  const value = statement.slice(colon + 2);
  return (
    shows(shown, label) &&
    (shows(shown, value) || parts(value).every((part) => shows(shown, part)))
  );
}

export interface Statement {
  text: string;
  /** The addresses of the links in it. */
  links: string[];
}

/**
 * The statements of a Markdown document: each heading, each list item and
 * each paragraph, as plain text, with the addresses its links name.
 */
export function statementsOf(markdown: string): Statement[] {
  const statements: Statement[] = [];
  const add = (raw: string) => {
    const links: string[] = [];
    const text = raw
      .replace(/\[([^\]]*)\]\(([^)\s]*)\)/g, (_, label: string, to: string) => {
        links.push(to);
        return label;
      })
      .replace(/(\*\*|__|`)(.+?)\1/g, "$2")
      .replace(/(^|\W)([*_])(.+?)\2(?=\W|$)/g, "$1$3");
    if (plain(text) !== "") statements.push({ text: plain(text), links });
  };
  for (const block of markdown.replaceAll("\r\n", "\n").split(/\n\s*\n/)) {
    let paragraph: string[] = [];
    const flush = () => {
      if (paragraph.length > 0) add(paragraph.join(" "));
      paragraph = [];
    };
    for (const line of block.split("\n")) {
      const marked = /^\s*(#{1,6}|[-*+]|\d+\.|>)\s+(.*)$/.exec(line);
      if (marked === null) {
        paragraph.push(line);
      } else {
        flush();
        paragraph.push(marked[2] ?? "");
        if (marked[1]?.startsWith("#") === true) flush();
      }
    }
    flush();
  }
  return statements;
}

/** Everything a set of statements says, with labels and values apart too. */
function said(statements: Statement[]): Shown {
  const texts = new Set<string>();
  for (const { text } of statements) {
    texts.add(text);
    const colon = text.indexOf(": ");
    if (colon !== -1) {
      texts.add(text.slice(0, colon));
      texts.add(text.slice(colon + 2));
      for (const part of parts(text.slice(colon + 2))) texts.add(part);
    }
  }
  return { texts, addresses: new Set() };
}

/** Every Achievement sentence of Career Data. */
export function achievementSentences(data: CareerData): string[] {
  return [
    ...data.employers.flatMap((employer) =>
      employer.positions.flatMap((position) => position.achievements ?? []),
    ),
    ...data.projects.flatMap((project) => project.achievements ?? []),
  ].map((achievement) => achievement.sentence);
}

/** The JSON-LD blocks of a page, parsed. A block that is not JSON is null. */
function jsonLdOf(elements: Element[]): unknown[] {
  return elements
    .filter(
      (element) =>
        element.name === "script" &&
        element.attributes.type?.toLowerCase() === "application/ld+json",
    )
    .map((element) => {
      try {
        return JSON.parse(element.text) as unknown;
      } catch {
        return null;
      }
    });
}

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const sameSet = (a: unknown, b: string[]) =>
  Array.isArray(a) &&
  a.length === b.length &&
  b.every((item) => a.includes(item));

/** The text of the headings, paragraphs and list items inside main. */
const blockNames = /^(h[1-6]|p|li|dt|dd|figcaption)$/;

const blocksOf = (elements: Element[]) =>
  elements
    .filter(
      (element) =>
        element.inMain && !element.inSvg && blockNames.test(element.name),
    )
    .map((element) => plain(element.text))
    .filter((text) => text !== "");

const caseStudyFile = (id: string) => `case-studies/${id}/index.html`;

/** The allow policy of the repo's robots.txt, as its directives. */
export function robotsPolicy(siteUrl: string): string[] {
  return [
    "user-agent: *",
    "allow: /",
    `sitemap: ${new URL("/sitemap.xml", siteUrl).href}`,
  ];
}

/** The directives of a robots.txt: no comment, no blank line, names lowered. */
function directives(robots: string): string[] {
  return robots
    .split(/\r?\n/)
    .map((line) => line.replace(/#.*$/, "").trim())
    .filter((line) => line !== "")
    .map((line) => {
      const colon = line.indexOf(":");
      return colon === -1
        ? line
        : `${line.slice(0, colon).trim().toLowerCase()}: ${line.slice(colon + 1).trim()}`;
    });
}

/** The Agent Surface gates. */
export function agentSurfaceFindings(
  site: Site,
  source: Source,
  siteUrl: string,
): Finding[] {
  const findings: Finding[] = [];
  const add = (file: string, message: string) =>
    findings.push({ gate: "agent-surface", file, message });
  const { profile } = source.data;
  const shown = shownOn(site, siteUrl);
  const pages = new Map(
    pagesOf(site).map(({ file, elements }) => [file, elements]),
  );
  const sentences = achievementSentences(source.data);
  /** A file of the build as text, or a finding that it is missing. */
  const read = (path: string): string | undefined => {
    const bytes = site.get(fileOf(path));
    if (bytes === undefined) add(fileOf(path), "the file is not in the build");
    return bytes === undefined ? undefined : decode(bytes);
  };
  /** Whether an address is on this site and in the build. */
  const built = (address: string, base: string) => {
    if (!URL.canParse(address, base)) return false;
    const url = new URL(address, base);
    return (
      url.origin === new URL(siteUrl).origin &&
      fileAt(site, url.pathname) !== undefined
    );
  };

  // The main page: its structured data, what it advertises, and every
  // Achievement sentence, in the served HTML with no JavaScript.
  const main = pages.get("index.html");
  if (main === undefined) {
    add("index.html", "the main page is not in the build");
  } else {
    const blocks = jsonLdOf(main);
    const page = blocks.find(
      (block) => isObject(block) && block["@type"] === "ProfilePage",
    );
    const person = isObject(page) ? page.mainEntity : undefined;
    if (blocks.includes(null)) add("index.html", "a JSON-LD block is not JSON");
    if (!isObject(person) || person["@type"] !== "Person") {
      add("index.html", "the JSON-LD has no ProfilePage with a Person");
    } else {
      if (person.name !== profile.name) {
        add("index.html", "the JSON-LD name is not the Profile's");
      }
      if (person.email !== profile.contact.email) {
        add("index.html", "the JSON-LD email is not the Profile's");
      }
      if (
        !sameSet(person.sameAs, [
          profile.contact.github,
          profile.contact.linkedin,
        ])
      ) {
        add("index.html", "the JSON-LD profile URLs are not the Profile's");
      }
    }
    const texts = new Set(main.map((element) => plain(element.text)));
    for (const sentence of sentences) {
      if (!texts.has(plain(sentence))) {
        add(
          "index.html",
          `the page does not hold the Achievement "${sentence}"`,
        );
      }
    }
    const alternates = main
      .filter(
        (element) =>
          element.name === "link" &&
          (element.attributes.rel ?? "")
            .toLowerCase()
            .split(/\s+/)
            .includes("alternate"),
      )
      .map((element) => element.attributes.href ?? "");
    for (const path of [resumeJsonPath, llmsFullPath]) {
      if (!alternates.includes(path)) {
        add("index.html", `the page does not advertise ${path}`);
      }
    }
    for (const address of alternates) {
      if (!built(address, siteUrl)) {
        add("index.html", `advertises ${address}, which is not in the build`);
      }
    }
  }

  // /llms-full.txt against the pages, both ways.
  const full = read(llmsFullPath);
  const fullStatements = full === undefined ? [] : statementsOf(full);
  const fullSays = said(fullStatements);
  if (full !== undefined) {
    const file = fileOf(llmsFullPath);
    for (const sentence of sentences) {
      if (!shows(fullSays, sentence)) {
        add(file, `does not hold the Achievement "${sentence}"`);
      }
    }
    for (const statement of fullStatements) {
      if (!showsStatement(shown, statement.text)) {
        add(file, `says what no page shows: "${statement.text}"`);
      }
      for (const address of statement.links) {
        if (
          !URL.canParse(address) ||
          !shown.addresses.has(new URL(address).href)
        ) {
          add(file, `links ${address}, which no page links`);
        }
      }
    }
  }

  // Every Case Study: its page, the page's structured data, and all of the
  // page in /llms-full.txt.
  for (const id of source.caseStudies) {
    const file = caseStudyFile(id);
    const elements = pages.get(file);
    if (elements === undefined) {
      add(file, `the Case Study of ${id} has no page in the build`);
      continue;
    }
    const blocks = jsonLdOf(elements);
    const article = blocks.find(
      (block) => isObject(block) && block["@type"] === "Article",
    );
    const author = isObject(article) ? article.author : undefined;
    if (blocks.includes(null)) add(file, "a JSON-LD block is not JSON");
    if (
      !isObject(article) ||
      !isObject(author) ||
      author["@type"] !== "Person"
    ) {
      add(file, "the JSON-LD has no Article with a Person as its author");
    } else {
      if (author.name !== profile.name) {
        add(file, "the JSON-LD author is not the Profile's name");
      }
      if (
        typeof article.datePublished !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(article.datePublished)
      ) {
        add(file, "the JSON-LD has no date of first publication");
      }
    }
    if (full === undefined) continue;
    for (const block of blocksOf(elements)) {
      if (!shows(fullSays, block)) {
        add(fileOf(llmsFullPath), `does not hold "${block}" of ${file}`);
      }
    }
  }

  // /llms.txt: every link is a file of this site.
  const short = read(llmsPath);
  for (const statement of short === undefined ? [] : statementsOf(short)) {
    for (const address of statement.links) {
      if (!built(address, siteUrl)) {
        add(fileOf(llmsPath), `links ${address}, which is not in the build`);
      }
    }
  }

  // /resume.json: a valid JSON Resume that holds only what the pages show.
  const resume = read(resumeJsonPath);
  if (resume !== undefined) {
    const file = fileOf(resumeJsonPath);
    let value: unknown;
    try {
      value = JSON.parse(resume);
    } catch {
      add(file, "the file is not JSON");
    }
    for (const error of value === undefined ? [] : jsonResumeErrors(value)) {
      add(file, `not a valid JSON Resume: ${error}`);
    }
    const walk = (node: unknown, key: string, at: string) => {
      if (Array.isArray(node)) {
        node.forEach((item, index) => walk(item, key, `${at}[${index}]`));
      } else if (isObject(node)) {
        const { startDate, endDate } = node;
        const dated = typeof startDate === "string";
        if (dated) {
          // The two dates of an entry are one period, written as a page
          // writes it, so that an entry cannot borrow another's month.
          const month = /^\d{4}-\d{2}$/;
          const end = typeof endDate === "string" ? endDate : undefined;
          const period =
            month.test(startDate) && (end === undefined || month.test(end))
              ? formatPeriod(startDate, end)
              : `${startDate} to ${String(endDate)}`;
          if (![...shown.texts].some((text) => text.includes(period))) {
            add(file, `${at} holds dates that no page shows: "${period}"`);
          }
        }
        for (const [name, item] of Object.entries(node)) {
          if (dated && (name === "startDate" || name === "endDate")) continue;
          walk(item, name, at === "" ? name : `${at}.${name}`);
        }
      } else if (typeof node === "string" && key !== "$schema") {
        const ok =
          key === "startDate" || key === "endDate"
            ? false
            : key === "email"
              ? shown.addresses.has(`mailto:${node}`)
              : /^https?:\/\//.test(node)
                ? URL.canParse(node) && shown.addresses.has(new URL(node).href)
                : shows(shown, node);
        if (!ok) add(file, `${at} holds what no page shows: "${node}"`);
      } else if (typeof node !== "string" && node !== undefined) {
        add(file, `${at} is not text`);
      }
    };
    walk(value, "", "");
  }

  // robots.txt: exactly the allow policy. Cloudflare adds the training
  // block in front of it at the edge, never the repo.
  const robots = read("/robots.txt");
  if (
    robots !== undefined &&
    directives(robots).join("\n") !== robotsPolicy(siteUrl).join("\n")
  ) {
    add("robots.txt", `must hold exactly: ${robotsPolicy(siteUrl).join(", ")}`);
  }
  return findings;
}

/** The files of the build that are text, by how their names end. */
const textFile =
  /(\.(html|txt|json|xml|svg|css|js|mjs|webmanifest)|_headers)$/i;

const emailPattern = /[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+/gi;

/** The attributes whose values a visitor, or a visitor's agent, reads. */
const readAttributes = ["content", "aria-label", "alt", "title", "href"];

/** Whether a text holds something shaped like a phone number. */
export function holdsPhoneNumber(text: string): boolean {
  const undated = text.replace(/\b\d{4}-\d{2}(-\d{2})?\b/g, " ");
  // A comma or a dot ends a candidate only where it sits inside a quantity,
  // as in "2,000": a number at the end of a clause is still a number.
  const candidates = undated.match(
    /(?<!\w|\d[.,])\+?\(?\d[\d\s().-]{5,}\d(?!\w|[.,]\d)/g,
  );
  return (candidates ?? []).some(
    (candidate) => candidate.replace(/\D/g, "").length >= 7,
  );
}

/**
 * The scan of the built output for anything outside public Career Data
 * (docs/SPEC.md section 7). CI has no contact file, so it cannot look for
 * the Private Contact Details themselves. It looks for their shape: the
 * only email address anywhere in the build is the alias, and nothing in
 * the build is a phone number or dials one.
 *
 * A finding never quotes what it found: the log of a public repo is public.
 * Phone numbers are looked for in the text of each page, its structured
 * data and the attributes a reader meets, and in the text, JSON and XML
 * files. A PDF and an image are not read: the resume check guards the PDF.
 */
export function scanFindings(site: Site, source: Source): Finding[] {
  const findings: Finding[] = [];
  const add = (file: string, message: string) =>
    findings.push({ gate: "scan", file, message });
  const alias = source.data.profile.contact.email.toLowerCase();
  for (const [file, bytes] of site) {
    if (!textFile.test(file)) continue;
    const text = decode(bytes);
    const strangers = (text.match(emailPattern) ?? []).filter(
      (address) => address.toLowerCase() !== alias,
    );
    if (strangers.length > 0) {
      add(
        file,
        `holds ${strangers.length} email address(es) that are not the Public Contact Channel's alias`,
      );
    }
    if (/\b(tel|sms):/i.test(text))
      add(file, "holds a link that dials a number");
    const content = file.endsWith(".html")
      ? elementsOf(text)
          .flatMap((element) => [
            // The text of the whole page, structured data included, once.
            element.name === "html" ? element.text : "",
            ...readAttributes.flatMap((name) => element.attributes[name] ?? []),
          ])
          // Kept apart by something no number holds, so that two values
          // side by side never read as one.
          .join(" | ")
      : /\.(txt|json|xml)$/i.test(file)
        ? text
        : "";
    if (holdsPhoneNumber(content)) {
      add(file, "holds something shaped like a phone number");
    }
  }
  return findings;
}
