import { describe, expect, it } from "vitest";
import {
  articleJsonLd,
  profilePageJsonLd,
  serializeJsonLd,
} from "./json-ld.ts";
import { jsonResumeErrors } from "./json-resume-schema.ts";
import { jsonResume, jsonResumeFile } from "./json-resume.ts";
import { caseStudyMarkdown, llmsFullTxt, llmsTxt } from "./llms.ts";
import { body, surface, withCaseStudy } from "./surface.fixture.ts";

describe("profilePageJsonLd", () => {
  it("is a ProfilePage whose Person is the Profile", () => {
    expect(profilePageJsonLd(surface())).toMatchObject({
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      mainEntity: {
        "@type": "Person",
        name: "Fixture Person",
        email: "hello@example.com",
        sameAs: [
          "https://github.com/example",
          "https://www.linkedin.com/in/example",
        ],
      },
    });
  });
});

describe("articleJsonLd", () => {
  it("is an Article by the owner, dated by the frontmatter", () => {
    const input = withCaseStudy();
    const study = input.caseStudies[0];
    if (study === undefined) throw new Error("No Case Study");
    expect(articleJsonLd(input, study)).toMatchObject({
      "@type": "Article",
      headline: "Probe",
      url: "https://site.example/case-studies/probe/",
      datePublished: "2026-01-15",
      author: { "@type": "Person", name: "Fixture Person" },
    });
  });
});

describe("serializeJsonLd", () => {
  it("never lets a value end the script element", () => {
    const text = serializeJsonLd({ name: "</script><script>" });
    expect(text).not.toContain("<");
    expect(JSON.parse(text)).toEqual({ name: "</script><script>" });
  });
});

describe("jsonResume", () => {
  it("is a valid JSON Resume", () => {
    expect(jsonResumeErrors(jsonResume(withCaseStudy()))).toEqual([]);
    expect(JSON.parse(jsonResumeFile(surface()))).toEqual(
      jsonResume(surface()),
    );
  });

  it("writes one work entry per Position, with the Employer's name", () => {
    expect(jsonResume(surface()).work).toEqual([
      {
        name: "New Co",
        description: "A made-up company",
        url: "https://new-co.example",
        position: "Engineer",
        location: "Faketown, Nowhereland",
        startDate: "2022-01",
        highlights: ["Made it 40% faster.", "Raised readings from 3 to 40."],
      },
    ]);
  });

  it("gives a current Position no end date", () => {
    expect(jsonResume(surface()).work[0]).not.toHaveProperty("endDate");
  });

  it("has no projects, and gives a Position the bullets of its Projects", () => {
    const resume = jsonResume(surface());
    expect(resume).not.toHaveProperty("projects");
    // The side project is left out whole.
    expect(JSON.stringify(resume)).not.toContain("Kite");
  });

  it("groups Skills by category and drops their aliases", () => {
    expect(jsonResume(surface()).skills).toEqual([
      { name: "Languages", keywords: ["Go"] },
    ]);
  });

  it("holds the Public Contact Channel, and no location or phone", () => {
    const { basics } = jsonResume(surface());
    expect(basics.email).toBe("hello@example.com");
    expect(basics.profiles.map((profile) => profile.url)).toEqual([
      "https://github.com/example",
      "https://www.linkedin.com/in/example",
    ]);
    expect(basics).not.toHaveProperty("location");
    expect(basics).not.toHaveProperty("phone");
  });
});

describe("jsonResumeErrors", () => {
  it("says what the pinned schema rejects", () => {
    expect(jsonResumeErrors({ work: "none", extra: true })).not.toEqual([]);
    expect(
      jsonResumeErrors({ work: [{ startDate: "January 2022" }] }),
    ).not.toEqual([]);
  });
});

describe("caseStudyMarkdown", () => {
  it("drops imports and comments, and writes a Figure as its label and caption", () => {
    expect(caseStudyMarkdown(body, "probe")).toBe(
      [
        "#### Context",
        'The probe did not exist, and "nobody" minded.',
        "A probe sends readings to a queue.",
        "How a reading travels.",
        "#### Outcome",
        "- It went from 3 to 40 readings.",
      ].join("\n\n"),
    );
  });

  it("refuses what it cannot write as Markdown", () => {
    expect(() => caseStudyMarkdown("<Chart />", "probe")).toThrow(
      /probe\.mdx.*cannot write/,
    );
    expect(() => caseStudyMarkdown("Total: {1 + 1}", "probe")).toThrow();
    expect(() =>
      caseStudyMarkdown(
        '<Figure caption="No label."><Flow /></Figure>',
        "probe",
      ),
    ).toThrow(/aria-label/);
  });
});

describe("llmsFullTxt", () => {
  const text = llmsFullTxt(withCaseStudy());

  it("holds every Achievement, each Position's facts and the Case Study", () => {
    expect(text).toContain("- Made it 40% faster.");
    expect(text).toContain("- Raised readings from 3 to 40.");
    expect(text).toContain("Jan 2022 to Present");
    expect(text).toContain("Faketown, Nowhereland, Remote, contract");
    expect(text).toContain("- Role: Engineer, New Co");
    expect(text).toContain("#### Context");
  });

  it("ends with the Public Contact Channel and the Generic Resume", () => {
    expect(text).toContain("- [hello@example.com](mailto:hello@example.com)");
    expect(text.trimEnd().split("\n").at(-1)).toBe(
      "[Resume (PDF)](https://site.example/resume.pdf)",
    );
  });

  it("has no Case Studies section when there is no Case Study", () => {
    expect(llmsFullTxt(surface())).not.toContain("## Case Studies");
  });

  it("has an Education section only when there is an Education entry", () => {
    expect(text).toContain("## Education");
    const input = surface();
    const none = { ...input, data: { ...input.data, education: [] } };
    expect(llmsFullTxt(none)).not.toContain("## Education");
  });
});

describe("llmsTxt", () => {
  it("links the two files, the PDF and each Case Study page", () => {
    const text = llmsTxt(withCaseStudy());
    for (const address of [
      "https://site.example/llms-full.txt",
      "https://site.example/resume.json",
      "https://site.example/resume.pdf",
      "https://site.example/case-studies/probe/",
    ]) {
      expect(text).toContain(`(${address})`);
    }
  });
});
