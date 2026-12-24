// A fake private folder for the tests of the Application commands: fake
// Career Data, fake Tailorings, fake contact details and made-up
// companies. Nothing here reads private/ of the repo.

import fs from "node:fs";
import path from "node:path";
import { stringify } from "yaml";
import {
  fixtureCareer,
  fixtureFile,
  fixtureMonth,
} from "../../../checks/tailoring/fixtures.ts";
import type { ApplicationRecord } from "../career-data/load.ts";
import type { Repo } from "./repo.ts";

/** The commit name the fake repo gives. */
export const fakeCommit = "0123456789abcdef0123456789abcdef01234567";

export interface FakeRepo extends Repo {
  state: { changed: string[]; merged: boolean; commit: string };
}

/** A repo that is clean and merged until a test says otherwise. */
export function fakeRepo(): FakeRepo {
  const state = { changed: [] as string[], merged: true, commit: fakeCommit };
  return {
    state,
    changed: () => state.changed,
    merged: () => state.merged,
    commit: () => state.commit,
  };
}

/** A fake private folder under a work folder, with its contact file. */
export function fakePrivate(work: string) {
  const privateFolder = path.join(work, "private");
  const applications = path.join(privateFolder, "applications");

  /** Empty the folder and write the contact file again. */
  function reset(): void {
    fs.rmSync(privateFolder, { recursive: true, force: true });
    fs.mkdirSync(applications, { recursive: true });
    fs.writeFileSync(
      path.join(privateFolder, "contact.yaml"),
      'email: private@example.com\nphone: "+1 202 555 0143"\n',
    );
  }

  /** One Application folder: a record, a posting and a Tailoring fixture. */
  function application(
    name: string,
    record: Partial<ApplicationRecord> = {},
    fixture: string | undefined = "clean/full",
  ): string {
    const folder = path.join(applications, name);
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(
      path.join(folder, "application.yaml"),
      stringify({
        company: "Made Up Inc",
        role: "Staff Engineer",
        posting: "https://jobs.example/42",
        status: "drafting",
        ...record,
      }),
    );
    fs.writeFileSync(
      path.join(folder, "posting.md"),
      "---\nlink: https://jobs.example/42\n---\n\nA made-up posting.\n",
    );
    if (fixture !== undefined) {
      fs.copyFileSync(fixtureFile(fixture), path.join(folder, "tailoring.md"));
    }
    return folder;
  }

  return { privateFolder, applications, reset, application };
}

/** What every render in a test is given. */
export const fakeRender = {
  career: fixtureCareer,
  month: fixtureMonth,
  site: "https://site.example",
  timestamp: () => 1_700_000_000,
};
