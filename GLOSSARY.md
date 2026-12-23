# Portfolio

The public portfolio of a software engineer, and the private record of the job applications made from it.

## Language

**Career Data**:
The public, canonical record of the owner's professional history, from which every resume and the site are produced. It holds the profile, Employers, Positions, Projects, Achievements, skills and education.
_Avoid_: Content, CV data, experience data

**Employer**:
A company or client the owner worked for. An Employer has one or more Positions.
_Avoid_: Company, job, workplace

**Position**:
One title held at one Employer for one continuous date range. A promotion starts a new Position at the same Employer.
_Avoid_: Role (that word is kept for what an Application applies to), job, title

**Project**:
A distinct piece of work with its own name and outcome. It is done either under one Position or independently as a side project. Paid work under a title is a Position, never a Project. Client work the owner delivered through their own company, with no title held, is a Project.
_Avoid_: Side project (as a separate kind), contract, initiative

**Achievement**:
One discrete claim about what the owner did or caused, stated in one sentence. It belongs to exactly one Position or one Project, and is the smallest part of Career Data a Tailoring can select, reorder or reword.
_Avoid_: Bullet, highlight, accomplishment

**Generic Resume**:
The resume rendered from one fixed Selection of Career Data with no rewording and no Tailoring, published on the public site without Private Contact Details. It shows Employers and full-time Positions only, with no Projects section.
_Avoid_: Base resume, master resume, default resume

**Selection**:
The ordered choice of Positions, Projects and Achievements that one resume shows. The Generic Resume has one fixed Selection, and a Tailoring states one for its Application.
_Avoid_: Filter, subset, view

**Tailored Resume**:
A resume produced for one Application by applying a Tailoring to Career Data.
_Avoid_: Custom resume, targeted resume

**Cover Letter**:
A letter written for one Application, whose text is held in that Application's Tailoring. It is optional: an Application may have none, and the Generic Resume never has one.
_Avoid_: Letter, intro letter

**Tailoring**:
The reviewable document for one Application that states its Selection, its Rewordings, its choice of skills, and the Cover Letter text if there is one. It may select, reorder and reword Career Data but never add a claim that is not in it.
_Avoid_: Output, draft, prompt result, customization

**Rewording**:
The replacement text a Tailoring gives one Achievement or the profile summary. A Rewording of an Achievement stays one sentence under the same owner, keeps every metric of that Achievement verbatim and adds no number or named thing of its own.
_Avoid_: Rewrite, paraphrase, variant

**Case Study**:
The long-form page on the public site that tells the story of one Project. Only a Project chosen by the owner against a fixed bar has one, a Project has at most one, and every number in it must already exist as an Achievement of that Project.
_Avoid_: Project page, write-up, blog post

**Application**:
A private record of one role at one company that the owner is applying for or has applied for. It exists from the moment its Job Posting is saved, and holds the company, the role, the Job Posting, the Tailoring, a status, and once the owner has applied, the date applied and the Sent Documents.
_Avoid_: Submission, job, lead

**Application Status**:
The single current state of an Application: drafting, applied, interviewing, rejected, offer or withdrawn. Withdrawn covers a draft the owner abandoned as well as an Application the owner pulled out of. An Application that never gets an answer stays applied.
_Avoid_: Stage, pipeline, round

**Job Posting**:
The saved text of the role advertisement an Application responds to, kept alongside its original link.
_Avoid_: Job description, listing, JD

**Sent Documents**:
The exact Tailored Resume file, and the Cover Letter file if there is one, that were sent for an Application. They are frozen once the owner has approved them, together with the Tailoring and the Job Posting they came from, and an Application has at most one set.
_Avoid_: Version, output, draft

**Private Material**:
Everything that must never be committed to the public repository or published from it: Private Contact Details, home address, raw career material, Applications, Job Postings, Tailorings and Sent Documents.
_Avoid_: Secrets, personal data

**Private Contact Details**:
The phone number and personal email that appear only on Sent Documents.
_Avoid_: Contact info

**Public Contact Channel**:
The way a visitor to the public site reaches the owner. The visitor does not learn the Private Contact Details unless the owner chooses to reply.
_Avoid_: Contact info, email

**Agent Surface**:
What the public site publishes for a visitor's own AI agent to read, holding only what the pages show a human visitor.
_Avoid_: AI feature, AI integration, MCP

**Supported Agent**:
One of the AI coding agents the repo is set up for an authoring session in: Claude Code, Codex, Gemini CLI or Cursor. The reviewer is not one: it is always Claude Code.
_Avoid_: Claude (for any agent), AI tool, assistant

**Working File**:
The private Figma file where the owner and agents design the site and the resume layout. It never holds Private Contact Details.
_Avoid_: The Figma file, design file, source file

**Showcase File**:
The public Figma file that shows the finished design to a visitor, rebuilt from the Working File and never edited directly. It never holds Private Contact Details.
_Avoid_: The Figma file, public file, design file

**Audit**:
The periodic pass the owner makes by hand to keep the codebase current and to recheck what no merge gate checks. Nothing runs it on a schedule.
_Avoid_: Scheduled audit, manual audit, upkeep
