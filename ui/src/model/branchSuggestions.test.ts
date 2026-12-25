import { describe, expect, it } from "vitest";
import {
  branchGroups,
  keepHighlight,
  knownBranches,
  rankBranches,
  resolveTypedBranch,
} from "./branchSuggestions";
import { type BranchList, branchOptions, type LocalBranch } from "./worktrees";

const options = branchOptions({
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
    const twins = branchOptions({ current: "Main", default: "main", checkedOut: [] });
    expect(resolveTypedBranch("MAIN", twins)).toBe("MAIN");
  });

  it("keeps the typed text when two branches differ only by accents", () => {
    const twins = branchOptions({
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

function localBranch(name: string, checkedOut = false): LocalBranch {
  return { name, lastCommit: 0, checkedOut, ahead: null, behind: null, merged: null };
}

const listing: BranchList = {
  project: "herrscher",
  repo: "",
  current: "",
  default: "origin/master",
  checkedOut: ["feat/schema"],
  local: [localBranch("feat/schema", true), localBranch("fix/legacy"), localBranch("master")],
};

function shownGroups(query: string, list = listing) {
  return branchGroups(list, query).map(({ kind, rows }) => [
    kind,
    rows.map(({ index, option }) => [index, option.name]),
  ]);
}

describe("knownBranches", () => {
  it("offers the local branches that no worktree holds, each branch once", () => {
    expect(names(knownBranches(listing))).toEqual([
      "origin/master",
      "feat/schema",
      "fix/legacy",
      "master",
    ]);
  });
});

describe("branchGroups", () => {
  it("separates the project default, the worktrees and the local branches", () => {
    expect(shownGroups("")).toEqual([
      ["default", [[0, "origin/master"]]],
      ["worktree", [[1, "feat/schema"]]],
      [
        "local",
        [
          [2, "fix/legacy"],
          [3, "master"],
        ],
      ],
    ]);
  });

  it("puts the group of the exact match first, so that Enter takes it", () => {
    expect(shownGroups("master")).toEqual([
      ["local", [[0, "master"]]],
      ["default", [[1, "origin/master"]]],
    ]);
  });

  it("files a default branch that exists locally with the local branches", () => {
    expect(shownGroups("master", { ...listing, default: "master" })).toEqual([
      ["local", [[0, "master"]]],
    ]);
  });

  it("has no group when nothing matches", () => {
    expect(shownGroups("feat/new")).toEqual([]);
  });
});
