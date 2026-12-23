// The review report of a Tailored render (docs/SPEC.md section 8): what
// the owner reads before approving, because the check cannot tell whether
// a Rewording kept the meaning.
//
// It is a pure function of Career Data, the Tailoring and the month it is
// given. It reads no file and no clock, and holds no Private Contact
// Details. Omissions and gaps are reported, never failed.

import type {
  Achievement,
  CareerData,
  Employer,
  Position,
} from "../career-data/load.ts";
import type { TailoringFile } from "./read.ts";

/** A gap is reported when it is longer than this many months. */
export const longestQuietGap = 6;

/** A month, YYYY-MM, as a count of months, so that months can be walked. */
function monthNumber(value: string): number {
  const [year, month] = value.split("-").map(Number);
  if (
    year === undefined ||
    month === undefined ||
    !Number.isInteger(year) ||
    !Number.isInteger(month)
  ) {
    throw new Error(`Not a month, YYYY-MM: ${value}`);
  }
  return year * 12 + month - 1;
}

function monthOf(count: number): string {
  const year = Math.floor(count / 12);
  return `${year}-${String((count % 12) + 1).padStart(2, "0")}`;
}

/** The months that at least one of the Positions covers. */
function covered(positions: Position[], today: number): Set<number> {
  const months = new Set<number>();
  for (const position of positions) {
    const end = position.end === undefined ? today : monthNumber(position.end);
    for (let at = monthNumber(position.start); at <= end; at += 1) {
      months.add(at);
    }
  }
  return months;
}

/** A stretch of months with no selected Position, first and last included. */
export interface Gap {
  from: string;
  to: string;
  months: number;
  /** Whether Career Data has a Position in the stretch: an omission made it. */
  fromOmission: boolean;
}

/**
 * Every stretch longer than six months, after the first selected Position
 * starts, that no selected Position covers. The stretch up to `today`
 * counts: a resume whose newest Position ended long ago shows that too.
 */
export function gaps(
  all: Position[],
  selected: Position[],
  today: string,
): Gap[] {
  const now = monthNumber(today);
  const shown = covered(selected, now);
  const known = covered(all, now);
  if (shown.size === 0) return [];
  const found: Gap[] = [];
  let start: number | undefined;
  const close = (end: number) => {
    if (start === undefined) return;
    const months = end - start + 1;
    if (months > longestQuietGap) {
      let fromOmission = false;
      for (let at = start; at <= end; at += 1) {
        if (known.has(at)) fromOmission = true;
      }
      found.push({
        from: monthOf(start),
        to: monthOf(end),
        months,
        fromOmission,
      });
    }
    start = undefined;
  };
  for (let at = Math.min(...shown); at <= now; at += 1) {
    if (shown.has(at)) close(at - 1);
    else start ??= at;
  }
  close(now);
  return found;
}

function period(entry: { start: string; end?: string }): string {
  return `${entry.start} to ${entry.end ?? "present"}`;
}

export interface ReportInput {
  data: CareerData;
  file: TailoringFile;
  /** The month the check ran in, and that a current Position runs to. */
  month: string;
  /** The files the render wrote beside the report, by name. */
  written: string[];
  /** Whether the render wrote a Cover Letter. */
  hasLetter: boolean;
}

/** The review report, as markdown. */
export function reviewReport(input: ReportInput): string {
  const { data, file, month } = input;
  const { tailoring } = file;
  const rewordings: Record<string, string> = tailoring.rewordings ?? {};
  const lines: string[] = [];
  const add = (...text: string[]) => lines.push(...text);

  add(
    "# Review report",
    "",
    "Read every Rewording beside its canonical sentence before approving. The check cannot tell whether a Rewording kept the meaning. That is yours to judge.",
    "",
    "## The check",
    "",
    `The Tailoring passes the check, run for the month ${month}.`,
    "",
    "## Summary",
    "",
  );
  if (
    tailoring.summary === undefined ||
    tailoring.summary === data.profile.summary
  ) {
    add("The canonical summary, unchanged.", "", `> ${data.profile.summary}`);
  } else {
    add(
      `- Canonical: ${data.profile.summary}`,
      `- Reworded: ${tailoring.summary}`,
    );
  }

  // Every selected Achievement, under the heading its owner has on the
  // resume, in the order the resume shows them.
  const positions = new Map<string, { position: Position; employer: Employer }>(
    data.employers.flatMap((employer) =>
      employer.positions.map(
        (position) => [position.id, { position, employer }] as const,
      ),
    ),
  );
  const achievements = new Map<string, Achievement>(
    [
      ...data.employers.flatMap((employer) => employer.positions),
      ...data.projects,
    ].flatMap((owner) =>
      (owner.achievements ?? []).map(
        (achievement) => [achievement.id, achievement] as const,
      ),
    ),
  );
  const chosen = new Set(tailoring.positions.map((position) => position.id));
  const groups: { heading: string; ids: string[] }[] = [];
  for (const employer of data.employers) {
    for (const position of employer.positions) {
      const choice = tailoring.positions.find(
        (item) => item.id === position.id,
      );
      if (choice !== undefined) {
        groups.push({
          heading: `${position.title}, ${employer.name}`,
          ids: choice.achievements,
        });
      }
    }
  }
  for (const choice of tailoring.projects ?? []) {
    const project = data.projects.find((item) => item.id === choice.id);
    groups.push({
      heading: `${project?.name ?? choice.id} (Projects section)`,
      ids: choice.achievements,
    });
  }
  const shown = groups.flatMap((group) => group.ids);
  const reworded = shown.filter((id) => rewordings[id] !== undefined);

  add(
    "",
    "## Rewordings",
    "",
    `${reworded.length} of the ${shown.length} Achievements on the resume are reworded. The others show their canonical sentence.`,
  );
  for (const group of groups) {
    const ids = group.ids.filter((id) => rewordings[id] !== undefined);
    if (ids.length === 0) continue;
    add("", `### ${group.heading}`, "");
    for (const id of ids) {
      add(
        `- \`${id}\``,
        `  - Canonical: ${achievements.get(id)?.sentence ?? ""}`,
        `  - Reworded: ${rewordings[id] ?? ""}`,
      );
    }
  }
  const unused = Object.keys(rewordings).filter((id) => !shown.includes(id));
  if (unused.length > 0) {
    add(
      "",
      "### Not on the resume",
      "",
      "These Rewordings are for Achievements the Selection does not list, so nothing shows them:",
      "",
      ...unused.map((id) => `- \`${id}\``),
    );
  }

  const omitted = [...positions.values()].filter(
    ({ position }) => !chosen.has(position.id),
  );
  add("", "## Omitted Positions", "");
  if (omitted.length === 0) add("None. Every Position is on the resume.");
  for (const { position, employer } of omitted) {
    add(
      `- ${position.title}, ${employer.name}, ${period(position)} (\`${position.id}\`)`,
    );
  }

  const all = [...positions.values()].map(({ position }) => position);
  const found = gaps(
    all,
    all.filter((position) => chosen.has(position.id)),
    month,
  );
  add("", `## Gaps over ${longestQuietGap} months`, "");
  if (found.length === 0) add("None.");
  for (const gap of found) {
    add(
      `- ${gap.from} to ${gap.to}: ${gap.months} months with no Position on the resume. ${
        gap.fromOmission
          ? "An omitted Position covers part of it."
          : "Career Data has no Position there either."
      }`,
    );
  }

  add("", "## Cover Letter", "");
  add(
    input.hasLetter
      ? "Rendered from the text of the Tailoring. Only its numbers are checked: read it for names and claims."
      : "None. The Tailoring has no Cover Letter text, so no file was written.",
  );

  add("", "## Files", "", ...input.written.map((name) => `- ${name}`), "");
  return lines.join("\n");
}
