import { describe, expect, it } from "vitest";
import { parseSkillList } from "./skills";

describe("parseSkillList", () => {
  it("reads the last use of a skill, empty when the daemon has none", () => {
    expect(
      parseSkillList(
        JSON.stringify([
          { name: "release-herrscher", origin: "learned", approved: false, lastSeen: "2026-12-01" },
          { name: "worktree-pr", origin: "learned", approved: true },
        ]),
      ),
    ).toEqual([
      {
        name: "release-herrscher",
        origin: "learned",
        description: "",
        lastSeen: "2026-12-01",
        approved: false,
      },
      { name: "worktree-pr", origin: "learned", description: "", lastSeen: "", approved: true },
    ]);
  });

  it("refuses a reply that is not a list of named skills", () => {
    expect(parseSkillList(JSON.stringify([{ origin: "learned" }]))).toBeNull();
    expect(parseSkillList("pas du json")).toBeNull();
  });
});
