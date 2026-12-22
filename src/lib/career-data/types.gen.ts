// Generated from data/schemas/ by `pnpm career:types`. Never edit it by hand.

/**
 * One line of text with something in it.
 *
 * This interface was referenced by `CareerData`'s JSON-Schema
 * via the `definition` "text".
 */
export type Text = string;
/**
 * This interface was referenced by `CareerData`'s JSON-Schema
 * via the `definition` "url".
 */
export type Url = string;
/**
 * Hand-written and readable, unique across Career Data, never renamed and never reused once merged.
 *
 * This interface was referenced by `CareerData`'s JSON-Schema
 * via the `definition` "identifier".
 */
export type Identifier = string;
/**
 * A month, written YYYY-MM.
 *
 * This interface was referenced by `CareerData`'s JSON-Schema
 * via the `definition` "month".
 */
export type Month = string;
/**
 * Skill identifiers.
 *
 * This interface was referenced by `CareerData`'s JSON-Schema
 * via the `definition` "skillReferences".
 */
export type SkillReferences = Identifier[];
/**
 * In file order.
 *
 * This interface was referenced by `CareerData`'s JSON-Schema
 * via the `definition` "achievements".
 */
export type Achievements = Achievement[];
export type SkillCategory =
  "language" | "framework" | "data" | "infrastructure" | "ai" | "practice";
/**
 * The file skills.yaml.
 *
 * This interface was referenced by `CareerData`'s JSON-Schema
 * via the `definition` "skills".
 */
export type Skills = Skill[];
/**
 * The file education.yaml.
 *
 * This interface was referenced by `CareerData`'s JSON-Schema
 * via the `definition` "educationList".
 */
export type EducationList = Education[];
/**
 * The file projects.yaml: every Project identifier, in the order Projects are shown.
 *
 * This interface was referenced by `CareerData`'s JSON-Schema
 * via the `definition` "projectOrder".
 */
export type ProjectOrder = Identifier[];

/**
 * Career Data as the typed loader returns it. Each file under data/career/ is validated against one definition below: docs/SPEC.md section 2.
 */
export interface CareerData {
  profile: Profile;
  /**
   * Newest first, computed from the Position dates.
   */
  employers: Employer[];
  /**
   * In the order projects.yaml lists them.
   */
  projects: Project[];
  skills: Skills;
  education: EducationList;
}
/**
 * The file profile.yaml.
 *
 * This interface was referenced by `CareerData`'s JSON-Schema
 * via the `definition` "profile".
 */
export interface Profile {
  name: Text;
  headline: Text;
  summary: Text;
  location: {
    city: Text;
    country: Text;
  };
  contact: PublicContactChannel;
}
/**
 * The Public Contact Channel.
 */
export interface PublicContactChannel {
  /**
   * The email alias.
   */
  email: string;
  github: Url;
  linkedin: Url;
}
/**
 * A file employers/<identifier>.yaml.
 *
 * This interface was referenced by `CareerData`'s JSON-Schema
 * via the `definition` "employer".
 */
export interface Employer {
  id: Identifier;
  name: Text;
  description: Text;
  url: Url;
  /**
   * Newest first once loaded, whatever the file order.
   *
   * @minItems 1
   */
  positions: [Position, ...Position[]];
}
/**
 * One title at one Employer. An absent end means current.
 *
 * This interface was referenced by `CareerData`'s JSON-Schema
 * via the `definition` "position".
 */
export interface Position {
  id: Identifier;
  title: Text;
  start: Month;
  end?: Month;
  location: Location;
  employmentType: "permanent" | "contract" | "part-time" | "co-op";
  workArrangement?: "on-site" | "hybrid" | "remote";
  skills?: SkillReferences;
  achievements?: Achievements;
}
/**
 * No finer than city and country.
 *
 * This interface was referenced by `CareerData`'s JSON-Schema
 * via the `definition` "location".
 */
export interface Location {
  city?: Text;
  country: Text;
}
/**
 * One claim. The sentence is its one canonical wording.
 *
 * This interface was referenced by `CareerData`'s JSON-Schema
 * via the `definition` "achievement".
 */
export interface Achievement {
  id: Identifier;
  sentence: Text;
  /**
   * Every quantity of the sentence, each exactly as the sentence writes it.
   *
   * @minItems 1
   */
  metrics?: [Text, ...Text[]];
}
/**
 * A file projects/<identifier>.yaml. The position is the Position it was done under: without one it is a side project. An absent end, with a start, means current.
 *
 * This interface was referenced by `CareerData`'s JSON-Schema
 * via the `definition` "project".
 */
export interface Project {
  id: Identifier;
  name: Text;
  description: Text;
  url?: Url;
  start?: Month;
  end?: Month;
  position?: Identifier;
  skills?: SkillReferences;
  achievements?: Achievements;
}
/**
 * This interface was referenced by `CareerData`'s JSON-Schema
 * via the `definition` "skill".
 */
export interface Skill {
  id: Identifier;
  name: Text;
  category: SkillCategory;
  /**
   * @minItems 1
   */
  aliases?: [Text, ...Text[]];
}
/**
 * An absent end means current.
 *
 * This interface was referenced by `CareerData`'s JSON-Schema
 * via the `definition` "education".
 */
export interface Education {
  id: Identifier;
  institution: Text;
  programme: Text;
  start: Month;
  end?: Month;
}

/**
 * The file data/generic-resume.yaml: the Generic Resume Selection. It is data, not Career Data: docs/SPEC.md section 2.
 */
export interface GenericResumeSelection {
  /**
   * Listed in the computed order of Career Data, newest first.
   */
  positions: SelectedPosition[];
}
export interface SelectedPosition {
  /**
   * A Position identifier.
   */
  id: string;
  /**
   * Achievement identifiers, in the order the resume shows them.
   */
  achievements: string[];
}

export type EntryKind =
  "employer" | "position" | "project" | "achievement" | "skill" | "education";

/**
 * The file data/identifiers.yaml: every identifier that Career Data has ever merged. It is the memory of the permanence check: docs/SPEC.md section 2.
 */
export interface IdentifierLedger {
  /**
   * Lines are compared with main only while this is unchanged. Changing it starts the ledger again, which is the owner's merge.
   */
  epoch: string;
  identifiers: LedgerEntry[];
}
export interface LedgerEntry {
  id: string;
  kind: EntryKind;
  /**
   * The entry is gone from Career Data. Its identifier is never used again.
   */
  retired?: true;
}
