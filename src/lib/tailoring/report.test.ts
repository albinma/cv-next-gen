import { describe, expect, it } from "vitest";
import {
  fixtureCareer,
  fixtureFile,
  fixtureMonth,
} from "../../../checks/tailoring/fixtures.ts";
import { loadCareerData, type Position } from "../career-data/load.ts";
import { readTailoring, type TailoringFile } from "./read.ts";
import { gaps, reviewReport } from "./report.ts";

const data = loadCareerData(fixtureCareer);

function fixture(name: string): TailoringFile {
  const { tailoring } = readTailoring(fixtureFile(name));
  if (tailoring === undefined) throw new Error(`${name} cannot be read`);
  return tailoring;
}

const report = (name: string, hasLetter: boolean) =>
  reviewReport({
    data,
    file: fixture(name),
    month: fixtureMonth,
    written: hasLetter
      ? ["resume.pdf", "cover-letter.pdf", "review.md"]
      : ["resume.pdf", "review.md"],
    hasLetter,
  });

describe("reviewReport", () => {
  it("is exactly this for the Tailoring that uses everything", () => {
    expect(report("clean/full", true)).toBe(
      [
        "# Review report",
        "",
        "Read every Rewording beside its canonical sentence before approving. The check cannot tell whether a Rewording kept the meaning. That is yours to judge.",
        "",
        "## The check",
        "",
        "The Tailoring passes the check, run for the month 2025-06.",
        "",
        "## Summary",
        "",
        "- Canonical: A made-up engineer who builds AI tools, and whose record only the Tailoring check reads.",
        "- Reworded: Engineer with 9+ years of work in Rust and SQL, and I've built AI tools since I was an Intern. As Lead I made builds 30% faster for 4 teams at New Co, and I'm still at it. Given the choice I'd do it again, and I'll say so.",
        "",
        "## Rewordings",
        "",
        "4 of the 4 Achievements on the resume are reworded. The others show their canonical sentence.",
        "",
        "### Lead, New Co",
        "",
        "- `work-project-services`",
        "  - Canonical: Moved 9 services to one database.",
        "  - Reworded: For Work Project, moved 9 services to one database on K8s.",
        "- `new-lead-builds`",
        "  - Canonical: Cut build time by 30% for 4 teams.",
        "  - Reworded: Made builds 30% faster for 4 teams at New Co, with Rust and Structured Query Language.",
        "",
        "### Engineer, New Co",
        "",
        "- `new-engineer-billing`",
        "  - Canonical: Rewrote the billing service in Rust with the Payments group.",
        "  - Reworded: Rebuilt the billing service of New Co in Rust, with the Payments group.",
        "",
        "### Side Project (Projects section)",
        "",
        "- `side-project-game`",
        "  - Canonical: Wrote a game nobody played.",
        "  - Reworded: Wrote a game in Go.",
        "",
        "## Omitted Positions",
        "",
        "- Contractor, Old Co, 2015-01 to 2016-12 (`old-contractor`)",
        "",
        "## Gaps over 6 months",
        "",
        "- 2013-09 to 2017-12: 52 months with no Position on the resume. An omitted Position covers part of it.",
        "",
        "## Cover Letter",
        "",
        "Rendered from the text of the Tailoring. Only its numbers are checked: read it for names and claims.",
        "",
        "## Files",
        "",
        "- resume.pdf",
        "- cover-letter.pdf",
        "- review.md",
        "",
      ].join("\n"),
    );
  });

  it("says so when nothing is reworded and there is no letter", () => {
    const text = report("clean/plain", false);
    expect(text).toContain("The canonical summary, unchanged.");
    expect(text).toContain(
      "0 of the 2 Achievements on the resume are reworded.",
    );
    expect(text).toContain(
      "None. The Tailoring has no Cover Letter text, so no file was written.",
    );
    expect(text).toContain("- Engineer, New Co, 2018-01 to 2020-12");
    expect(text).toContain("- Intern, Old Co, 2013-05 to 2013-08");
  });

  it("lists a Rewording that nothing on the resume shows", () => {
    const file = fixture("clean/plain");
    const text = reviewReport({
      data,
      file: {
        ...file,
        tailoring: {
          ...file.tailoring,
          rewordings: { "new-lead-reviews": "Set up code review." },
        },
      },
      month: fixtureMonth,
      written: [],
      hasLetter: false,
    });
    expect(text).toContain("### Not on the resume");
    expect(text).toContain("- `new-lead-reviews`");
  });

  it("gives the same text for the same input", () => {
    expect(report("clean/full", true)).toBe(report("clean/full", true));
  });
});

describe("gaps", () => {
  const position = (id: string, start: string, end?: string): Position => ({
    id,
    title: "Engineer",
    start,
    ...(end === undefined ? {} : { end }),
    location: { country: "Nowhereland" },
    employmentType: "permanent",
  });
  const first = position("first", "2010-01", "2010-12");
  const middle = position("middle", "2011-01", "2012-12");
  const last = position("last", "2013-01");
  const all = [first, middle, last];

  it("finds none when every Position is selected", () => {
    expect(gaps(all, all, "2025-06")).toEqual([]);
  });

  it("reports the stretch an omitted Position leaves", () => {
    expect(gaps(all, [first, last], "2025-06")).toEqual([
      { from: "2011-01", to: "2012-12", months: 24, fromOmission: true },
    ]);
  });

  it("does not report six months, and reports seven", () => {
    const after = (start: string) => [first, position("next", start)];
    expect(gaps(after("2011-07"), after("2011-07"), "2025-06")).toEqual([]);
    expect(gaps(after("2011-08"), after("2011-08"), "2025-06")).toEqual([
      { from: "2011-01", to: "2011-07", months: 7, fromOmission: false },
    ]);
  });

  it("reports the stretch up to the month it is given", () => {
    expect(gaps(all, [first, middle], "2014-01")).toEqual([
      { from: "2013-01", to: "2014-01", months: 13, fromOmission: true },
    ]);
  });

  it("does not count the time before the first selected Position", () => {
    expect(gaps(all, [last], "2025-06")).toEqual([]);
  });

  it("finds none when no Position is selected", () => {
    expect(gaps(all, [], "2025-06")).toEqual([]);
  });
});
