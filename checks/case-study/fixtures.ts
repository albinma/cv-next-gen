// The fixtures of the Case Study checks: a fake Project and fake Case
// Studies, and nothing real. The Case Studies are built here, in code,
// because a Case Study that passes is at least 600 words long: `study()`
// writes one that passes, and each failing fixture changes one thing in it.
//
// fixtures/studies/ is a small folder on disk for the part that reads
// files, and fixtures/broken/ holds a file with no front matter.

import path from "node:path";
import type { Project } from "../../src/lib/career-data/load.ts";
import { skeleton, type CaseStudySource } from "./rules.ts";

export const fixtureFolder = path.join(import.meta.dirname, "fixtures");

/** The fake Project every fixture Case Study is about. */
export const probe: Project = {
  id: "probe",
  name: "Probe",
  description: "A made-up probe on a made-up moon",
  achievements: [
    {
      id: "probe-readings",
      sentence:
        "Raised readings from 3 to 40 per minute, with about half of them at night.",
      metrics: ["3", "40 per minute", "about half"],
    },
    { id: "probe-dashboard", sentence: "Shipped the dashboard." },
  ],
};

/** A fake Project the Case Study is not about: its metrics never count. */
export const kite: Project = {
  id: "kite",
  name: "Kite",
  description: "A made-up kite",
  achievements: [
    {
      id: "kite-height",
      sentence: "Flew the kite 70 metres up.",
      metrics: ["70 metres"],
    },
  ],
};

const filler = ["the", "probe", "is", "made", "up", "and", "so", "is", "its"];

/** Made-up prose of exactly `count` words, with no quantity in it. */
export function prose(count: number): string {
  const words = Array.from(
    { length: count },
    (_, index) => filler[index % filler.length],
  );
  return `${words.join(" ")}.`;
}

export const figure = `<Figure caption="How a reading travels.">
  <Flow
    role="img"
    aria-label="A probe sends readings to a queue."
  />
</Figure>`;

export const diagram = {
  file: "diagrams/probe.svg",
  svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 120" width="640" height="120"><rect x="1" y="35" width="150" height="50" /><text x="76" y="65">Probe</text><text x="320" y="65">Queue</text></svg>',
};

export interface StudyOptions {
  /** The sections, in order. The skeleton by default. */
  headings?: string[];
  /** The words of prose under each heading. */
  words?: number;
  /** Written under the first heading, after its prose. */
  extra?: string;
  /** Whether the Case Study has its Figure. */
  withFigure?: boolean;
  diagrams?: CaseStudySource["diagrams"];
}

/** A fake Case Study of the Probe. With no option, one that passes. */
export function study(options: StudyOptions = {}): CaseStudySource {
  const {
    headings = skeleton,
    words = 95,
    extra = "",
    withFigure = true,
    diagrams = [diagram],
  } = options;
  const sections = headings.map((heading, index) =>
    [
      `## ${heading}`,
      prose(words),
      ...(index === 0 && extra !== "" ? [extra] : []),
      ...(index === 0 && withFigure ? [figure] : []),
    ].join("\n\n"),
  );
  return {
    id: "probe",
    body: [
      'import Figure from "../../src/site/components/Figure.astro";',
      'import Flow from "./diagrams/probe.svg";',
      "",
      "{/* A fixture Case Study: made up. */}",
      "",
      sections.join("\n\n"),
      "",
    ].join("\n"),
    diagrams,
  };
}
