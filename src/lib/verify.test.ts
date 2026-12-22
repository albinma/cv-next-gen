import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runSteps, steps, type Step } from "./verify.ts";

const pass: Step = { name: "pass", pnpm: ["run", "pass"] };
const fail: Step = { name: "fail", pnpm: ["run", "fail"] };
const run = (step: Step) => step.name !== "fail";

describe("runSteps", () => {
  it("returns no failure when every step passes", () => {
    expect(runSteps([pass, pass], run)).toEqual([]);
  });

  it("names each step that fails", () => {
    expect(runSteps([pass, fail], run)).toEqual(["fail"]);
  });

  it("runs the steps after a failing one", () => {
    const ran: string[] = [];
    runSteps([fail, pass], (step) => {
      ran.push(step.name);
      return run(step);
    });
    expect(ran).toEqual(["fail", "pass"]);
  });
});

describe("steps", () => {
  it("runs only package scripts that exist", () => {
    const file = path.join(import.meta.dirname, "..", "..", "package.json");
    const scripts = Object.keys(
      JSON.parse(fs.readFileSync(file, "utf8")).scripts,
    );
    const named = steps
      .filter((step) => step.pnpm[0] === "run")
      .map((step) => step.pnpm[1]);
    expect(named.length).toBeGreaterThan(0);
    for (const name of named) expect(scripts).toContain(name);
  });
});
