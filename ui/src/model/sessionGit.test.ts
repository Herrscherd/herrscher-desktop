import { describe, expect, it } from "vitest";
import { parseSessionGit } from "./sessionGit";

describe("parseSessionGit", () => {
  it("reads the branch, base, upload state and the commits to push", () => {
    const parsed = parseSessionGit(
      JSON.stringify({
        session: "alpha",
        branch: "herrscher/alpha",
        base: "origin/master",
        baseSource: "recorded",
        upstream: "origin/herrscher/alpha",
        pushed: true,
        ahead: 2,
        behind: 0,
        baseAhead: 3,
        baseBehind: 0,
        unpushed: [
          {
            sha: "a1b2c3d",
            subject: "fix(core): garde",
            author: "x",
            date: "2026-12-01T10:00:00Z",
          },
          {
            sha: "e4f5a6b",
            subject: "test(core): couvre",
            author: "x",
            date: "2026-12-01T10:05:00Z",
          },
        ],
      }),
    );
    expect(parsed).toEqual({
      branch: "herrscher/alpha",
      base: "origin/master",
      pushed: true,
      ahead: 2,
      unpushed: [
        { sha: "a1b2c3d", subject: "fix(core): garde" },
        { sha: "e4f5a6b", subject: "test(core): couvre" },
      ],
    });
  });

  it("reads a session that was never pushed as not pushed with no commits", () => {
    expect(
      parseSessionGit(JSON.stringify({ branch: "b", base: "origin/master", pushed: false })),
    ).toEqual({
      branch: "b",
      base: "origin/master",
      pushed: false,
      ahead: 0,
      unpushed: [],
    });
  });

  it("drops commits without a sha", () => {
    const parsed = parseSessionGit(
      JSON.stringify({ unpushed: [{ subject: "orphelin" }, "texte"] }),
    );
    expect(parsed?.unpushed).toEqual([]);
  });

  it("refuses an answer that is not an object", () => {
    expect(parseSessionGit("[]")).toBeNull();
    expect(parseSessionGit("pas du json")).toBeNull();
  });
});
