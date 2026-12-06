import { describe, expect, it } from "vitest";
import { parseChecks, parsePullRequest } from "./pr";

const pullRequest = {
  number: 286,
  title: "Rapprocher le shell",
  url: "https://github.com/Herrscherd/herrscher-desktop/pull/286",
  state: "open",
  draft: true,
  merge: "clean",
  head: "feat/main-shell",
  base: "master",
  headSha: "2476632aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  unrecorded: false,
};

describe("parsePullRequest", () => {
  it("reads the pull request the session is recorded against", () => {
    expect(parsePullRequest(JSON.stringify(pullRequest))).toEqual({
      number: 286,
      title: "Rapprocher le shell",
      url: "https://github.com/Herrscherd/herrscher-desktop/pull/286",
      state: "open",
      draft: true,
      head: "feat/main-shell",
      base: "master",
      headSha: "2476632aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    });
  });

  it("names an unrecognised state as unknown instead of guessing", () => {
    expect(parsePullRequest(JSON.stringify({ ...pullRequest, state: "queued" }))?.state).toBe(
      "unknown",
    );
  });

  it("rejects a reply without a pull request number", () => {
    expect(parsePullRequest(JSON.stringify({ ...pullRequest, number: 0 }))).toBeNull();
    expect(parsePullRequest("session n'a pas de pull request")).toBeNull();
  });
});

describe("parseChecks", () => {
  it("keeps each check with its status and conclusion", () => {
    const checks = parseChecks(
      JSON.stringify([
        { name: "build", status: "completed", conclusion: "success", url: "https://ci/1" },
      ]),
    );
    expect(checks).toEqual([
      { name: "build", status: "completed", conclusion: "success", url: "https://ci/1" },
    ]);
  });

  it("returns an empty list when the pull request has no checks", () => {
    expect(parseChecks("[]")).toEqual([]);
  });

  it("rejects a reply that is not a list", () => {
    expect(parseChecks('{"name":"build"}')).toBeNull();
  });
});
