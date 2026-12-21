# Which existing career data standards are worth adopting?

Research for issue #7. Sources were read on 2026-12-18. Every claim links to the source that owns it. Where a source could not be reached, that is stated.

This file reports facts and trade-offs. The recommendation at the end is only a recommendation: the decision belongs to a later ticket with the owner.

## Short answer

No existing standard models an achievement as an addressable thing. In every schema surveyed, the achievements of a role are an array of plain strings or a single text field, with no identifier, no tags and no metrics. That is the one property a Tailoring needs most, because a Tailoring selects, reorders and rewords individual pieces of Career Data and must be checkable against them.

Recommendation (not a decision): define a small schema of our own for Career Data, with a stable identifier on every achievement, and treat the standards as export targets. JSON Resume is the export worth building first. schema.org JSON-LD is worth emitting on the site. Europass and HR Open are not worth adopting for this project.

## What the project needs from a schema

From `GLOSSARY.md` and the map's Notes:

1. One public source that feeds the site, the Generic Resume and every Tailored Resume.
2. Achievements that can be picked, reordered and reworded one at a time.
3. A check that a Tailoring adds no claim that is not in Career Data. A check like that needs to say which piece of Career Data each line of a Tailoring came from, so each piece needs a stable address that survives reordering and edits.
4. Validation, because the old site had loose frontmatter and none.

Point 3 is the test applied to each standard below.

## Comparison

| | JSON Resume | schema.org | Europass CV | HR Open (LER-RS) |
|---|---|---|---|---|
| Format | JSON Schema draft-07 | RDF vocabulary (JSON-LD, Microdata, RDFa) | XML Schema | JSON Schema draft-04, plus XSD |
| Current version | 1.11.0 (2026-11-23) | V30.1 (2026-09-16) | Not verified, see below | 4.5 final (2026-02-05), 4.6 release candidate |
| Roles | `work[]` | `Role` wrapping `Occupation` or `Organization` | `EmployerHistory` and `PositionHistory` | `employmentHistories[].positionHistories[]` |
| Projects | `projects[]` | No resume-shaped type (`CreativeWork` at best) | Not checked | No dedicated section found |
| Skills | `skills[]` with optional `id` | `skills`, `knowsAbout` | Yes, with ESCO code lists | `skills[]`, verifiable |
| Education | `education[]` | `alumniOf`, `hasCredential` | Yes | `educationAndLearnings[]` |
| Achievements | `highlights[]`, array of strings | None | One `Description` per position | `descriptions`, array of strings |
| Identifier on a role | No | `identifier` or `@id` | Not checked | Yes (`id`) |
| Identifier on an achievement | No | Not applicable | No | No |
| Metrics as data | No | No | No | No |
| Extension mechanism | `custom` object on entries | Any other vocabulary | Not checked | Not checked |
| Licence | MIT | Not checked | Design goal stated as open and royalty free, licence text not read | Custom royalty free licence agreement |

## JSON Resume

**What it is.** A community JSON Schema for a resume as one JSON document. The schema is draft-07, and its sections are `basics`, `objective`, `work`, `volunteer`, `education`, `awards`, `certificates`, `publications`, `skills`, `languages`, `interests`, `references`, `projects`, `meta` and `custom`. Source: [schema.json](https://github.com/jsonresume/jsonresume.org/blob/master/packages/schema/schema.json).

**Where it lives now.** The old `jsonresume/resume-schema` repository is archived. Its README says the schema moved to the `jsonresume/jsonresume.org` monorepo under `packages/schema`, and that the npm package `@jsonresume/schema` is unchanged. Source: [resume-schema README](https://github.com/jsonresume/resume-schema/blob/master/README.md).

**What it models.**

- A role (`work[]`) has `name`, `location`, `description`, `position`, `type`, `url`, `startDate`, `endDate`, `summary`, `highlights`, `keywords`, `skills` and `custom`.
- A project (`projects[]`) has `name`, `summary`, `description` (deprecated alias of `summary`), `highlights`, `keywords`, `startDate`, `endDate`, `url`, `roles`, `entity`, `type`, `skills` and `custom`.
- A skill (`skills[]`) has `name`, `id`, `level`, `keywords` and `custom`. Roles, projects, education and volunteer entries can list the skills they used by name or id.
- Dates are `YYYY`, `YYYY-MM` or `YYYY-MM-DD`.

Source for all of the above: [schema.json](https://github.com/jsonresume/jsonresume.org/blob/master/packages/schema/schema.json) and [SPEC.md](https://github.com/jsonresume/jsonresume.org/blob/master/packages/schema/SPEC.md).

**What it lacks for a Tailoring.**

- `highlights` is an array of strings. The schema's own example is "Increased profits by 20% from 2011-2012 through viral advertising". A highlight has no identifier, no tags and no structured metric. Source: [schema.json](https://github.com/jsonresume/jsonresume.org/blob/master/packages/schema/schema.json).
- A role or project has no identifier either. Only `skills[]` has an `id` field. The only address for a highlight is its position, such as `work[2].highlights[1]`, which changes whenever anything is reordered or inserted.
- Because a highlight is a string, there is nowhere to attach `custom` data to it. Extension data would have to sit on the parent entry and point at highlights by position.
- The gap is known upstream. An issue asking for tags on highlights, for the stated purpose of producing targeted resume variants, was closed on 2026-10-22 and folded into the skills model discussion. The schema as published still has string highlights. Source: [issue #303](https://github.com/jsonresume/jsonresume.org/issues/303).

**Validation and strictness.** The schema sets `additionalProperties: true` at the root and on every section entry, so a misspelled field name validates. The specification says unknown properties are valid and consumers must not fail on them. Source: [SPEC.md, sections 6 and 7](https://github.com/jsonresume/jsonresume.org/blob/master/packages/schema/SPEC.md). For a project whose stated problem is loose frontmatter with no validation, this means JSON Resume's schema alone would not catch typos. A stricter schema layered on top would be needed.

**Extension.** Since 1.4.0 an optional `custom` object is allowed at the root, in `basics` and on every section entry. Keys are free-form, tools should preserve it, and themes should not render it. Source: [SPEC.md, section 6](https://github.com/jsonresume/jsonresume.org/blob/master/packages/schema/SPEC.md) and [CHANGELOG.md](https://github.com/jsonresume/jsonresume.org/blob/master/packages/schema/CHANGELOG.md).

**Stability.** The specification promises that changes within 1.x are additive, with one stated exception: when a new field is defined, a document that already used that name with a different type stops validating. This happened once, with `work[].type` in 1.8.0. Source: [SPEC.md, section 8](https://github.com/jsonresume/jsonresume.org/blob/master/packages/schema/SPEC.md) and [CHANGELOG.md](https://github.com/jsonresume/jsonresume.org/blob/master/packages/schema/CHANGELOG.md).

The release pace changed sharply in 2026. Version 1.2.1 was published on 2024-08-06, 1.3.0 on 2026-06-13, and 1.8.0 through 1.11.0 were all published on 22 and 23 November 2026. Source: [npm registry metadata](https://registry.npmjs.org/@jsonresume/schema). Some maintainer comments that close schema issues are signed "Codex" or "AI" ([issue #303](https://github.com/jsonresume/jsonresume.org/issues/303)). Read together, the schema is under active and fast revision. That is good for liveness and a reason not to make it the internal source of truth.

**Tooling and ecosystem.**

- `resume-cli` is published from the same monorepo. Its latest version is 3.11.0, published 2026-12-12. Source: [npm registry metadata](https://registry.npmjs.org/resume-cli).
- Downloads in the week ending 2026-12-17: 2,902 for `@jsonresume/schema` and 1,991 for `resume-cli`. Source: npm downloads API ([schema](https://api.npmjs.org/downloads/point/last-week/@jsonresume/schema), [cli](https://api.npmjs.org/downloads/point/last-week/resume-cli)).
- A GitHub search for repositories with `jsonresume-theme` in the name returned 348 results on 2026-12-18. Source: [GitHub search](https://github.com/search?q=jsonresume-theme+in%3Aname&type=repositories).
- The monorepo also holds a validator, a conformance suite, converters, a Rust implementation and a hosted registry. Source: [monorepo packages directory](https://github.com/jsonresume/jsonresume.org/tree/master/packages) and [CHANGELOG.md](https://github.com/jsonresume/jsonresume.org/blob/master/packages/schema/CHANGELOG.md).
- Not verified: whether applicant tracking systems or job boards accept JSON Resume files as an upload format. No primary source for that was found.

The theme ecosystem matters less here than it looks. The map's Notes say design is the owner's call and rendering is a pure function the project owns, so third-party themes are not on the path.

## schema.org

**What it is.** A shared vocabulary for structured data on web pages. The pages read were version V30.1, dated 2026-09-16. Source: [schema.org/Person](https://schema.org/Person).

**What it models.**

- `Person` has `jobTitle`, `worksFor`, `hasOccupation`, `alumniOf`, `hasCredential`, `knowsAbout`, `skills`, `award`, `affiliation` and `memberOf`. Source: [schema.org/Person](https://schema.org/Person).
- `Occupation` has `responsibilities`, `skills`, `qualifications`, `experienceRequirements`, `educationRequirements`, `occupationalCategory`, `occupationLocation` and `estimatedSalary`. The page says to use `Role` to express dates for past professions. Source: [schema.org/Occupation](https://schema.org/Occupation).
- `EmployeeRole` inherits `roleName`, `startDate` and `endDate` from `Role`. Source: [schema.org/EmployeeRole](https://schema.org/EmployeeRole).

**What it lacks.** There is no property for an achievement or accomplishment on `Person`, `Occupation` or `Role`. `Occupation` describes what a kind of job requires, not what one person did in it. `award` is plain text. Source: the three pages above. schema.org is a vocabulary for describing a page to machines, not a document format with required fields, so it gives no validation of the kind the project needs.

**What consumes it.** Google documents support for `ProfilePage` markup with a `Person` as `mainEntity`. The properties it lists are `name`, `alternateName`, `description`, `identifier`, `image`, `sameAs` and interaction statistics. It does not mention work history, occupation or skills. Source: [Google Search Central, ProfilePage](https://developers.google.com/search/docs/appearance/structured-data/profile-page). So career history expressed in schema.org terms is valid markup, but no documented Google feature reads it.

**Fit.** An output of the site build, not a storage format. A `ProfilePage` with a `Person` is cheap to generate from Career Data and is the only part with a documented consumer.

## Europass

Europass has two data models that are easy to confuse.

**European Learning Model (ELM).** The official page describes it as the data model for learning concepts in Europass: qualifications, accreditations, learning opportunities and digital credentials. ELM v3 is the supported version. Source: [Europass, European Learning Model](https://europass.europa.eu/en/qdr-european-learning-model). It is aimed at institutions that issue or publish credentials. The page does not describe CVs, roles or achievements. It is out of scope.

**Europass CV schema.** The official schema documentation, "ECV Schema Documentation v3.0.0" (DG EMPL, 2020), states that the Europass CV model is based on the HR Open Standards and EURES specifications, and lists the namespaces it uses: Europass, EURES, HR Open (`hr-xml.org/3`) and OAGIS 9. The root element is `Candidate`. Work experience is `CandidateProfile/EmploymentHistory/EmployerHistory/PositionHistory`, and a `PositionHistory` has a position title (with an ESCO occupations code list), an employment period, and one optional `Description`. Source: [ECV Schema Documentation v3.0.0](https://europass.europa.eu/system/files/2020-08/ECV_Schema_Documentation_v3.0.0_20200602.pdf). The text was extracted from the PDF with a rough script, so the element names are reliable and anything subtler should be rechecked against the PDF.

So a role in Europass has one free-text description. There is no list of achievements at all, let alone an addressable one.

**Older schema.** The Interoperable Europe catalogue lists "Europass XML Schema v3.0" as archived, with a final release dated 2013-05-21. Source: [Interoperable Europe](https://interoperable-europe.ec.europa.eu/collection/employment-and-working-conditions/solution/europass-xml-schema-v30). This is the earlier, pre-2020 format.

**Not verified.**

- The current schema version. The official Europass interoperability pages ([one](https://europass.europa.eu/en/eportfolio-interoperability), [two](https://europass.europa.eu/en/europass-interoperability)) returned HTTP 403 to automated requests. Search result snippets for those two pages disagreed (4.0.1 on one, 3.4.0 on the other). Neither was confirmed.
- Whether a current official JSON form or public API exists.
- An unofficial repository states that the format the current editor imports and exports is not officially published and that its XSD was reverse engineered. Source: [J0ker98/europass-cv](https://github.com/J0ker98/europass-cv). This conflicts with the official PDF above describing the same structure, and was not resolved. It is a secondary source with 2 stars, cited only to flag the conflict.

**Fit.** XML, built for exchanging candidates between public employment services, with coarser granularity than JSON Resume. Useful only if the owner wants to import a CV into the Europass editor, which is not a stated goal.

## HR Open Standards

**What it is.** A consortium standard for exchanging HR data between systems (recruiting, payroll, benefits, screening and more). The 4.5 final release is dated 2026-02-05 and a 4.6 release candidate is dated October 2026. Releases are zip downloads from the consortium site. Source: [HR Open Standards downloads](https://www.hropenstandards.org/standards). Work in progress and working repositories are for members. Source: [standards downloads overview](https://www.hropenstandards.org/standards-downloads).

The 4.5 release zip was downloaded and read. It holds 721 JSON files and 360 XSD files. The findings below come from the files inside it. Source: [4.5 release zip](https://hropentech.org/standards/4.5-build-2026-02-05.zip).

**The resume part: LER-RS.** The Learning and Employment Record Resume Standard is in `recruiting/json/LER-RSType.json`. Its sections are `person`, `narratives`, `employmentHistories`, `educationAndLearnings`, `certifications`, `licenses`, `skills`, `employmentPreferences`, `positionPreferences`, `communication`, `attachments` and a related `job`. The schemas are JSON Schema draft-04.

**What it models.**

- A role is `employmentHistories[].positionHistories[]`, with `title`, `start`, `end`, `current`, `organization`, `location`, `jobCategories`, `jobLevels` and a work relationship code (`common/json/profile/EmployerHistoryType.json`).
- Every history entry has an `id` and a `descriptions` field that is an array of strings (`common/json/profile/BaseHistoryType.json`).
- The distinguishing feature is verification. An employment history, education entry, certification, licence or skill can carry `verifications`, each either a verifying organization, an external reference or a W3C Verifiable Credential (`recruiting/json/ler-rs/VerifiableEmploymentHistoryType.json`). The release bundles the 1EdTech Open Badges 3.0 and CLR 2.0 credential schemas. The release notes say an LER-RS can itself be a Verifiable Credential (`recruiting/README.md`).

**What it lacks.** Achievements are the `descriptions` string array. In the bundled sample `LER-RS_UC5_share_resume_with_ats.json`, a whole bullet list sits inside one string. The word "achievement" appears only in the Open Badges sense, meaning a credential someone else issued. There is no identifier, tag or metric on an individual description. A role does have an `id`, which JSON Resume lacks.

**Licence.** The release ships its own licence agreement. It grants a non-exclusive, worldwide, royalty free licence to use, reproduce, distribute and prepare derivative works, and requires anyone who distributes the work or a derivative to pass on a copy of the agreement (`LICENSE.md`, section 2). This is not a standard open source licence, and a public repository that vendored the schemas would need to carry it. This is a reading of the text, not legal advice.

**Tooling.** No public open source tooling for LER-RS was found. The one public repository under the consortium's GitHub organization that a search returned was for API specifications. Not verified: which applicant tracking systems accept LER-RS documents from an individual applicant.

**Fit.** Built for system to system exchange between vendors, with verifiable credentials as its main idea. Large, draft-04, and no finer grained than JSON Resume where it matters.

## Others, checked briefly

These were not named in the ticket. They are here because one of them comes closest to structured achievements.

- **Manfred Awesomic CV (MAC).** A JSON Schema (draft 2019-09) for developer CVs. A role has `challenges`, an array of objects with a required `description` and an `actions` string array, plus `competences` typed as tool, technology, practice, hardware or domain. This is the only schema found where an achievement is an object and not a string. It still has no identifier on a challenge. Latest release v0.6, published 2024-11-06. Licence CC-BY-SA-4.0. Source: [getmanfred/mac schema](https://github.com/getmanfred/mac/blob/master/schema/schema.json) and [repository](https://github.com/getmanfred/mac).
- **FRESH.** Last push to the schema repository was 2019-02-08. Dormant. Source: [fresh-standard/fresh-resume-schema](https://github.com/fresh-standard/fresh-resume-schema).
- **RenderCV.** A resume renderer with its own YAML input and a generated JSON Schema. Active, last push 2026-12-14. An experience entry has `company`, `position`, dates, `location`, `summary` and `highlights`, where `highlights` is an array of strings. It is an input format for one tool, not an interchange standard. Source: [rendercv schema.json](https://github.com/rendercv/rendercv/blob/main/schema.json).
- **YAMLResume.** Another renderer with its own schema, active, last push 2026-12-12. Not examined further. Source: [yamlresume/yamlresume](https://github.com/yamlresume/yamlresume).

## The three paths

### Adopt one as the source format

Only JSON Resume is a realistic candidate. The others are XML, vendor exchange formats, or tied to one rendering tool.

- For: familiar field names, a published specification with a compatibility promise, a validator, existing sample data and converters.
- Against: no identifier on a role, project or highlight. Highlights are strings, so identifiers, tags and metrics cannot be attached to them inside the standard. The workaround is a parallel structure under an entry's `custom` object that refers to highlights by position, which breaks silently when highlights are reordered. The standard schema also accepts any unknown field, so a stricter schema of our own is needed regardless. At that point the file is JSON Resume in name and a private format in practice.
- Against: the site needs content JSON Resume has no place for, such as Case Study prose and its link to a project.

### Own schema, map to a standard for export

- For: the achievement can be a first-class object with a stable identifier, which is what the Tailoring check needs. Validation can be strict. Case Studies and anything else site-specific fit naturally.
- For: export is a pure function of Career Data, which matches the map's rule that rendering has no model in its path. A JSON Resume export loses nothing a consumer of that format expects: each achievement becomes one string in `highlights`.
- For: the internal format is insulated from upstream changes. JSON Resume shipped nine minor versions between June and November 2026.
- Against: a schema to design and maintain, and an export mapping to keep in step with the target.
- Against: no free themes or tools read the internal format. This costs little, since the project owns its rendering.

### Ignore them all

- For: least work now.
- Against: gives up a `resume.json` export and JSON-LD on the site, both of which are small pure functions once Career Data is structured. It also gives up proven field names, which cost nothing to borrow.

## Recommendation

This is a recommendation for the later decision ticket, not a decision.

1. **Own schema for Career Data, with JSON Resume's vocabulary where it fits.** Borrow section and field names (`work`, `projects`, `skills`, `highlights`, `startDate`, `endDate`, `summary`, `keywords`) so the mapping is obvious, and make each achievement an object with a stable identifier. What else an achievement carries (tags, skills, metrics) is a design question for the schema ticket.
2. **Export JSON Resume from it.** A deterministic `resume.json` gives interoperability with the one ecosystem that has real tooling, and is a visible, cheap signal to the primary reader.
3. **Emit schema.org JSON-LD on the site**, at least `ProfilePage` with `Person`, as part of the site build. Treat richer career markup as optional, since no documented consumer reads it.
4. **Skip Europass and HR Open.** Neither is finer grained than JSON Resume, both are built for institutional exchange, and nothing in the project's goals needs them. If a Europass import is ever wanted, it is one more export function.

Facts the decision should weigh:

- No surveyed standard gives an achievement an identifier. This holds for all four named in the ticket.
- JSON Resume is alive and moving fast, with additive changes within 1.x and one documented exception.
- JSON Resume's `custom` object exists, but cannot attach to an individual highlight.
- Manfred's MAC shows one prior shape for a structured achievement (a challenge with actions), which may be useful input when the schema is designed.

## Open items

- Current Europass CV schema version and whether an official JSON form or API exists. The official pages blocked automated access.
- Whether any applicant tracking system accepts JSON Resume or LER-RS uploads from an individual. No primary source found either way.
- The schema.org licence terms and the Europass schema licence terms were not read.
