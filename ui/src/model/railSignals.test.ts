import { describe, expect, it } from "vitest";
import { badgeCount, railSignals } from "./railSignals";
import { parseSessionListing } from "./sessions";

function sessionWith(pullRequest: object | null) {
  const listing = parseSessionListing(
    JSON.stringify([
      {
        id: "s",
        incarnation: "i",
        name: "s",
        agent: "claude",
        host: "",
        branch: "",
        account: "",
        project: "",
        repo: "",
        status: "running",
        worktree: "",
        gateways: [],
        resumable: true,
        ...(pullRequest === null ? {} : { pullRequest }),
      },
    ]),
  );
  return listing?.sessions ?? [];
}

function pullRequest(state: string, checks: string, draft = false) {
  return { number: 1, url: "https://github.com/a/b/pull/1", state, draft, checks };
}

describe("the review signal of the rail", () => {
  it.each([
    ["open", "passed", 1],
    ["open", "pending", 1],
    ["open", "failed", 0],
    ["merged", "passed", 0],
  ])("counts a pull request %s with checks %s as %i", (state, checks, count) => {
    const sessions = sessionWith(pullRequest(state, checks));
    expect(sessions).toHaveLength(1);
    expect(railSignals(sessions, [])["native.review"]?.count).toBe(count);
  });

  it("counts a draft while its checks have not failed", () => {
    expect(
      railSignals(sessionWith(pullRequest("open", "pending", true)), [])["native.review"]?.count,
    ).toBe(1);
  });

  it("ignores a session without a pull request", () => {
    expect(railSignals(sessionWith(null), [])["native.review"]?.count).toBe(0);
  });
});

describe("badgeCount", () => {
  it("never shows a negative or unreadable count", () => {
    expect(badgeCount([1, 2])).toBe(2);
    expect(badgeCount(-3)).toBe(0);
    expect(badgeCount(Number.NaN)).toBe(0);
    expect(badgeCount("4")).toBe(0);
  });
});
