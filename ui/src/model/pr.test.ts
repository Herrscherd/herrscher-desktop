import { describe, expect, it } from "vitest";
import { parsePullRequestShow, pullRequestWatchTarget } from "./pr";

const recorded = {
  recorded: true,
  number: 286,
  url: "https://github.com/Herrscherd/herrscher-desktop/pull/286",
  state: "open",
  draft: true,
  merge: "clean",
  checks: "passed",
  headSha: "2476632aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  revision: "r1",
  latestReview: "approved",
};

describe("parsePullRequestShow", () => {
  it("reads the pull request the session is recorded against", () => {
    expect(parsePullRequestShow(JSON.stringify(recorded))).toEqual({
      recorded: true,
      pullRequest: {
        number: 286,
        url: "https://github.com/Herrscherd/herrscher-desktop/pull/286",
        state: "open",
        draft: true,
        merge: "clean",
        checks: "passed",
        headSha: "2476632aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      },
    });
  });

  it("reads a session with no recorded pull request", () => {
    expect(parsePullRequestShow('{"recorded":false}')).toEqual({ recorded: false });
  });

  it("names a value the UI does not know as unknown instead of guessing", () => {
    const read = parsePullRequestShow(
      JSON.stringify({ ...recorded, state: "queued", merge: "exploded", checks: "" }),
    );
    expect(read).toEqual({
      recorded: true,
      pullRequest: expect.objectContaining({
        state: "unknown",
        merge: "unknown",
        checks: "unknown",
      }),
    });
  });

  it("keeps the draft flag only when it is true", () => {
    const read = parsePullRequestShow(JSON.stringify({ ...recorded, draft: "yes" }));
    expect(read?.recorded && read.pullRequest.draft).toBe(false);
  });

  it.each([
    ["a zero number", { number: 0 }],
    ["a fractional number", { number: 1.5 }],
    ["a recorded flag that is missing", { recorded: undefined }],
  ])("rejects a reply with %s", (_label, override) => {
    expect(parsePullRequestShow(JSON.stringify({ ...recorded, ...override }))).toBeNull();
  });

  it("rejects text that is not a reply", () => {
    expect(parsePullRequestShow("session n'a pas de pull request")).toBeNull();
    expect(parsePullRequestShow("[]")).toBeNull();
  });
});

describe("pull request links", () => {
  it.each([
    ["a javascript link", "javascript:alert(1)"],
    ["a plain http link", "http://github.com/Herrscherd/herrscher-desktop/pull/286"],
    ["a value that is not a URL", "pull/286"],
    ["an empty value", ""],
    ["a link carrying credentials", "https://github.com@evil.example/x"],
  ])("drops %s so no link is rendered", (_label, url) => {
    const read = parsePullRequestShow(JSON.stringify({ ...recorded, url }));
    expect(read?.recorded && read.pullRequest.url).toBeNull();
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
