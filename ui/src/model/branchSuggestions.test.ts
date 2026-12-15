import { describe, expect, it } from "vitest";
import { keepHighlight, rankBranches, resolveTypedBranch } from "./branchSuggestions";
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

describe("resolveTypedBranch", () => {
  it("changes nothing for an empty query", () => {
    expect(resolveTypedBranch("", options)).toBeNull();
  });

  it("changes nothing for a query made of spaces", () => {
    expect(resolveTypedBranch("   ", options)).toBeNull();
  });

  it("takes the spelling of a known branch typed in another case", () => {
    expect(resolveTypedBranch("MAIN", options)).toBe("main");
  });

  it("takes the spelling of a known branch typed without accents", () => {
    expect(resolveTypedBranch("  fix/etat  ", options)).toBe("fix/État");
  });

  it("keeps an exact match as typed", () => {
    expect(resolveTypedBranch("main-old", options)).toBe("main-old");
  });

  it("keeps an unknown branch trimmed", () => {
    expect(resolveTypedBranch("  feat/new  ", options)).toBe("feat/new");
  });

  it("keeps the typed text when two branches differ only by case", () => {
    const twins = branchOptions({ project: "p", current: "Main", default: "main", checkedOut: [] });
    expect(resolveTypedBranch("MAIN", twins)).toBe("MAIN");
  });

  it("keeps the typed text when two branches differ only by accents", () => {
    const twins = branchOptions({
      project: "p",
      current: "fix/État",
      default: "fix/etat",
      checkedOut: [],
    });
    expect(resolveTypedBranch("FIX/ETAT", twins)).toBe("FIX/ETAT");
  });
});

describe("keepHighlight", () => {
  it("keeps the highlight while the list of names is unchanged", () => {
    expect(keepHighlight(["main", "main-old"], ["main", "main-old"], 1)).toBe(1);
  });

  it("drops the highlight when the same names come in another order", () => {
    expect(keepHighlight(["main", "main-old"], ["main-old", "main"], 1)).toBe(-1);
  });

  it("drops the highlight when the names change", () => {
    expect(keepHighlight(["main"], ["fix/x"], 0)).toBe(-1);
  });

  it("drops the highlight when the list grows or appears from empty", () => {
    expect(keepHighlight(["main"], ["main", "main-old"], 0)).toBe(-1);
    expect(keepHighlight([], ["main"], 0)).toBe(-1);
  });

  it("leaves no highlight alone", () => {
    expect(keepHighlight(["main"], ["main"], -1)).toBe(-1);
  });
});
