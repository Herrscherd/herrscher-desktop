import { describe, expect, it } from "vitest";
import {
  checkConclusions,
  checkStatuses,
  knownValue,
  parseChecks,
  parsePullRequest,
  pullRequestWatchTarget,
} from "./pr";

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

describe("pull request links", () => {
  it("keeps an https link", () => {
    expect(parsePullRequest(JSON.stringify(pullRequest))?.url).toBe(
      "https://github.com/Herrscherd/herrscher-desktop/pull/286",
    );
  });

  it.each([
    ["a javascript link", "javascript:alert(1)"],
    ["a plain http link", "http://github.com/Herrscherd/herrscher-desktop/pull/286"],
    ["a value that is not a URL", "pull/286"],
    ["an empty value", ""],
    ["a link carrying credentials", "https://github.com@evil.example/x"],
  ])("drops %s so no link is rendered", (_label, url) => {
    expect(parsePullRequest(JSON.stringify({ ...pullRequest, url }))?.url).toBeNull();
  });

  it("drops an unsafe check link and keeps the check", () => {
    const checks = parseChecks(
      JSON.stringify([
        { name: "build", status: "completed", conclusion: "success", url: "javascript:void(0)" },
      ]),
    );
    expect(checks).toEqual([
      { name: "build", status: "completed", conclusion: "success", url: null },
    ]);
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

describe("knownValue", () => {
  it("returns the value when it is one of the known ones", () => {
    expect(knownValue(checkStatuses, "in_progress")).toBe("in_progress");
    expect(knownValue(checkConclusions, "timed_out")).toBe("timed_out");
  });

  it("returns null for a value the UI does not know, so it can fall back to the raw text", () => {
    expect(knownValue(checkStatuses, "exploded")).toBeNull();
    expect(knownValue(checkConclusions, "")).toBeNull();
  });
});

describe("pull request watch target", () => {
  it("watches the session only while the git tab is open", () => {
    expect(pullRequestWatchTarget("git", "alpha")).toBe("alpha");
  });

  it.each(["session", "agents"] as const)("watches nothing on the %s tab", (tab) => {
    expect(pullRequestWatchTarget(tab, "alpha")).toBeNull();
  });
});
