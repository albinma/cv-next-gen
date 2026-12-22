// The rules of docs/agents/commits.md. lefthook runs this on every local
// commit, and CI runs it on the pull request title and on each commit.

/**
 * Only the first letter of the subject must be lowercase, so glossary terms
 * keep their capitals after the first word.
 *
 * @param {Record<string, unknown>} parsed the parsed message
 * @returns {[boolean, string]}
 */
function subjectFirstLetterLowercase(parsed) {
  const first = String(parsed.subject ?? "").charAt(0);
  return [
    first === first.toLowerCase(),
    "the subject must start with a lowercase letter",
  ];
}

export default {
  // type(scope)!: subject, with the scope and the "!" optional.
  parserPreset: {
    parserOpts: {
      headerPattern: /^(\w+)(?:\(([^()]+)\))?!?: (\S.*)$/,
      headerCorrespondence: ["type", "scope", "subject"],
    },
  },
  plugins: [
    {
      rules: { "subject-first-letter-lowercase": subjectFirstLetterLowercase },
    },
  ],
  rules: {
    "type-empty": [2, "never"],
    "type-enum": [
      2,
      "always",
      [
        "feat",
        "fix",
        "docs",
        "style",
        "refactor",
        "perf",
        "test",
        "build",
        "ci",
        "chore",
        "revert",
      ],
    ],
    "subject-empty": [2, "never"],
    "subject-first-letter-lowercase": [2, "always"],
    "subject-full-stop": [2, "never", "."],
    "header-max-length": [2, "always", 72],
    "body-leading-blank": [2, "always"],
  },
  // Merge commits are written by git, not by the author. Nothing else is
  // skipped: a revert is written as "revert: ...", so commitlint's own list
  // of ignored messages is off.
  defaultIgnores: false,
  ignores: [(message) => message.startsWith("Merge ")],
  helpUrl: "docs/agents/commits.md",
};
