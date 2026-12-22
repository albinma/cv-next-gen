import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runSteps, selectSteps, steps, type Step } from "./verify.ts";

const root = path.join(import.meta.dirname, "..", "..");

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

describe("selectSteps", () => {
  it("returns every step when no name is given", () => {
    expect(selectSteps([pass, fail], [])).toEqual([pass, fail]);
  });

  it("returns only the named steps", () => {
    expect(selectSteps([pass, fail], ["fail"])).toEqual([fail]);
  });

  it("rejects a name that is not a step", () => {
    expect(() => selectSteps([pass, fail], ["typo"])).toThrow("typo");
  });
});

describe("steps", () => {
  it("are exactly the jobs of the CI workflow", () => {
    const file = path.join(root, ".github", "workflows", "ci.yml");
    const matrix = /^ +step:\s*\[([^\]]+)\]/m.exec(
      fs.readFileSync(file, "utf8"),
    );
    const jobs = matrix?.[1]
      ?.split(",")
      .map((name) => name.trim())
      .filter((name) => name !== "");
    expect(jobs).toEqual(steps.map((step) => step.name));
  });

  it("runs only package scripts that exist", () => {
    const file = path.join(root, "package.json");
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
