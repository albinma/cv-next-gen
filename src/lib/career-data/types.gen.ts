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
  /**
   * Skill identifiers, in the order the resume shows them within a category.
   */
  skills: string[];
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

/**
 * generic is the Generic Resume. tailored is a Tailored Resume.
 */
export type ResumeKind = "generic" | "tailored";

/**
 * The one document a resume template reads: Career Data with a Selection applied, and nothing left to decide. Values are as Career Data holds them, and the template formats them. docs/SPEC.md section 6.
 */
export interface ResolvedResume {
  kind: ResumeKind;
  name: string;
  headline: string;
  summary: string;
  location: ResolvedLocation;
  publicContact: ResolvedPublicContact;
  contact?: ResolvedPrivateContact;
  /**
   * Newest first. Only Employers with a selected Position.
   */
  employers: ResolvedEmployer[];
  /**
   * The Projects section: side projects only, in the order the Selection gives. Only a Tailored Resume may have one.
   *
   * @minItems 1
   */
  projects?: [ResolvedProject, ...ResolvedProject[]];
  /**
   * The selected Skills by category, each in the order the Selection gives.
   */
  skills: ResolvedSkillGroup[];
  education: ResolvedEducation[];
}
/**
 * This interface was referenced by `ResolvedResume`'s JSON-Schema
 * via the `definition` "location".
 */
export interface ResolvedLocation {
  city?: string;
  country: string;
}
/**
 * What the top of page one shows of the Public Contact Channel. A Tailored Resume has no alias here: the Private Contact Details take its place.
 */
export interface ResolvedPublicContact {
  email?: string;
  site: string;
  github: string;
  linkedin: string;
}
/**
 * Private Contact Details. Only a Tailored Resume carries them, and it is only ever written under private/.
 */
export interface ResolvedPrivateContact {
  email: string;
  phone: string;
}
export interface ResolvedEmployer {
  name: string;
  description: string;
  url: string;
  /**
   * Newest first.
   *
   * @minItems 1
   */
  positions: [ResolvedPosition, ...ResolvedPosition[]];
}
/**
 * An absent end means current.
 */
export interface ResolvedPosition {
  title: string;
  start: string;
  end?: string;
  location: ResolvedLocation;
  employmentType: "permanent" | "contract" | "part-time" | "co-op";
  workArrangement?: "on-site" | "hybrid" | "remote";
  /**
   * The sentences, in the order the Selection gives.
   */
  achievements: string[];
}
export interface ResolvedProject {
  name: string;
  description: string;
  url?: string;
  /**
   * The sentences, in the order the Selection gives.
   */
  achievements: string[];
}
export interface ResolvedSkillGroup {
  category:
    "language" | "framework" | "data" | "infrastructure" | "ai" | "practice";
  /**
   * @minItems 1
   */
  names: [string, ...string[]];
}
/**
 * An absent end means current.
 */
export interface ResolvedEducation {
  institution: string;
  programme: string;
  start: string;
  end?: string;
}

/**
 * The one document the Cover Letter template reads: the top of page one as the Tailored Resume shows it, the furniture and the text. It always carries Private Contact Details, so it is only ever written under private/. docs/SPEC.md section 6.
 */
export interface ResolvedCoverLetter {
  name: string;
  location: ResolvedLetterLocation;
  publicContact: ResolvedLetterPublicContact;
  contact: ResolvedLetterPrivateContact;
  greeting: string;
  /**
   * The Cover Letter text, one entry per paragraph, each on one line.
   *
   * @minItems 1
   */
  paragraphs: [string, ...string[]];
  closing: string;
}
export interface ResolvedLetterLocation {
  city?: string;
  country: string;
}
/**
 * The site and the profile links. No alias: the Private Contact Details take its place.
 */
export interface ResolvedLetterPublicContact {
  site: string;
  github: string;
  linkedin: string;
}
/**
 * Private Contact Details.
 */
export interface ResolvedLetterPrivateContact {
  email: string;
  phone: string;
}

/**
 * The front matter of a tailoring.md file: the Selection, the Rewordings, the summary, the Skills list and the Cover Letter furniture. The body of the file is the Cover Letter text. It is data, not Career Data: docs/SPEC.md section 8.
 */
export interface Tailoring {
  /**
   * Listed in the computed order of Career Data, newest first. Any Position may be left out.
   */
  positions: TailoredPosition[];
  /**
   * The Projects section: side projects only, in the order the resume shows them. Absent means no section.
   */
  projects?: TailoredProject[];
  /**
   * The Skills the resume shows, in order within a category. An entry is a Skill identifier, or an identifier with the alias to show in place of the display name.
   */
  skills: (string | TailoredSkill)[];
  rewordings?: Rewordings;
  /**
   * The Rewording of the profile summary. Absent means the canonical summary.
   */
  summary?: string;
  coverLetter?: CoverLetterFurniture;
}
export interface TailoredPosition {
  /**
   * A Position identifier.
   */
  id: string;
  /**
   * Identifiers of Achievements of this Position, or of a Project done under it, in the order the resume shows them.
   */
  achievements: string[];
}
export interface TailoredProject {
  /**
   * The identifier of a Project with no Position.
   */
  id: string;
  /**
   * Identifiers of Achievements of this Project, in the order the resume shows them.
   */
  achievements: string[];
}
export interface TailoredSkill {
  id: string;
  /**
   * One of the aliases of the Skill, exactly as Career Data lists it.
   */
  alias: string;
}
/**
 * Achievement identifier to Rewording: one sentence on one line. An Achievement with none renders its canonical sentence.
 */
export interface Rewordings {
  [k: string]: string;
}
/**
 * The Cover Letter furniture: the two lines around the Cover Letter text. The check never reads it. A Tailoring with Cover Letter text needs both, and the letter shows no date.
 */
export interface CoverLetterFurniture {
  /**
   * The line above the text, as the letter shows it: Dear hiring team,
   */
  greeting: string;
  /**
   * The line below the text, above the owner's name: Kind regards,
   */
  closing: string;
}

/**
 * The Application Status. The owner changes it by hand. The only automated change is the one `pnpm app approve` makes, from drafting to applied.
 */
export type ApplicationStatus =
  "drafting" | "applied" | "interviewing" | "rejected" | "offer" | "withdrawn";

/**
 * The file application.yaml of one Application folder: the record, and the only copy of the Application Status. It is Private Material, and only this schema is public: docs/SPEC.md section 9.
 */
export interface ApplicationRecord {
  /**
   * The company applied to, as the owner writes it. `pnpm app approve` asks the owner to type it.
   */
  company: string;
  /**
   * The role applied for, as the Job Posting names it.
   */
  role: string;
  /**
   * The original link of the Job Posting.
   */
  posting: string;
  status: ApplicationStatus;
  /**
   * The date applied, written YYYY-MM-DD. Absent until `pnpm app approve` sets it.
   */
  applied?: string;
  /**
   * Where the lead came from: a referral, a recruiter, a job board. Free text.
   */
  source?: string;
  /**
   * Free text.
   */
  notes?: string;
}

/**
 * The file manifest.yaml of one sent/ folder: what the Sent Documents were rendered from, and a hash of every other file in the folder. `pnpm app approve` writes it and `pnpm app list` checks the folder against it: docs/SPEC.md section 9.
 */
export interface SentManifest {
  /**
   * The Career Data commit: HEAD when the Sent Documents were rendered.
   */
  commit: string;
  /**
   * The Typst version that rendered the Sent Documents.
   */
  typst: string;
  /**
   * The approval time, in UTC, written YYYY-MM-DDTHH:MM:SSZ.
   */
  approved: string;
  /**
   * The SHA-256 hash of every file in the folder but this one, by file name.
   */
  files: {
    [k: string]: string;
  };
}
