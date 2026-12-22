import { defineConfig } from "vitest/config";

// Unit tests sit beside the code they test (docs/SPEC.md section 14).
export default defineConfig({
  test: {
    include: ["src/lib/**/*.test.ts", "checks/**/*.test.ts"],
  },
});
