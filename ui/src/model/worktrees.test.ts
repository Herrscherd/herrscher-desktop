import { describe, expect, it } from "vitest";
import {
  branchOptions,
  branchProject,
  branchProjects,
  cleanupKey,
  groupByRepo,
  mergedWorktrees,
  parseBranches,
  parseWorktreeList,
  summarizeBranches,
  type WorktreeRow,
  worktreeKey,
  worktreeMatches,
  worktreeRemoveArgv,
  worktreeResumeArgv,
  worktreeState,
} from "./worktrees";

const row: WorktreeRow = {
  path: "/w/a",
  repo: "/repos/example",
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
          repo: "/repos/example",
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
          repo: "/repos/example",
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

describe("summarizeBranches", () => {
  it("counts the distinct branches of each list and the ones checked out in a worktree", () => {
    const summary = summarizeBranches([
      { project: "a", current: "master", default: "master", checkedOut: ["fix/a"] },
      { project: "b", current: "dev", default: "master", checkedOut: [] },
    ]);
    expect(summary).toEqual({ count: 4, inWorktree: 1 });
  });

  it("is empty when no branch was read", () => {
    expect(summarizeBranches([])).toEqual({ count: 0, inWorktree: 0 });
  });
});

describe("branchProject", () => {
  it("takes the repository folder name, the project the daemon knows it by", () => {
    expect(branchProject("/repos/example")).toBe("example");
    expect(branchProject("/repos/example/")).toBe("example");
  });

  it("gives an empty name for an empty path", () => {
    expect(branchProject("")).toBe("");
  });
});

describe("branchProjects", () => {
  it("lists each repository once, as the project it is read by", () => {
    expect(
      branchProjects([row, { ...row, path: "/w/b" }, { ...row, repo: "/repos/other" }]),
    ).toEqual(["example", "other"]);
  });
});

describe("worktreeMatches", () => {
  it("keeps every row for the all filter", () => {
    expect(worktreeMatches({ ...row, session: null, merged: false }, "all")).toBe(true);
  });

  it("keeps the rows that have a session for the used filter", () => {
    expect(worktreeMatches(row, "used")).toBe(true);
    expect(worktreeMatches({ ...row, session: null }, "used")).toBe(false);
  });

  it("keeps the rows merged into their base for the merged filter", () => {
    expect(worktreeMatches({ ...row, merged: true }, "merged")).toBe(true);
    expect(worktreeMatches({ ...row, merged: null }, "merged")).toBe(false);
  });
});

describe("groupByRepo", () => {
  it("groups the rows by repository in first-seen order", () => {
    const groups = groupByRepo([
      row,
      { ...row, repo: "/repos/other", path: "/w/b" },
      { ...row, path: "/w/c" },
    ]);
    expect(groups.map((group) => group.repo)).toEqual(["/repos/example", "/repos/other"]);
    expect(groups[0]?.rows.map((item) => item.path)).toEqual(["/w/a", "/w/c"]);
  });
});

describe("worktreeKey", () => {
  it("tells two sessions on the same path apart, as the daemon lists them", () => {
    const rows = [
      { ...row, session: "s1" },
      { ...row, session: "s2" },
    ];
    expect(rows[0]?.path).toBe(rows[1]?.path);
    expect(new Set(rows.map(worktreeKey)).size).toBe(2);
  });

  it("keeps an orphan worktree apart from a session on the same path", () => {
    expect(worktreeKey({ ...row, session: null })).not.toBe(worktreeKey(row));
  });

  it("gives the same key to the same row", () => {
    expect(worktreeKey({ ...row })).toBe(worktreeKey(row));
  });
});

const managed: WorktreeRow = {
  ...row,
  path: "/repos/example/.herrscher-sessions/inst1/s1",
  session: "s1",
};

describe("worktreeRemoveArgv", () => {
  it("names the repo root, the session and the instance of a managed worktree", () => {
    expect(worktreeRemoveArgv(managed, false)).toEqual([
      "worktree",
      "remove",
      "--repo=/repos/example",
      "--name=s1",
      "--instance=inst1",
    ]);
  });

  it("adds --force only when forced", () => {
    expect(worktreeRemoveArgv(managed, true)).toEqual([
      "worktree",
      "remove",
      "--repo=/repos/example",
      "--name=s1",
      "--instance=inst1",
      "--force",
    ]);
  });

  it("offers no removal for a worktree outside the session layout", () => {
    expect(worktreeRemoveArgv(row, false)).toBeNull();
  });

  it("refuses a layout whose parent folder is not the sessions folder", () => {
    expect(
      worktreeRemoveArgv({ ...managed, path: "/repos/example/other/inst1/s1" }, false),
    ).toBeNull();
  });
});

describe("cleanupKey", () => {
  it("picks the singular for one merged worktree and the plural otherwise", () => {
    expect(cleanupKey(1)).toBe("worktrees.cleanup.one");
    expect(cleanupKey(0)).toBe("worktrees.cleanup.many");
    expect(cleanupKey(3)).toBe("worktrees.cleanup.many");
  });
});

describe("worktreeResumeArgv", () => {
  it("resumes the session that owns the worktree", () => {
    expect(worktreeResumeArgv(managed)).toEqual(["session", "resume", "--name=s1"]);
  });

  it("offers no resume for a worktree no session owns", () => {
    expect(worktreeResumeArgv({ ...managed, session: null })).toBeNull();
  });
});

describe("mergedWorktrees", () => {
  it("keeps the merged worktrees that can be removed", () => {
    const merged = { ...managed, merged: true };
    const kept = { ...managed, path: "/w/x", merged: true };
    const notMerged = {
      ...managed,
      path: "/repos/example/.herrscher-sessions/inst1/s2",
      merged: false,
    };
    expect(mergedWorktrees([merged, kept, notMerged])).toEqual([merged]);
  });
});
