import js from "@eslint/js";
import astro from "eslint-plugin-astro";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  // Vendored skills are never edited here, and .claude/skills/ is their copy.
  globalIgnores([
    ".agents/skills/",
    ".claude/skills/",
    "dist/",
    ".astro/",
    ".wrangler/",
    "test-results/",
  ]),
  js.configs.recommended,
  tseslint.configs.strict,
  astro.configs.recommended,
  {
    files: ["**/*.{js,mjs,ts}"],
    languageOptions: { globals: globals.node },
  },
  {
    // The clock lint (docs/SPEC.md section 11): nothing the build emits
    // depends on when it ran. Logic that needs a date takes it as an argument.
    // The Tailoring check takes its month as an argument for the same
    // reason: the same input always gives the same answer (section 8).
    files: [
      "checks/tailoring/**",
      "src/lib/agent-surface/**",
      "src/lib/application/**",
      "src/lib/resume/**",
      "src/lib/site/**",
      "src/lib/tailoring/**",
      "src/site/**",
    ],
    ignores: ["**/*.test.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.object.name='Date'][callee.property.name='now']",
          message:
            "The build never reads the clock. Take the date as an argument.",
        },
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message:
            "The build never reads the clock. Take the date as an argument.",
        },
      ],
    },
  },
);
