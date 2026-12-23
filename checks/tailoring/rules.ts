// The rules of the Tailoring check: docs/SPEC.md section 8 and ADR 0006.
// Each one is a function from Career Data and a Tailoring to findings, and
// check.ts in this folder runs them all. They are plain code: nothing here
// reads the clock, a file or the network, so the same input always gives the
// same answer.
//
// Every rule has a failing fixture in fixtures/<rule>/, and check.test.ts
// fails for a rule that has none.

import type {
  Achievement,
  CareerData,
  Employer,
  Position,
  Project,
  Skill,
  Tailoring,
} from "../../src/lib/career-data/load.ts";
import type { TailoringFile } from "../../src/lib/tailoring/read.ts";
import { quantities, tokens } from "./quantities.ts";

/** The rules of this file, by the name a problem carries. */
export const rules = [
  "identifiers",
  "selection",
  "position-order",
  "metrics",
  "quantities",
  "skills",
  "names",
  "summary",
  "cover-letter",
] as const;

export type Rule = (typeof rules)[number];

/** What a rule reports: a problem that has yet to be given its file. */
export interface Finding {
  rule: Rule;
  message: string;
}

/** An Achievement, and what owns it. */
interface Owned {
  achievement: Achievement;
  /** The Project that owns it, when one does. */
  project?: Project;
  /** The Position that owns it, or that its Project was done under. */
  position?: Position;
  /** The Employer of that Position. */
  employer?: Employer;
}

/** Career Data by identifier. */
interface Index {
  positions: Map<string, Position>;
  projects: Map<string, Project>;
  skills: Map<string, Skill>;
  achievements: Map<string, Owned>;
}

function indexOf(data: CareerData): Index {
  const index: Index = {
    positions: new Map(),
    projects: new Map(),
    skills: new Map(data.skills.map((skill) => [skill.id, skill])),
    achievements: new Map(),
  };
  const employers = new Map<string, Employer>();
  for (const employer of data.employers) {
    for (const position of employer.positions) {
      index.positions.set(position.id, position);
      employers.set(position.id, employer);
      for (const achievement of position.achievements ?? []) {
        index.achievements.set(achievement.id, {
          achievement,
          position,
          employer,
        });
      }
    }
  }
  for (const project of data.projects) {
    index.projects.set(project.id, project);
    const position =
      project.position === undefined
        ? undefined
        : index.positions.get(project.position);
    const employer =
      position === undefined ? undefined : employers.get(position.id);
    for (const achievement of project.achievements ?? []) {
      index.achievements.set(achievement.id, {
        achievement,
        project,
        position,
        employer,
      });
    }
  }
  return index;
}

/** The identifier of an entry of the Skills list. */
function skillId(entry: Tailoring["skills"][number]): string {
  return typeof entry === "string" ? entry : entry.id;
}

/** The Rewordings whose Achievement exists, in file order. */
function rewordings(
  index: Index,
  tailoring: Tailoring,
): { owned: Owned; sentence: string }[] {
  return Object.entries(tailoring.rewordings ?? {}).flatMap(
    ([id, sentence]) => {
      const owned = index.achievements.get(id);
      return owned === undefined ? [] : [{ owned, sentence }];
    },
  );
}

/** The Achievements the Selection lists, each once. */
function selected(index: Index, tailoring: Tailoring): Achievement[] {
  const ids = [...tailoring.positions, ...(tailoring.projects ?? [])].flatMap(
    (entry) => entry.achievements,
  );
  return [...new Set(ids)].flatMap(
    (id) => index.achievements.get(id)?.achievement ?? [],
  );
}

/** Every identifier of the Tailoring names an entry of the right kind. */
export function identifiers(data: CareerData, tailoring: Tailoring): Finding[] {
  const index = indexOf(data);
  const findings: Finding[] = [];
  const add = (message: string) =>
    findings.push({ rule: "identifiers", message });
  const achievements = (ids: string[]) => {
    for (const id of ids) {
      if (!index.achievements.has(id)) add(`"${id}" is not an Achievement`);
    }
  };
  for (const entry of tailoring.positions) {
    if (!index.positions.has(entry.id)) add(`"${entry.id}" is not a Position`);
    achievements(entry.achievements);
  }
  for (const entry of tailoring.projects ?? []) {
    if (!index.projects.has(entry.id)) add(`"${entry.id}" is not a Project`);
    achievements(entry.achievements);
  }
  for (const entry of tailoring.skills) {
    const skill = index.skills.get(skillId(entry));
    if (skill === undefined) {
      add(`"${skillId(entry)}" is not a Skill`);
    } else if (
      typeof entry !== "string" &&
      skill.aliases?.includes(entry.alias) !== true
    ) {
      add(`"${entry.alias}" is not an alias of the Skill "${skill.id}"`);
    }
  }
  for (const id of Object.keys(tailoring.rewordings ?? {})) {
    if (!index.achievements.has(id)) {
      add(`the Rewording of "${id}" is for no Achievement`);
    }
  }
  return findings;
}

/**
 * Nothing moves and nothing is listed twice. An Achievement is listed under
 * the Position that owns it, or under which its Project was done. The
 * Projects section holds side projects only, each with its own Achievements.
 */
export function selection(data: CareerData, tailoring: Tailoring): Finding[] {
  const index = indexOf(data);
  const findings: Finding[] = [];
  const add = (message: string) =>
    findings.push({ rule: "selection", message });
  // An identifier of the wrong kind is the identifiers rule's to report, so
  // each kind is counted by itself.
  const seen = new Set<string>();
  const twice = (kind: string, id: string, what = `"${id}"`) => {
    if (seen.has(`${kind} ${id}`)) add(`${what} is listed twice`);
    seen.add(`${kind} ${id}`);
  };
  for (const entry of tailoring.positions) {
    twice("position", entry.id);
    const position = index.positions.get(entry.id);
    for (const id of entry.achievements) {
      twice("achievement", id);
      const owned = index.achievements.get(id);
      if (position === undefined || owned === undefined) continue;
      if (owned.position?.id !== position.id) {
        add(
          `"${id}" is not an Achievement of the Position "${position.id}", nor of a Project done under it`,
        );
      }
    }
  }
  for (const entry of tailoring.projects ?? []) {
    twice("project", entry.id);
    const project = index.projects.get(entry.id);
    if (project?.position !== undefined) {
      add(
        `the Project "${project.id}" was done under the Position "${project.position}". The Projects section holds side projects only`,
      );
    }
    for (const id of entry.achievements) {
      twice("achievement", id);
      const owned = index.achievements.get(id);
      if (project === undefined || owned === undefined) continue;
      if (owned.project?.id !== project.id) {
        add(`"${id}" is not an Achievement of the Project "${project.id}"`);
      }
    }
  }
  for (const entry of tailoring.skills) {
    twice("skill", skillId(entry), `the Skill "${skillId(entry)}"`);
  }
  return findings;
}

/** The Selection lists its Positions in the computed order: newest first. */
export function positionOrder(
  data: CareerData,
  tailoring: Tailoring,
): Finding[] {
  // The loader has put the Employers and their Positions in that order.
  const all = data.employers.flatMap((employer) =>
    employer.positions.map((position) => position.id),
  );
  const listed = [
    ...new Set(tailoring.positions.map((entry) => entry.id)),
  ].filter((id) => all.includes(id));
  const computed = all.filter((id) => listed.includes(id));
  return listed.join() === computed.join()
    ? []
    : [
        {
          rule: "position-order",
          message: `the Positions must be listed newest first: ${computed.join(", ")}`,
        },
      ];
}

/** A reworded Achievement keeps every metric listed on it, verbatim. */
export function metrics(data: CareerData, tailoring: Tailoring): Finding[] {
  return rewordings(indexOf(data), tailoring).flatMap(({ owned, sentence }) =>
    (owned.achievement.metrics ?? [])
      .filter((metric) => !sentence.includes(metric))
      .map((metric) => ({
        rule: "metrics" as const,
        message: `the Rewording of "${owned.achievement.id}" is missing the metric "${metric}", verbatim`,
      })),
  );
}

/** The display name and the aliases of a Skill. */
function namesOf(skill: Skill): string[] {
  return [skill.name, ...(skill.aliases ?? [])];
}

/** A stretch of a text. */
interface Span {
  start: number;
  end: number;
}

/**
 * Where a text writes any of the phrases, each exactly as given and never
 * as part of a longer word or number. A longer phrase wins over a shorter
 * one that overlaps it.
 */
function spans<T>(
  text: string,
  phrases: { phrase: string; of: T }[],
): (Span & { phrase: string; of: T })[] {
  const taken: (Span & { phrase: string; of: T })[] = [];
  const longestFirst = [...phrases].sort(
    (a, b) => b.phrase.length - a.phrase.length,
  );
  for (const { phrase, of } of longestFirst) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(
      `(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`,
      "gu",
    );
    for (const match of text.matchAll(pattern)) {
      const span = { start: match.index, end: match.index + phrase.length };
      if (
        taken.every(
          (other) => span.end <= other.start || other.end <= span.start,
        )
      ) {
        taken.push({ ...span, phrase, of });
      }
    }
  }
  return taken.sort((a, b) => a.start - b.start);
}

/** The text with every span blanked, so that every offset stays the same. */
function blank(text: string, found: Span[]): string {
  let result = text;
  for (const { start, end } of found) {
    result =
      result.slice(0, start) + " ".repeat(end - start) + result.slice(end);
  }
  return result;
}

/**
 * Where a text names a Skill, by its display name or an alias, in the case
 * Career Data writes it.
 */
function namedSkills(text: string, skills: Skill[]) {
  return spans(
    text,
    skills.flatMap((skill) =>
      namesOf(skill).map((phrase) => ({ phrase, of: skill })),
    ),
  );
}

/** The values, each once, in the order they first appear. */
function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

const capitalised = /^\p{Lu}/u;

/** The words of some names, and the digit tokens in them. */
function partsOf(names: (string | undefined)[]) {
  const all = names.flatMap((name) => (name === undefined ? [] : tokens(name)));
  return {
    words: new Set(
      all.filter((token) => token.kind === "word").map((token) => token.text),
    ),
    digits: new Set(
      all.filter((token) => token.kind === "digit").map((token) => token.text),
    ),
  };
}

/**
 * A reworded Achievement names no Skill that is neither in the canonical
 * sentence nor referenced by its owner. The owner is the Project that owns
 * the Achievement, or else the Position.
 */
export function skills(data: CareerData, tailoring: Tailoring): Finding[] {
  return rewordings(indexOf(data), tailoring).flatMap(({ owned, sentence }) => {
    const canonical = new Set(
      namedSkills(owned.achievement.sentence, data.skills).map(
        (span) => span.of.id,
      ),
    );
    const owner = owned.project ?? owned.position;
    const kind = owned.project === undefined ? "Position" : "Project";
    const referenced = new Set(owner?.skills ?? []);
    const added = namedSkills(sentence, data.skills).filter(
      (span) => !canonical.has(span.of.id) && !referenced.has(span.of.id),
    );
    return unique(added.map((span) => `"${span.of.id}" (${span.phrase})`)).map(
      (skill) => ({
        rule: "skills" as const,
        message: `the Rewording of "${owned.achievement.id}" names the Skill ${skill}, which is neither in the canonical sentence nor referenced by the ${kind} "${owner?.id}"`,
      }),
    );
  });
}

/**
 * A Rewording with the Skills it names blanked: the skills rule alone
 * judges those, whatever digits or capitals their names hold.
 */
function withoutSkills(sentence: string, data: CareerData): string {
  return blank(sentence, namedSkills(sentence, data.skills));
}

/**
 * A reworded Achievement has no quantity that its canonical sentence does
 * not have. A digit inside the name of its Employer or Project is part of
 * that name.
 */
export function addedQuantities(
  data: CareerData,
  tailoring: Tailoring,
): Finding[] {
  return rewordings(indexOf(data), tailoring).flatMap(({ owned, sentence }) => {
    const allowed = new Set([
      ...quantities(owned.achievement.sentence),
      ...partsOf([owned.employer?.name, owned.project?.name]).digits,
    ]);
    const added = quantities(withoutSkills(sentence, data)).filter(
      (quantity) => !allowed.has(quantity),
    );
    return unique(added).map((quantity) => ({
      rule: "quantities" as const,
      message: `the Rewording of "${owned.achievement.id}" adds the quantity "${quantity}", which is not in the canonical sentence`,
    }));
  });
}

/**
 * A reworded Achievement has no capitalised word after its first word that
 * is neither in the canonical sentence nor in the name of its Employer or
 * Project.
 */
export function names(data: CareerData, tailoring: Tailoring): Finding[] {
  return rewordings(indexOf(data), tailoring).flatMap(({ owned, sentence }) => {
    const allowed = new Set([
      ...tokens(owned.achievement.sentence).map((token) => token.text),
      ...partsOf([owned.employer?.name, owned.project?.name]).words,
    ]);
    const firstWordEnds = /\s/.exec(sentence)?.index ?? sentence.length;
    const added = tokens(withoutSkills(sentence, data)).filter(
      (token) =>
        token.kind === "word" &&
        token.start >= firstWordEnds &&
        capitalised.test(token.text) &&
        !allowed.has(token.text),
    );
    const owners = [
      ...(owned.employer === undefined ? [] : ["Employer"]),
      ...(owned.project === undefined ? [] : ["Project"]),
    ].join(" or ");
    return unique(added.map((token) => token.text)).map((word) => ({
      rule: "names" as const,
      message: `the Rewording of "${owned.achievement.id}" adds the name "${word}", which is neither in the canonical sentence nor in the name of its ${owners}`,
    }));
  });
}

const month = /^([0-9]{4})-(0[1-9]|1[0-2])$/;

/** A month as a count of months, so that months can be walked. */
function monthNumber(value: string): number {
  const parts = month.exec(value);
  if (parts === null) throw new Error(`Not a month, YYYY-MM: ${value}`);
  return Number(parts[1]) * 12 + Number(parts[2]) - 1;
}

/**
 * The most years of experience a Tailoring may claim: the months that at
 * least one Position covers, in whole years. A gap between Positions does
 * not count, and a month two Positions share counts once. A current
 * Position runs to `today`, a month written YYYY-MM.
 */
export function yearsOfExperience(data: CareerData, today: string): number {
  const now = monthNumber(today);
  const covered = new Set<number>();
  for (const employer of data.employers) {
    for (const position of employer.positions) {
      const end = position.end === undefined ? now : monthNumber(position.end);
      for (let at = monthNumber(position.start); at <= end; at += 1) {
        covered.add(at);
      }
    }
  }
  return Math.floor(covered.size / 12);
}

const years = /(?<![\p{L}\p{N}])([0-9]+)\+? years(?![\p{L}\p{N}])/gu;

/**
 * The number rule of the summary, which the Cover Letter text shares. A
 * number is a quantity. It passes when it is written inside a listed metric
 * of an Achievement in this Selection, or as "N years" or "N+ years" with N
 * no more than the Position dates give. A digit inside the name of a Skill,
 * an Employer or a Project is part of that name.
 *
 * Returns the findings, the text on one line, and that line with everything
 * that passed blanked: the Skill names, the listed metrics and the counts of
 * years. Every offset is the same in both.
 */
function numbers(
  rule: "summary" | "cover-letter",
  what: string,
  written: string,
  data: CareerData,
  tailoring: Tailoring,
  today: string,
): { findings: Finding[]; text: string; rest: string } {
  const findings: Finding[] = [];
  const add = (message: string) => findings.push({ rule, message });
  // One line, so that a metric broken over two lines is still found.
  const text = written.replace(/\s+/g, " ");
  const withoutNames = blank(text, namedSkills(text, data.skills));
  const listed = selected(indexOf(data), tailoring).flatMap(
    (achievement) => achievement.metrics ?? [],
  );
  let rest = blank(
    withoutNames,
    spans(
      withoutNames,
      unique(listed).map((phrase) => ({ phrase, of: phrase })),
    ),
  );

  const most = yearsOfExperience(data, today);
  const claims = [...rest.matchAll(years)];
  for (const claim of claims) {
    if (Number(claim[1]) > most) {
      add(
        `${what} claims "${claim[0]}", but the Position dates give ${most} years`,
      );
    }
  }
  rest = blank(
    rest,
    claims.map((claim) => ({
      start: claim.index,
      end: claim.index + claim[0].length,
    })),
  );

  const inNames = partsOf([
    ...data.employers.map((employer) => employer.name),
    ...data.projects.map((project) => project.name),
  ]).digits;
  for (const quantity of unique(quantities(rest))) {
    if (inNames.has(quantity)) continue;
    add(
      `${what} has the number "${quantity}", which is not a listed metric of an Achievement in this Selection`,
    );
  }
  return { findings, text, rest };
}

/** Whether the word at an offset starts a sentence of the text. */
function startsSentence(text: string, start: number): boolean {
  const before = text.slice(0, start).replace(/[\s"'([\u2018\u201C]+$/u, "");
  return before === "" || /[.!?]["')\]\u2019\u201D]*$/u.test(before);
}

/**
 * The summary, when the Tailoring rewords it: the number rule above, and no
 * name that is not in Career Data. A name is a capitalised word that does
 * not start a sentence, other than the pronoun "I". It passes when it is
 * part of an Employer name, a Project name, a Position title, a Skill name
 * or an alias, or a word of the canonical summary: a word the owner already
 * wrote there is not a new claim.
 */
export function summary(
  data: CareerData,
  tailoring: Tailoring,
  today: string,
): Finding[] {
  if (tailoring.summary === undefined) return [];
  const { findings, text, rest } = numbers(
    "summary",
    "the summary",
    tailoring.summary,
    data,
    tailoring,
    today,
  );
  const allowed = partsOf([
    ...data.employers.map((employer) => employer.name),
    ...data.employers.flatMap((employer) =>
      employer.positions.map((position) => position.title),
    ),
    ...data.projects.map((project) => project.name),
    data.profile.summary,
    // The pronoun. Its contractions are read as "I" and a lowercase word.
    "I",
  ]).words;
  const added = tokens(rest).filter(
    (token) =>
      token.kind === "word" &&
      capitalised.test(token.text) &&
      // In the text as written: a word after a blanked Skill, metric or
      // count of years is not the first word of its sentence.
      !startsSentence(text, token.start) &&
      !allowed.has(token.text),
  );
  for (const word of unique(added.map((token) => token.text))) {
    findings.push({
      rule: "summary",
      message: `the summary has the name "${word}", which is not an Employer, Project, Skill, alias or Position title in Career Data, nor in the canonical summary`,
    });
  }
  return findings;
}

/**
 * The Cover Letter text: the number rule of the summary and nothing else.
 * Names are not checked, and the furniture in the front matter is not read.
 */
export function coverLetter(
  data: CareerData,
  file: TailoringFile,
  today: string,
): Finding[] {
  if (file.letter === "") return [];
  return numbers(
    "cover-letter",
    "the Cover Letter",
    file.letter,
    data,
    file.tailoring,
    today,
  ).findings;
}
