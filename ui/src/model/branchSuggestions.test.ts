import { describe, expect, it } from "vitest";
import { branchOnEnter, rankBranches } from "./branchSuggestions";
import { branchOptions } from "./worktrees";

const options = branchOptions({
  project: "p",
  current: "main-old",
  default: "main",
  checkedOut: ["fix/État"],
});

function names(list: readonly { name: string }[]): string[] {
  return list.map((option) => option.name);
}

describe("rankBranches", () => {
  it("keeps every branch for an empty query, in source order", () => {
    expect(names(rankBranches(options, "   "))).toEqual(["main-old", "main", "fix/État"]);
  });

  it("matches without case or accents", () => {
    expect(names(rankBranches(options, "etat"))).toEqual(["fix/État"]);
  });

  it("puts the exact match first", () => {
    expect(names(rankBranches(options, "main"))).toEqual(["main", "main-old"]);
  });

  it("returns nothing for an unknown name", () => {
    expect(rankBranches(options, "feat/new")).toEqual([]);
  });
});

describe("branchOnEnter", () => {
  const suggestions = rankBranches(options, "main");

  it("keeps exactly the typed text when no suggestion is highlighted", () => {
    expect(branchOnEnter(suggestions, "main", -1)).toBe("main");
    expect(branchOnEnter(suggestions, "feat/new", -1)).toBe("feat/new");
  });

  it("takes the highlighted suggestion", () => {
    expect(branchOnEnter(suggestions, "main", 1)).toBe("main-old");
  });

  it("ignores an index outside the suggestions", () => {
    expect(branchOnEnter(suggestions, "main", 5)).toBe("main");
  });
});
