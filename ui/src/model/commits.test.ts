import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { parseCommits, type SessionCommits, truncationNotice } from "./commits";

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

describe("truncationNotice", () => {
  const translate = translator("fr");
  const commit = {
    sha: "7c3e91a0d4b2f6e8a1c5d9b3e7f0a2c4d6b8e0f1",
    shortSha: "7c3e91a",
    subject: "feat: schéma",
    author: "Akayashuu",
    authoredAt: "2026-12-15T16:42:00Z",
  };

  it("announces the count of listed commits when the list is truncated", () => {
    const commits: SessionCommits = { commits: [commit, commit], total: 9, truncated: true };
    expect(truncationNotice(commits, translate)).toBe("Seuls les 2 premiers commits sont listés.");
  });

  it("stays silent when the list is complete", () => {
    const commits: SessionCommits = { commits: [commit], total: 1, truncated: false };
    expect(truncationNotice(commits, translate)).toBeNull();
  });

  it("is produced from the parsed reply, not only from the parser", () => {
    const json = JSON.stringify({ commits: [commit], total: 4, truncated: true });
    const parsed = parseCommits(json);
    expect(parsed).not.toBeNull();
    expect(truncationNotice(parsed as SessionCommits, translate)).toBe(
      "Seul le premier commit est listé.",
    );
  });

  it("uses the singular and the plural in English", () => {
    const english = translator("en");
    const one: SessionCommits = { commits: [commit], total: 4, truncated: true };
    const two: SessionCommits = { commits: [commit, commit], total: 4, truncated: true };
    expect(truncationNotice(one, english)).toBe("Only the first commit is listed.");
    expect(truncationNotice(two, english)).toBe("Only the first 2 commits are listed.");
  });
});
