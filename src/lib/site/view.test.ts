import { describe, expect, it } from "vitest";
import type { CareerData, Position } from "../career-data/load.ts";
import {
  atAGlance,
  caseStudyProjects,
  formatMonth,
  formatPeriod,
  formatPlace,
  isCollapsed,
  nextCaseStudy,
  sectionAnchors,
  sideProjects,
  skillGroups,
  skillsOf,
  workView,
} from "./view.ts";

const position = (id: string, start: string, end?: string): Position => ({
  id,
  title: `Title of ${id}`,
  start,
  ...(end === undefined ? {} : { end }),
  location: { country: "Nowhereland" },
  employmentType: "permanent",
});

const data: CareerData = {
  profile: {
    name: "Fixture Person",
    headline: "Headline",
    summary: "Summary",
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
      description: "Newer",
      url: "https://new-co.example",
      positions: [
        position("new-senior", "2022-01"),
        position("new-junior", "2019-02", "2021-12"),
      ],
    },
    {
      id: "old-co",
      name: "Old Co",
      description: "Older",
      url: "https://old-co.example",
      positions: [position("old-junior", "2017-05", "2019-01")],
    },
  ],
  projects: [
    {
      id: "work-project",
      name: "Work Project",
      description: "Done under a Position",
      start: "2022-06",
      end: "2023-09",
      position: "new-senior",
      skills: ["typescript"],
      achievements: [
        { id: "first", sentence: "First outcome.", metrics: ["9 things"] },
        { id: "second", sentence: "Second outcome." },
      ],
    },
    { id: "side-project", name: "Side Project", description: "On the side" },
    {
      id: "undated-project",
      name: "Undated Project",
      description: "Takes its Position's dates",
      position: "new-junior",
    },
  ],
  skills: [
    { id: "typescript", name: "TypeScript", category: "language" },
    { id: "postgres", name: "PostgreSQL", category: "data" },
    { id: "go", name: "Go", category: "language" },
  ],
  education: [],
};

describe("formatMonth", () => {
  it("writes a month as a short name and a year", () => {
    expect(formatMonth("2022-01")).toBe("Jan 2022");
    expect(formatMonth("2019-12")).toBe("Dec 2019");
  });

  it("refuses what is not a month", () => {
    expect(() => formatMonth("2022-13")).toThrow("2022-13");
  });
});

describe("formatPeriod", () => {
  it("writes both ends", () => {
    expect(formatPeriod("2019-02", "2021-12")).toBe("Feb 2019 to Dec 2021");
  });

  it("writes the literal word Present for an absent end", () => {
    expect(formatPeriod("2022-01")).toBe("Jan 2022 to Present");
  });
});

describe("formatPlace", () => {
  it("writes the city when there is one", () => {
    expect(formatPlace({ city: "Faketown", country: "Nowhereland" })).toBe(
      "Faketown, Nowhereland",
    );
    expect(formatPlace({ country: "Nowhereland" })).toBe("Nowhereland");
  });
});

describe("skillsOf", () => {
  it("returns the Skills in the order asked for", () => {
    expect(
      skillsOf(data, ["go", "typescript"]).map((skill) => skill.name),
    ).toEqual(["Go", "TypeScript"]);
  });

  it("refuses an identifier that is not a Skill", () => {
    expect(() => skillsOf(data, ["cobol"])).toThrow("cobol");
  });
});

describe("isCollapsed", () => {
  it("never collapses a current Position", () => {
    expect(isCollapsed(position("p", "2010-01"), "2020-01")).toBe(false);
  });

  it("keeps a Position that ended on the cutoff month open", () => {
    expect(isCollapsed(position("p", "2010-01", "2020-01"), "2020-01")).toBe(
      false,
    );
  });

  it("collapses a Position that ended before the cutoff month", () => {
    expect(isCollapsed(position("p", "2010-01", "2019-12"), "2020-01")).toBe(
      true,
    );
  });
});

describe("workView", () => {
  const work = workView(data, "2020-01");

  it("keeps every Employer and Position, in the order of Career Data", () => {
    expect(
      work.map((item) => [
        item.employer.id,
        item.positions.map((view) => view.position.id),
      ]),
    ).toEqual([
      ["new-co", ["new-senior", "new-junior"]],
      ["old-co", ["old-junior"]],
    ]);
  });

  it("puts a Project under the Position it was done under", () => {
    expect(work[0]?.positions[0]?.projects.map((item) => item.id)).toEqual([
      "work-project",
    ]);
    expect(work[1]?.positions[0]?.projects).toEqual([]);
  });

  it("marks the Positions older than the cutoff as collapsed", () => {
    expect(
      work.flatMap((item) => item.positions.map((view) => view.collapsed)),
    ).toEqual([false, false, true]);
  });
});

describe("sideProjects", () => {
  it("returns only the Projects done under no Position", () => {
    expect(sideProjects(data).map((project) => project.id)).toEqual([
      "side-project",
    ]);
  });
});

describe("sectionAnchors", () => {
  const labels = (input: CareerData) =>
    sectionAnchors(input).map((anchor) => anchor.label);

  it("links every section of the main page, in page order", () => {
    const withEducation: CareerData = {
      ...data,
      education: [
        {
          id: "a-school",
          institution: "A School",
          programme: "A Programme",
          start: "2011-09",
        },
      ],
    };
    expect(sectionAnchors(withEducation)).toEqual([
      { href: "/#work", label: "Work" },
      { href: "/#projects", label: "Projects" },
      { href: "/#skills", label: "Skills" },
      { href: "/#education", label: "Education" },
      { href: "/#contact", label: "Contact" },
    ]);
  });

  it("leaves Education out when there is no Education entry", () => {
    expect(labels(data)).toEqual(["Work", "Projects", "Skills", "Contact"]);
  });
});

describe("skillGroups", () => {
  it("groups every Skill by category, in order of first use", () => {
    expect(
      skillGroups(data).map((group) => [
        group.name,
        group.skills.map((skill) => skill.id),
      ]),
    ).toEqual([
      ["Languages", ["typescript", "go"]],
      ["Data", ["postgres"]],
    ]);
  });
});

describe("caseStudyProjects", () => {
  it("orders the Projects as Projects are shown, not as given", () => {
    expect(
      caseStudyProjects(data, ["side-project", "work-project"]).map(
        (project) => project.id,
      ),
    ).toEqual(["work-project", "side-project"]);
  });

  it("refuses a Case Study of no Project", () => {
    expect(() => caseStudyProjects(data, ["gone"])).toThrow("gone");
  });

  it("refuses two Case Studies of one Project", () => {
    expect(() =>
      caseStudyProjects(data, ["side-project", "side-project"]),
    ).toThrow("more than one");
  });

  it("refuses more Case Studies than the cap", () => {
    const many = {
      ...data,
      projects: ["a", "b", "c", "d", "e"].map((id) => ({
        id,
        name: id,
        description: id,
      })),
    };
    expect(() => caseStudyProjects(many, ["a", "b", "c", "d", "e"])).toThrow(
      "cap",
    );
  });
});

describe("nextCaseStudy", () => {
  const projects = caseStudyProjects(data, ["work-project", "side-project"]);

  it("gives the one after, and wraps around from the last", () => {
    expect(nextCaseStudy(projects, "work-project").id).toBe("side-project");
    expect(nextCaseStudy(projects, "side-project").id).toBe("work-project");
  });

  it("gives a lone Case Study itself", () => {
    expect(nextCaseStudy(projects.slice(0, 1), "work-project").id).toBe(
      "work-project",
    );
  });

  it("refuses a Project with no Case Study", () => {
    expect(() => nextCaseStudy(projects, "undated-project")).toThrow(
      "undated-project",
    );
  });
});

describe("atAGlance", () => {
  const glance = (id: string) => {
    const project = data.projects.find((item) => item.id === id);
    if (project === undefined) throw new Error(id);
    return atAGlance(data, project);
  };

  it("reads the role, dates, Skills and first Achievement of the Project", () => {
    const block = glance("work-project");
    expect(block.role).toBe("Title of new-senior, New Co");
    expect(block.period).toBe("Jun 2022 to Sep 2023");
    expect(block.skills.map((skill) => skill.name)).toEqual(["TypeScript"]);
    expect(block.outcome?.sentence).toBe("First outcome.");
  });

  it("takes the dates of the Position when the Project has none", () => {
    expect(glance("undated-project").period).toBe("Feb 2019 to Dec 2021");
  });

  it("calls a Project under no Position a side project, with no dates", () => {
    const block = glance("side-project");
    expect(block.role).toBe("Side project");
    expect(block.period).toBeUndefined();
    expect(block.outcome).toBeUndefined();
  });
});
