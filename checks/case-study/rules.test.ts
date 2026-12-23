import { describe, expect, it } from "vitest";
import { diagram, kite, probe, prose, study } from "./fixtures.ts";
import {
  checkCaseStudy,
  diagramText,
  rules,
  skeleton,
  wordCount,
  type CaseStudySource,
} from "./rules.ts";

/** What the checks say about a Case Study, one line per finding. */
function check(source: CaseStudySource): string[] {
  return checkCaseStudy(source, [probe, kite]).map(
    (finding) => `${finding.message} [${finding.rule}]`,
  );
}

const noMetric = (quantity: string, what = "the Case Study") =>
  `${what} has the quantity "${quantity}", which is in no metric of an Achievement of the Project "probe" [numbers]`;

/** Every failing fixture, and exactly what the checks say about it. */
const failing: Record<string, { source: CaseStudySource; says: string[] }> = {
  "project/unknown": {
    source: { ...study(), id: "moon" },
    says: ['"moon" is not a Project [project]'],
  },
  "file/unknown-component": {
    source: study({ extra: "<Chart />" }),
    says: [
      'the Agent Surface cannot write the line "<Chart />" as Markdown. Teach caseStudyMarkdown in src/lib/agent-surface/llms.ts how [file]',
    ],
  },
  "numbers/prose": {
    source: study({
      extra:
        "It took 12 weeks and 12 people. Readings doubled to 80%, then fell by half in 2026-03.",
    }),
    says: [
      noMetric("12"),
      noMetric("doubled"),
      noMetric("80%"),
      noMetric("2026-03"),
    ],
  },
  "numbers/another-project": {
    source: study({ extra: "The kite flew 70 metres up." }),
    says: [noMetric("70")],
  },
  "numbers/heading-caption-and-label": {
    source: study({
      extra: [
        "### The 5 probes",
        "",
        '<Figure caption="All 6 queues.">',
        '  <Flow role="img" aria-label="There are 7 dashboards." />',
        "</Figure>",
      ].join("\n"),
    }),
    says: [noMetric("5"), noMetric("7"), noMetric("6")],
  },
  "numbers/diagram": {
    source: study({
      diagrams: [
        {
          file: "diagrams/probe.svg",
          svg: '<svg viewBox="0 0 640 120" aria-label="A dozen queues"><text x="76" y="65">9 probes</text></svg>',
        },
      ],
    }),
    says: [
      noMetric("dozen", "the diagram diagrams/probe.svg"),
      noMetric("9", "the diagram diagrams/probe.svg"),
    ],
  },
  "headings/missing": {
    source: study({
      headings: skeleton.filter((heading) => heading !== "Constraints"),
      words: 110,
    }),
    says: [
      "the sections must be, in order: Context, The problem, My role, Constraints, Decisions, Outcome, What I would do differently. The file has: Context, The problem, My role, Decisions, Outcome, What I would do differently [headings]",
    ],
  },
  "headings/extra-and-out-of-order": {
    source: study({
      headings: ["The problem", "Context", ...skeleton.slice(2), "Thanks"],
      words: 90,
    }),
    says: [
      "the sections must be, in order: Context, The problem, My role, Constraints, Decisions, Outcome, What I would do differently. The file has: The problem, Context, My role, Constraints, Decisions, Outcome, What I would do differently, Thanks [headings]",
    ],
  },
  "length/short": {
    source: study({ words: 40 }),
    says: [
      "the Case Study is 304 words long. It must be 600 to 900 words [length]",
    ],
  },
  "length/long": {
    source: study({ words: 140 }),
    says: [
      "the Case Study is 1004 words long. It must be 600 to 900 words [length]",
    ],
  },
  "figure/none": {
    source: study({ withFigure: false, diagrams: [] }),
    says: [
      "the Case Study has no Figure. It needs at least one diagram [figure]",
    ],
  },
};

describe("checkCaseStudy", () => {
  it("passes a Case Study to the skeleton whose quantities are metrics", () => {
    const source = study({
      extra:
        "Readings went from 3 to 40 a minute in 2026, and half came at night. Two people did it.",
    });
    expect(check(source)).toEqual([]);
  });

  it.each(Object.entries(failing))("fails %s", (_, { source, says }) => {
    expect(check(source)).toEqual(says);
  });

  it.each(Object.keys(failing))(
    "%s fails for the rule its name gives, and no other",
    (name) => {
      const rule = name.split("/")[0];
      for (const line of failing[name]?.says ?? []) {
        expect(line.endsWith(`[${rule}]`)).toBe(true);
      }
    },
  );

  it("has a failing fixture for every rule", () => {
    const covered = new Set(
      Object.keys(failing).map((name) => name.split("/")[0]),
    );
    expect([...covered].sort()).toEqual([...rules].sort());
  });

  it("does not read a code block", () => {
    const source = study({
      extra: ["```text", "retries: 5", "```", "", "~~~", "80%", "~~~"].join(
        "\n",
      ),
    });
    expect(check(source)).toEqual([]);
  });

  it("does not read the address of a link", () => {
    const source = study({
      extra: "See [the live product](https://probe.example/v2/).",
    });
    expect(check(source)).toEqual([]);
  });

  it("keeps a year only when it stands alone as four digits", () => {
    const source = study({
      extra: "In 1999 and 2026, but not 2026-11 or 3000.",
    });
    expect(check(source)).toEqual([noMetric("2026-11"), noMetric("3000")]);
  });

  it("says a quantity once, however often it is written", () => {
    const source = study({ extra: "It was 8 then 8 then 8 again." });
    expect(check(source)).toEqual([noMetric("8")]);
  });

  it("allows 600 words and 900 words, and neither 599 nor 901", () => {
    const count = (extra: string) => {
      const source = study({ extra });
      return { source, words: wordCount(source) };
    };
    const base = count("").words;
    const at = (words: number) => study({ extra: prose(words - base) });
    expect(wordCount(at(900))).toBe(900);
    expect(check(at(900))).toEqual([]);
    expect(check(at(901))).toEqual([
      "the Case Study is 901 words long. It must be 600 to 900 words [length]",
    ]);
    const short = study({ words: 80 });
    const least = study({
      words: 80,
      extra: prose(600 - wordCount(short)),
    });
    expect(wordCount(least)).toBe(600);
    expect(check(least)).toEqual([]);
    const under = study({ words: 80, extra: prose(599 - wordCount(short)) });
    expect(check(under)).toEqual([
      "the Case Study is 599 words long. It must be 600 to 900 words [length]",
    ]);
  });
});

describe("wordCount", () => {
  it("counts the headings, the prose, the label and the caption", () => {
    const source: CaseStudySource = {
      id: "probe",
      body: [
        "## Context",
        "",
        "One two, three: [four](https://probe.example/five/).",
        "",
        '<Figure caption="Six seven.">',
        '  <Flow role="img" aria-label="Eight nine ten." />',
        "</Figure>",
        "",
        "- eleven",
        "",
        "```text",
        "not counted",
        "```",
      ].join("\n"),
      diagrams: [],
    };
    expect(wordCount(source)).toBe(11);
  });
});

describe("diagramText", () => {
  it("is the text and the labels of a diagram, and none of its numbers", () => {
    expect(diagramText(diagram.svg)).not.toMatch(/[0-9]/);
    expect(diagramText(diagram.svg)).toContain("Probe");
    expect(
      diagramText(
        '<svg aria-label="A label"><title>A title</title><style>.a{stroke-width:2}</style><!-- 4 --><text x="1">Some text</text></svg>',
      ),
    ).toMatch(/^A label\s+A title\s+Some text\s*$/);
  });
});
