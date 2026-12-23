// The isolation rule of docs/SPEC.md section 13, held as a test: no job
// that checks out pull request code or installs the project's dependencies
// holds a secret.

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const root = path.join(import.meta.dirname, "..", "..");
const read = (...parts: string[]) =>
  fs.readFileSync(path.join(root, ...parts), "utf8");

interface Step {
  uses?: string;
  run?: string;
  with?: Record<string, unknown>;
  env?: Record<string, string>;
}
interface Job {
  environment?: { name: string; deployment?: boolean };
  permissions?: Record<string, string>;
  steps: Step[];
}
interface Workflow {
  on: Record<string, unknown>;
  permissions: Record<string, string>;
  concurrency: { "cancel-in-progress": boolean };
  jobs: Record<string, Job>;
}

const workflow = (name: string): Workflow =>
  parse(read(".github", "workflows", name));

const holdsSecret = (job: Job) => JSON.stringify(job).includes("secrets.");

/** What a job that holds the deploy token must look like. */
function expectLockedDown(job: Job) {
  expect(job.environment?.name).toBe("production");
  for (const step of job.steps) {
    // main, and only main: no checkout names a commit or a branch.
    if (step.uses?.startsWith("actions/checkout@")) {
      expect(step.with).toEqual({ "persist-credentials": false });
    }
    // The toolchain is Node and pnpm, never the whole pin file.
    if (step.uses?.startsWith("jdx/mise-action@")) {
      expect(step.with).toEqual({ install_args: "node pnpm" });
    }
    const run = step.run ?? "";
    // pnpm only ever works in the directory that holds Wrangler alone, and
    // the one install there runs no install script.
    for (const line of run.split("\n").filter((l) => /\bpnpm\b/.test(l))) {
      expect(line).toContain('pnpm --dir "$RUNNER_TEMP/wrangler" ');
    }
    if (/\binstall\b/.test(run)) {
      expect(run).toContain("install --frozen-lockfile --ignore-scripts");
    }
    expect(run).not.toMatch(/\b(npm|npx|pnpx|dlx|build|verify "\$STEP")\b/);
    // The token reaches Wrangler and no other step.
    if (JSON.stringify(step.env ?? {}).includes("secrets.")) {
      expect(Object.keys(step.env ?? {})).toContain("CLOUDFLARE_API_TOKEN");
      expect(run).toMatch(/exec wrangler (deploy|preview)/);
      expect(run).not.toMatch(/\bnode\b/);
    }
  }
}

describe("deploy.yml", () => {
  const deploy = workflow("deploy.yml");

  it("runs from main after CI, with no permission to start from", () => {
    expect(Object.keys(deploy.on)).toEqual(["workflow_run"]);
    expect(deploy.on.workflow_run).toEqual({
      workflows: ["CI"],
      types: ["completed"],
    });
    expect(deploy.permissions).toEqual({});
  });

  it("never cancels a run that has started", () => {
    expect(deploy.concurrency["cancel-in-progress"]).toBe(false);
  });

  it("keeps the deploy token away from the project's dependencies", () => {
    const holders = Object.entries(deploy.jobs).filter(([, job]) =>
      holdsSecret(job),
    );
    expect(holders.map(([name]) => name)).toEqual(["preview", "deploy"]);
    for (const [, job] of holders) expectLockedDown(job);
  });

  it("builds in a job that holds nothing", () => {
    const { build } = deploy.jobs;
    expect(build?.environment).toBe(undefined);
    expect(JSON.stringify(build)).not.toMatch(/secrets\.|vars\./);
    expect(build?.permissions).toEqual({ contents: "read" });
    expect(build?.steps.map((step) => step.run)).toContain("pnpm build");
  });

  it("does not record a preview as a production deployment", () => {
    expect(deploy.jobs.preview?.environment?.deployment).toBe(false);
    expect(deploy.jobs.deploy?.environment?.deployment).toBe(undefined);
  });

  it("extracts the built site outside the workspace", () => {
    const downloads = Object.values(deploy.jobs)
      .flatMap((job) => job.steps)
      .filter((step) => step.uses?.startsWith("actions/download-artifact@"));
    expect(downloads).toHaveLength(2);
    for (const step of downloads) {
      expect(step.with?.path).toBe("${{ runner.temp }}/site/dist");
    }
  });
});

describe("preview-cleanup.yml", () => {
  const cleanup = workflow("preview-cleanup.yml");

  it("runs from main when a pull request closes", () => {
    expect(cleanup.on).toEqual({ pull_request_target: { types: ["closed"] } });
    expect(cleanup.permissions).toEqual({});
    expect(cleanup.concurrency["cancel-in-progress"]).toBe(false);
  });

  it("keeps the deploy token away from the pull request", () => {
    const job = cleanup.jobs.remove;
    if (job === undefined) throw new Error("No job named remove");
    expectLockedDown(job);
    expect(job.environment?.deployment).toBe(false);
    expect(job.permissions).toEqual({ contents: "read" });
    // The number is all a step takes from the pull request.
    const taken = JSON.stringify(job.steps).match(
      /github\.event\.pull_request\.[\w.]+/g,
    );
    expect(taken).toEqual(["github.event.pull_request.number"]);
  });
});

describe("ci.yml", () => {
  it("uploads the built site of a pull request, in a job with no secret", () => {
    const ci = workflow("ci.yml");
    const verify = ci.jobs.verify;
    const upload = verify?.steps.find((step) =>
      step.uses?.startsWith("actions/upload-artifact@"),
    );
    expect(upload?.with).toMatchObject({ name: "site", path: "dist" });
    expect(verify?.environment).toBe(undefined);
    expect(JSON.stringify(verify)).not.toContain("secrets.");
  });
});

describe("checks/deploy", () => {
  it("imports nothing but Node's own modules", () => {
    for (const name of ["smoke.ts", "preview.ts", "wrangler.ts"]) {
      expect(read("checks", "deploy", name)).not.toMatch(/from "(?!node:)/);
    }
  });
});
