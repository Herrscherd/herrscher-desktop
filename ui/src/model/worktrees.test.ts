import { describe, expect, it } from "vitest";
import {
  branchOptions,
  filterBranches,
  freeBranch,
  parseBranches,
  parseWorktreeList,
  type WorktreeRow,
  worktreeState,
} from "./worktrees";

const row: WorktreeRow = {
  path: "/w/a",
  repo: "herrscher",
  session: "s1",
  missing: false,
  broken: false,
  branch: "fix/a",
  base: "origin/master",
  head: "abc",
  dirty: false,
  merged: false,
};

describe("parseWorktreeList", () => {
  it("reads every worktree with its nullable fields", () => {
    const json = JSON.stringify({
      worktrees: [
        {
          path: "/w/a",
          repo: "herrscher",
          session: "s1",
          missing: false,
          broken: false,
          branch: "fix/a",
          base: "origin/master",
          head: "abc",
          dirty: true,
          merged: null,
        },
        {
          path: "/w/b",
          repo: "herrscher",
          session: null,
          missing: true,
          broken: false,
          branch: "",
          base: "",
          head: "",
          dirty: false,
          merged: true,
        },
      ],
    });
    const parsed = parseWorktreeList(json);
    expect(parsed?.[0]).toMatchObject({ session: "s1", dirty: true, merged: null });
    expect(parsed?.[1]).toMatchObject({ session: null, missing: true, merged: true });
  });

  it("returns null when the payload has no worktrees array or a row has no path", () => {
    expect(parseWorktreeList("{}")).toBeNull();
    expect(parseWorktreeList(JSON.stringify({ worktrees: [{ repo: "x" }] }))).toBeNull();
    expect(parseWorktreeList("not json")).toBeNull();
  });

  it("accepts an empty list", () => {
    expect(parseWorktreeList(JSON.stringify({ worktrees: [] }))).toEqual([]);
  });
});

describe("worktreeState", () => {
  it("gives missing the precedence over every other state", () => {
    expect(worktreeState({ ...row, missing: true, broken: true, dirty: true, merged: true })).toBe(
      "missing",
    );
  });

  it("orders broken, dirty, contained, then clean", () => {
    expect(worktreeState({ ...row, broken: true, dirty: true })).toBe("broken");
    expect(worktreeState({ ...row, dirty: true, merged: true })).toBe("dirty");
    expect(worktreeState({ ...row, merged: true })).toBe("contained");
    expect(worktreeState({ ...row, merged: null })).toBe("clean");
    expect(worktreeState(row)).toBe("clean");
  });
});

describe("parseBranches", () => {
  it("reads project, current, default and checkedOut", () => {
    const json = JSON.stringify({
      project: "herrscher",
      current: "master",
      default: "master",
      checkedOut: ["fix/a"],
    });
    expect(parseBranches(json)).toEqual({
      project: "herrscher",
      current: "master",
      default: "master",
      checkedOut: ["fix/a"],
    });
  });

  it("keeps empty current and default when detached or unresolved", () => {
    expect(
      parseBranches(JSON.stringify({ project: "p", current: "", default: "", checkedOut: [] })),
    ).toEqual({
      project: "p",
      current: "",
      default: "",
      checkedOut: [],
    });
  });

  it("returns null on a non-object payload", () => {
    expect(parseBranches("[]")).toBeNull();
    expect(parseBranches("oops")).toBeNull();
  });
});

describe("branchOptions", () => {
  it("lists current, default and checked-out branches once each, with their flags", () => {
    const options = branchOptions({
      project: "p",
      current: "master",
      default: "master",
      checkedOut: ["fix/a", "master"],
    });
    expect(options).toEqual([
      { name: "master", current: true, isDefault: true, checkedOut: true },
      { name: "fix/a", current: false, isDefault: false, checkedOut: true },
    ]);
  });

  it("drops empty names and never invents branches", () => {
    const options = branchOptions({ project: "p", current: "", default: "main", checkedOut: [] });
    expect(options.map((option) => option.name)).toEqual(["main"]);
  });
});

describe("filterBranches and freeBranch", () => {
  const options = branchOptions({
    project: "p",
    current: "",
    default: "main",
    checkedOut: ["fix/État"],
  });

  it("matches without case or accents", () => {
    expect(filterBranches(options, "etat").map((option) => option.name)).toEqual(["fix/État"]);
    expect(filterBranches(options, "  ").length).toBe(2);
  });

  it("offers the typed name only when it is not a known branch", () => {
    expect(freeBranch(options, " feat/new ")).toBe("feat/new");
    expect(freeBranch(options, "main")).toBeNull();
    expect(freeBranch(options, "   ")).toBeNull();
  });
});
