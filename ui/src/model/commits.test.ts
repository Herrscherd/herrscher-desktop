import { describe, expect, it } from "vitest";
import { parseCommits } from "./commits";

describe("parseCommits", () => {
  it("reads the commits, total and truncated flag", () => {
    const json = JSON.stringify({
      commits: [
        {
          sha: "7c3e91a0d4b2f6e8a1c5d9b3e7f0a2c4d6b8e0f1",
          shortSha: "7c3e91a",
          subject: "feat: schéma",
          author: "Akayashuu",
          authoredAt: "2026-12-15T16:42:00Z",
        },
      ],
      total: 1,
      truncated: false,
    });
    expect(parseCommits(json)).toEqual({
      commits: [
        {
          sha: "7c3e91a0d4b2f6e8a1c5d9b3e7f0a2c4d6b8e0f1",
          shortSha: "7c3e91a",
          subject: "feat: schéma",
          author: "Akayashuu",
          authoredAt: "2026-12-15T16:42:00Z",
        },
      ],
      total: 1,
      truncated: false,
    });
  });

  it("refuses a reply without a total or a truncated flag", () => {
    expect(parseCommits(JSON.stringify({ commits: [] }))).toBeNull();
    expect(parseCommits("not json")).toBeNull();
  });
});
