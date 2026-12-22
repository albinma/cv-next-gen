// The rules of Career Data that a JSON Schema cannot state: docs/SPEC.md
// section 2. Each one is a function from loaded data to problems, and
// check.ts in this folder runs them against the real files.
//
// Every rule has a failing fixture in fixtures/<rule>/, and check.test.ts
// fails for a rule that has none.

import type {
  CareerData,
  EntryKind,
  GenericResumeSelection,
  IdentifierLedger,
  Position,
  Problem,
} from "../../src/lib/career-data/load.ts";

/** The rules of this file, by the name a problem carries. */
export const rules = [
  "unique-identifier",
  "reference",
  "date-range",
  "metric-verbatim",
  "ledger",
  "permanence",
  "selection-eligibility",
  "selection-order",
] as const;

/** What a rule reports: a problem that has yet to be given its file. */
export interface Finding {
  rule: (typeof rules)[number];
  message: string;
}

/** A finding as a problem in one file. */
export function inFile(file: string, findings: Finding[]): Problem[] {
  return findings.map((finding) => ({ ...finding, file }));
}

export interface Entry {
  id: string;
  kind: EntryKind;
}

/** Every entry of Career Data that has an identifier. */
export function entries(data: CareerData): Entry[] {
  const found: Entry[] = [];
  const add = (kind: EntryKind, items: { id: string }[] = []) => {
    for (const item of items) found.push({ id: item.id, kind });
  };
  for (const employer of data.employers) {
    add("employer", [employer]);
    for (const position of employer.positions) {
      add("position", [position]);
      add("achievement", position.achievements);
    }
  }
  for (const project of data.projects) {
    add("project", [project]);
    add("achievement", project.achievements);
  }
  add("skill", data.skills);
  add("education", data.education);
  return found;
}

/** Every Position, in the computed order: newest first. */
export function positions(data: CareerData): Position[] {
  return data.employers.flatMap((employer) => employer.positions);
}

/** An identifier is unique across Career Data, whatever the kind. */
export function uniqueIdentifiers(data: CareerData): Finding[] {
  const seen = new Map<string, EntryKind[]>();
  for (const entry of entries(data)) {
    seen.set(entry.id, [...(seen.get(entry.id) ?? []), entry.kind]);
  }
  return [...seen]
    .filter(([, kinds]) => kinds.length > 1)
    .map(([id, kinds]) => ({
      rule: "unique-identifier",
      message: `the identifier "${id}" is used ${kinds.length} times: ${kinds.join(", ")}`,
    }));
}

/** Every Skill reference and Position reference names an entry. */
export function references(data: CareerData): Finding[] {
  const findings: Finding[] = [];
  const skills = new Set(data.skills.map((skill) => skill.id));
  const known = new Set(positions(data).map((position) => position.id));
  const owners = [
    ...positions(data).map((item) => ({ kind: "Position", item })),
    ...data.projects.map((item) => ({ kind: "Project", item })),
  ];
  for (const { kind, item } of owners) {
    for (const skill of item.skills ?? []) {
      if (!skills.has(skill)) {
        findings.push({
          rule: "reference",
          message: `the ${kind} "${item.id}" references the Skill "${skill}", which does not exist`,
        });
      }
    }
  }
  for (const project of data.projects) {
    if (project.position !== undefined && !known.has(project.position)) {
      findings.push({
        rule: "reference",
        message: `the Project "${project.id}" references the Position "${project.position}", which does not exist`,
      });
    }
  }
  return findings;
}

/** Nothing ends before it starts. Months compare as text. */
export function dateRanges(data: CareerData): Finding[] {
  const dated = [
    ...positions(data).map((item) => ({ kind: "Position", item })),
    ...data.projects.map((item) => ({ kind: "Project", item })),
    ...data.education.map((item) => ({ kind: "Education entry", item })),
  ];
  return dated.flatMap(({ kind, item }) =>
    item.start !== undefined && item.end !== undefined && item.end < item.start
      ? [
          {
            rule: "date-range" as const,
            message: `the ${kind} "${item.id}" ends (${item.end}) before it starts (${item.start})`,
          },
        ]
      : [],
  );
}

/** Every metric of an Achievement appears in its sentence, verbatim. */
export function metricsVerbatim(data: CareerData): Finding[] {
  const achievements = [...positions(data), ...data.projects].flatMap(
    (owner) => owner.achievements ?? [],
  );
  return achievements.flatMap((achievement) =>
    (achievement.metrics ?? [])
      .filter((metric) => !achievement.sentence.includes(metric))
      .map((metric) => ({
        rule: "metric-verbatim" as const,
        message: `the metric "${metric}" of the Achievement "${achievement.id}" is not in its sentence, verbatim`,
      })),
  );
}

/**
 * The ledger and Career Data agree: every identifier in use is recorded
 * with its kind, and every recorded identifier is in use or retired.
 */
export function ledgerAgrees(
  data: CareerData,
  ledger: IdentifierLedger,
): Finding[] {
  const findings: Finding[] = [];
  const add = (message: string) => findings.push({ rule: "ledger", message });
  const recorded = new Map<string, IdentifierLedger["identifiers"][number]>();
  for (const line of ledger.identifiers) {
    if (recorded.has(line.id)) add(`"${line.id}" is recorded more than once`);
    recorded.set(line.id, line);
  }
  const live = new Map(entries(data).map((entry) => [entry.id, entry.kind]));
  for (const [id, kind] of live) {
    const line = recorded.get(id);
    if (line === undefined) {
      add(
        `the ${kind} "${id}" is not recorded. Add: { id: ${id}, kind: ${kind} }`,
      );
    } else if (line.retired) {
      add(
        `"${id}" is retired and can never be used again, but a ${kind} uses it`,
      );
    } else if (line.kind !== kind) {
      add(`"${id}" is recorded as a ${line.kind}, but a ${kind} uses it`);
    }
  }
  for (const line of recorded.values()) {
    if (!line.retired && !live.has(line.id)) {
      add(
        `"${line.id}" is no longer in Career Data. An identifier is never renamed: mark the line retired: true`,
      );
    }
  }
  return findings;
}

/**
 * Nothing recorded on main is removed, changed or brought back. Within one
 * epoch only: a new epoch starts the ledger again.
 */
export function permanence(
  ledger: IdentifierLedger,
  main: IdentifierLedger | undefined,
): Finding[] {
  if (main === undefined || main.epoch !== ledger.epoch) return [];
  const findings: Finding[] = [];
  const add = (message: string) =>
    findings.push({ rule: "permanence", message });
  const now = new Map(ledger.identifiers.map((line) => [line.id, line]));
  for (const before of main.identifiers) {
    const line = now.get(before.id);
    if (line === undefined) {
      add(`the line for "${before.id}" is on main and was removed`);
    } else if (line.kind !== before.kind) {
      add(
        `"${before.id}" is a ${before.kind} on main and cannot become a ${line.kind}`,
      );
    } else if (before.retired && !line.retired) {
      add(`"${before.id}" is retired on main and cannot come back`);
    }
  }
  return findings;
}

const fullTime = ["permanent", "contract"];

/**
 * The Generic Resume Selection shows full-time Positions only, and under
 * each one only Achievements that Position owns, or that a Project done
 * under it owns. Its Skills are Skills of Career Data.
 */
export function selectionEligibility(
  data: CareerData,
  selection: GenericResumeSelection,
): Finding[] {
  const findings: Finding[] = [];
  const add = (message: string) =>
    findings.push({ rule: "selection-eligibility", message });
  const byId = new Map(positions(data).map((item) => [item.id, item]));
  const seen = new Set<string>();
  for (const selected of selection.positions) {
    const position = byId.get(selected.id);
    if (seen.has(selected.id)) add(`"${selected.id}" is listed twice`);
    seen.add(selected.id);
    if (position === undefined) {
      add(`"${selected.id}" is not a Position`);
      continue;
    }
    if (!fullTime.includes(position.employmentType)) {
      add(
        `the Position "${position.id}" is ${position.employmentType}. Only permanent and contract Positions are eligible`,
      );
    }
    const eligible = new Set(
      [
        position,
        ...data.projects.filter((project) => project.position === position.id),
      ].flatMap((owner) => (owner.achievements ?? []).map((item) => item.id)),
    );
    for (const id of selected.achievements) {
      if (seen.has(id)) add(`"${id}" is listed twice`);
      seen.add(id);
      if (!eligible.has(id)) {
        add(
          `"${id}" is not an Achievement of the Position "${position.id}", nor of a Project done under it`,
        );
      }
    }
  }
  const skills = new Set(data.skills.map((skill) => skill.id));
  const listed = new Set<string>();
  for (const id of selection.skills) {
    if (listed.has(id)) add(`the Skill "${id}" is listed twice`);
    listed.add(id);
    if (!skills.has(id)) add(`"${id}" is not a Skill`);
  }
  return findings;
}

/** The Selection lists its Positions in the computed order. */
export function selectionOrder(
  data: CareerData,
  selection: GenericResumeSelection,
): Finding[] {
  const listed = selection.positions.map((selected) => selected.id);
  const computed = positions(data)
    .map((position) => position.id)
    .filter((id) => listed.includes(id));
  const known = listed.filter((id) => computed.includes(id));
  return known.join() === computed.join()
    ? []
    : [
        {
          rule: "selection-order",
          message: `the Positions must be listed newest first: ${computed.join(", ")}`,
        },
      ];
}
