// A small Surface for the unit tests of the generators and of the gates
// that check them. Everything in it is made up.

import type { Surface } from "./surface.ts";

export const body = `import Figure from "../../src/site/components/Figure.astro";
import Flow from "./diagrams/probe.svg";

{/* A comment that no reader sees. */}

## Context

The probe did not exist, and "nobody" minded.

<Figure caption="How a reading travels.">
  <Flow
    role="img"
    aria-label="A probe sends readings to a queue."
  />
</Figure>

## Outcome

- It went from 3 to 40 readings.
`;

export const surface = (): Surface => ({
  siteUrl: "https://site.example",
  data: {
    profile: {
      name: "Fixture Person",
      headline: "A made-up engineer",
      summary: "Fixture Person is not real.",
      location: { city: "Faketown", country: "Nowhereland" },
      contact: {
        email: "hello@example.com",
        github: "https://github.com/example",
        linkedin: "https://www.linkedin.com/in/example",
      },
    },
    employers: [
      {
        id: "new-co",
        name: "New Co",
        description: "A made-up company",
        url: "https://new-co.example",
        positions: [
          {
            id: "new-co-engineer",
            title: "Engineer",
            start: "2022-01",
            location: { city: "Faketown", country: "Nowhereland" },
            employmentType: "contract",
            workArrangement: "remote",
            skills: ["go"],
            achievements: [
              {
                id: "faster",
                sentence: "Made it 40% faster.",
                metrics: ["40%"],
              },
            ],
          },
        ],
      },
    ],
    projects: [
      {
        id: "probe",
        name: "Probe",
        description: "A made-up probe",
        url: "https://probe.example",
        start: "2022-06",
        end: "2023-09",
        position: "new-co-engineer",
        skills: ["go"],
        achievements: [
          {
            id: "readings",
            sentence: "Raised readings from 3 to 40.",
            metrics: ["3", "40"],
          },
        ],
      },
      { id: "kite", name: "Kite", description: "A made-up side project" },
    ],
    skills: [
      { id: "go", name: "Go", category: "language", aliases: ["Golang"] },
    ],
    education: [
      {
        id: "school",
        institution: "Imaginary University",
        programme: "BSc in Placeholder Science",
        start: "2011-09",
        end: "2015-06",
      },
    ],
  },
  caseStudies: [],
});

/** The same Surface with the Case Study of its Project. */
export const withCaseStudy = (): Surface => {
  const base = surface();
  const project = base.data.projects[0];
  if (project === undefined) throw new Error("The fixture has no Project");
  return {
    ...base,
    caseStudies: [{ project, published: "2026-01-15", body }],
  };
};
