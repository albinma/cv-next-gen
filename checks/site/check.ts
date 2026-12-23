// The site build gates: `pnpm site:check`. They run inside the aggregate
// check (docs/SPEC.md section 14). The command builds the site, then reads
// the build output and nothing else:
//
//   inline    no inline script or style, no style attribute, no data: URI
//   origins   nothing is fetched from another origin
//   images    every image has explicit dimensions
//   fonts     no desktop font file is in the output
//   pages     every page has a title, a description, a preview image and
//             a canonical link
//   links     internal links and anchors resolve
//   budgets   the byte budgets of checks/budgets.json
//   html      the HTML validates
//   agent-surface
//             /resume.json is a valid JSON Resume, the JSON-LD names the
//             owner, /llms-full.txt and the pages say the same, the links
//             of /llms.txt resolve, robots.txt is the allow policy
//   scan      nothing in the output is outside public Career Data
//
// The last two also read Career Data and the names of the Case Study
// files, which is what they compare the build with.
//
// Not here yet: the derived WOFF2 files and the character list arrive with
// the font script.

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { HtmlValidate } from "html-validate";
import { dataFolder, loadCareerData } from "../../src/lib/career-data/load.ts";
import { root } from "../../src/lib/resume/render.ts";
import { buildSite, readBuild } from "../../src/lib/site/build.ts";
import { siteUrl } from "../../src/site/config.ts";
import {
  agentSurfaceFindings,
  scanFindings,
  type Source,
} from "./agent-surface.ts";
import {
  budgetFindings,
  fontFindings,
  imageFindings,
  inlineFindings,
  linkFindings,
  originFindings,
  pageFindings,
  type Budgets,
  type Finding,
  type Site,
} from "./rules.ts";

/** The budget file. */
export const budgetFile = path.join(root, "checks", "budgets.json");

export function readBudgets(file: string = budgetFile): Budgets {
  const budgets = JSON.parse(fs.readFileSync(file, "utf8")) as Record<
    string,
    unknown
  >;
  const names = [
    "scriptPerPage",
    "cssPerPage",
    "fontsTotal",
    "image",
    "mainPageTotal",
  ] as const;
  for (const name of names) {
    if (typeof budgets[name] !== "number") {
      throw new Error(`The budget file has no number "${name}"`);
    }
  }
  return budgets as unknown as Budgets;
}

/** Career Data, and the Project of every file in data/case-studies/. */
export function readSource(folder: string = dataFolder): Source {
  return {
    data: loadCareerData(path.join(folder, "career")),
    caseStudies: fs
      .readdirSync(path.join(folder, "case-studies"))
      .filter((name) => name.endsWith(".mdx"))
      .map((name) => path.basename(name, ".mdx"))
      .sort(),
  };
}

/** The HTML validates against the standard. */
export function htmlFindings(site: Site): Finding[] {
  const validator = new HtmlValidate({
    root: true,
    extends: ["html-validate:standard"],
  });
  const findings: Finding[] = [];
  for (const [file, bytes] of site) {
    if (!file.endsWith(".html")) continue;
    const report = validator.validateStringSync(
      new TextDecoder().decode(bytes),
      file,
    );
    for (const result of report.results) {
      for (const message of result.messages) {
        findings.push({
          gate: "html",
          file,
          message: `${message.message} (${message.ruleId}, line ${message.line})`,
        });
      }
    }
  }
  return findings;
}

/**
 * Everything the gates find wrong with a built site. The Agent Surface
 * gates and the scan run when the site is given what to compare it with.
 */
export function checkSite(
  site: Site,
  budgets: Budgets,
  address: string = siteUrl,
  source?: Source,
): Finding[] {
  return [
    ...inlineFindings(site),
    ...originFindings(site),
    ...imageFindings(site),
    ...fontFindings(site),
    ...pageFindings(site, address),
    ...linkFindings(site, address),
    ...budgetFindings(site, budgets, address),
    ...htmlFindings(site),
    ...(source === undefined
      ? []
      : [
          ...agentSurfaceFindings(site, source, address),
          ...scanFindings(site, source),
        ]),
  ];
}

if (import.meta.main) {
  process.chdir(root);
  buildSite();
  const findings = checkSite(readBuild(), readBudgets(), siteUrl, readSource());
  if (findings.length > 0) {
    console.error("The built site does not pass its gates:");
    for (const finding of findings) {
      const file = finding.file === undefined ? "" : `${finding.file}: `;
      console.error(`  ${file}${finding.message} [${finding.gate}]`);
    }
    process.exit(1);
  }
  console.log("The built site passes its gates");
}
