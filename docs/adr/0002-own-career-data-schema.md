# Own Career Data schema instead of JSON Resume

Career Data uses its own schema, not JSON Resume or any other published standard. A Tailoring has to select, reorder and reword individual Achievements, and a check has to prove it added no claim, so every Achievement needs a stable identifier and its metrics recorded beside it. No surveyed standard can express that: JSON Resume, HR Open and Europass all hold achievements as plain strings or one block of free text, and JSON Resume accepts unknown fields, so typos validate.

We borrow JSON Resume field names where they fit and generate a JSON Resume file as a build output, so tooling that expects the standard still works. The export is lossy on purpose and is never edited by hand.

## Considered Options

- **JSON Resume as the source format**: rejected. Highlights are bare strings with no identifier, extension data cannot attach to a single highlight, and the schema shipped nine minor versions in six months.
- **JSON Resume plus a side file of identifiers**: rejected. Two files that must stay aligned by array position break the first time an Achievement is reordered.
- **HR Open or Europass**: rejected. Both target vendor exchange, neither makes an achievement addressable.

Research: `docs/research/career-data-standards.md` on the `research/career-data-standards` branch.
