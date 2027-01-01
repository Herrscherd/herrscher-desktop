import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { argvOfCall } from "../verbs/call";
import {
  branchFigures,
  branchOptions,
  mergedWorktrees,
  parseBranches,
  parseWorktreeList,
  releasedWorktrees,
  repoShortName,
  resumesHere,
  unsavedWork,
  type WorktreeRow,
  worktreeDeleteBranchCall,
  worktreeDeleteCall,
  worktreeDraft,
  worktreeFigures,
  worktreeKey,
  worktreeLocation,
  worktreeMatches,
  worktreeNameOf,
  worktreeRepos,
  worktreeState,
  worktreeTarget,
} from "./worktrees";

const row: WorktreeRow = {
  path: "/w/a",
  host: "",
  repo: "/repos/example",
  session: "s1",
  missing: false,
  broken: false,
  branch: "fix/a",
  base: "origin/master",
  head: "abc",
  dirty: false,
  merged: false,
  ahead: null,
  unpushed: null,
  size: null,
  sizeComplete: true,
  freeSince: null,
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
          size: 1288490189,
          freeSince: 1797000000,
        },
      ],
    });
    const parsed = parseWorktreeList(json);
    expect(parsed?.[0]).toMatchObject({ session: "s1", dirty: true, merged: null, size: null });
    expect(parsed?.[1]).toMatchObject({
      session: null,
      missing: true,
      merged: true,
      size: 1288490189,
      freeSince: 1797000000,
    });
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
  it.each([
    ["missing", { missing: true, broken: true, dirty: true, merged: true }],
    ["broken", { broken: true, dirty: true, merged: true }],
    ["dirty", { dirty: true, merged: true }],
    ["merged", { merged: true, unpushed: 2 }],
  ])("puts %s before what it hides", (kind, facts) => {
    expect(worktreeState({ ...row, ...facts }, 286)).toEqual({ kind });
  });

  it("names the open pull request before the commits left to push", () => {
    expect(worktreeState({ ...row, unpushed: 2 }, 286)).toEqual({ kind: "pull", number: 286 });
    expect(worktreeState({ ...row, unpushed: 2 }, null)).toEqual({ kind: "unpushed", count: 2 });
  });

  it("claims nothing to push when the daemon does not say", () => {
    expect(worktreeState({ ...row, unpushed: null, ahead: 4 }, null)).toEqual({ kind: "clean" });
  });
});

describe("parseBranches", () => {
  it("reads project, repo, current, default, checkedOut and local branches", () => {
    const json = JSON.stringify({
      project: "herrscher",
      repo: "/r/herrscher",
      current: "master",
      default: "master",
      checkedOut: ["fix/a"],
      local: [
        { name: "fix/a", lastCommit: 10, checkedOut: true, ahead: 2, behind: 0, merged: false },
        { name: "old", lastCommit: 5, checkedOut: false, merged: true },
      ],
    });
    expect(parseBranches(json)).toEqual({
      project: "herrscher",
      repo: "/r/herrscher",
      current: "master",
      default: "master",
      checkedOut: ["fix/a"],
      local: [
        { name: "fix/a", lastCommit: 10, checkedOut: true, ahead: 2, behind: 0, merged: false },
        { name: "old", lastCommit: 5, checkedOut: false, ahead: null, behind: null, merged: true },
      ],
      localTruncated: false,
    });
  });

  it("reads when the repository was last fetched, and nothing when it never was", () => {
    const fetchedAt = (reply: object) => parseBranches(JSON.stringify(reply))?.fetchedAt;
    expect(fetchedAt({ fetchedAt: "2026-12-25T16:04:08Z" })).toBe(Date.UTC(2026, 11, 25, 16, 4, 8));
    expect(fetchedAt({})).toBeUndefined();
    expect(fetchedAt({ fetchedAt: "hier" })).toBeUndefined();
    expect(fetchedAt({ fetchedAt: "0001-01-01T00:00:00Z" })).toBeUndefined();
  });

  it("keeps empty current and default when detached or unresolved", () => {
    expect(
      parseBranches(JSON.stringify({ project: "p", current: "", default: "", checkedOut: [] })),
    ).toEqual({
      project: "p",
      repo: "",
      current: "",
      default: "",
      checkedOut: [],
      local: [],
      localTruncated: false,
    });
  });

  it("returns null when a local branch has no name", () => {
    expect(parseBranches(JSON.stringify({ project: "p", local: [{ lastCommit: 1 }] }))).toBeNull();
  });

  it("returns null on a non-object payload", () => {
    expect(parseBranches("[]")).toBeNull();
    expect(parseBranches("oops")).toBeNull();
  });
});

describe("branchOptions", () => {
  it("lists current, default and checked-out branches once each, with their flags", () => {
    const options = branchOptions({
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
    const options = branchOptions({ current: "", default: "main", checkedOut: [] });
    expect(options.map((option) => option.name)).toEqual(["main"]);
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

describe("worktreeRepos", () => {
  const projects = [
    { name: "example", abbrev: "", repos: ["Org/example"] },
    { name: "empty", abbrev: "", repos: ["Org/empty"] },
  ];

  it("groups the rows by repository, then adds the project repositories with no worktree", () => {
    const groups = worktreeRepos(
      [row, { ...row, repo: "/repos/other", path: "/w/b" }, { ...row, path: "/w/c" }],
      projects,
    );
    expect(groups.map(({ repo, rows }) => [repo, rows.map(({ path }) => path)])).toEqual([
      ["/repos/example", ["/w/a", "/w/c"]],
      ["/repos/other", ["/w/b"]],
      ["Org/empty", []],
    ]);
  });
});

describe("worktreeFigures", () => {
  it("counts the used worktrees and the disk taken by all and by the merged ones", () => {
    const figures = worktreeFigures([
      { ...row, size: 100 },
      { ...row, session: null, merged: true, size: 30 },
    ]);
    expect(figures).toEqual({ total: 2, used: 1, bytes: 130, mergedBytes: 30, partial: false });
  });

  it("marks the total as partial when a worktree is not fully measured", () => {
    expect(worktreeFigures([{ ...row, size: 100 }, row])).toMatchObject({
      bytes: 100,
      partial: true,
    });
    expect(worktreeFigures([{ ...row, size: 100, sizeComplete: false }]).partial).toBe(true);
  });

  it("gives no disk figure when nothing was measured", () => {
    expect(worktreeFigures([row]).bytes).toBeNull();
  });
});

describe("branchFigures", () => {
  it("adds up the local branches of every repository", () => {
    const branch = { name: "a", lastCommit: 1, checkedOut: false, ahead: 0, behind: 0 };
    const list = {
      project: "p",
      repo: "r",
      current: "",
      default: "",
      checkedOut: [],
      localTruncated: false,
    };
    expect(
      branchFigures([
        { ...list, local: [{ ...branch, merged: true }] },
        { ...list, local: [{ ...branch, merged: null }], localTruncated: true },
      ]),
    ).toEqual({ total: 2, merged: 1, partial: true });
  });
});

describe("unsavedWork", () => {
  it("says a clean, pushed or merged worktree leaves nothing behind", () => {
    expect(unsavedWork({ ...row, unpushed: 0, ahead: 4 })).toEqual([]);
    expect(unsavedWork({ ...row, merged: true, ahead: 4 })).toEqual([]);
  });

  it("names the uncommitted changes and the commits never pushed", () => {
    expect(unsavedWork({ ...row, dirty: true, unpushed: 2, ahead: 4 })).toEqual([
      { kind: "dirty" },
      { kind: "unpushed", count: 2 },
    ]);
  });

  it("falls back to the commits the base lacks when the daemon does not count the pushed ones", () => {
    expect(unsavedWork({ ...row, ahead: 4 })).toEqual([
      { kind: "ahead", count: 4, base: "origin/master" },
    ]);
  });
});

describe("worktreeDraft", () => {
  it("opens the session form in the worktree itself, with no branch, base or host", () => {
    expect(worktreeDraft(row, "example")).toEqual({ project: "example", worktree: "/w/a" });
  });
});

describe("resumesHere", () => {
  it("offers to resume a local worktree only", () => {
    expect(resumesHere(row)).toBe(true);
    expect(resumesHere({ ...row, host: "build1" })).toBe(false);
  });
});

describe("worktreeLocation", () => {
  it("puts the host before the folder only when the daemon names one", () => {
    expect(worktreeLocation({ ...row, host: "build1" })).toBe("build1:/w/a");
    expect(worktreeLocation(row)).toBe("/w/a");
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

const sessions = new Map([
  ["live", { status: "running" as const }],
  ["paused", { status: "paused" as const }],
  ["old", { status: "archived" as const }],
]);

describe("worktreeDeleteCall", () => {
  it("names the worktree by the path worktree list gave, unchanged", () => {
    expect(
      worktreeDeleteCall({ ...row, path: "/repos/example/.herrscher-sessions/i/s" }).input,
    ).toEqual({
      path: "/repos/example/.herrscher-sessions/i/s",
    });
  });

  it("sends no host for a local worktree", () => {
    expect(worktreeDeleteCall({ ...row, host: "", path: "/w/a" }).input).toEqual({ path: "/w/a" });
  });

  it("sends the host of a worktree on another host", () => {
    expect(worktreeDeleteCall({ ...row, host: "vps", path: "/w/a" }).input).toEqual({
      path: "/w/a",
      host: "vps",
    });
  });
});

describe("releasedWorktrees", () => {
  it.each([
    ["live", "live"],
    ["paused", "paused"],
    ["unknown", "unknown"],
    ["old", null],
    [null, null],
  ])("holds the worktree of %s as %s", (session, held) => {
    expect(releasedWorktrees([{ ...row, session }], sessions)[0]?.session).toBe(held);
  });
});

describe("mergedWorktrees", () => {
  it("keeps the merged worktrees that can be deleted", () => {
    const deletable = { ...row, path: "/w/a", session: null, merged: true };
    const held = { ...row, path: "/w/b", session: "live", merged: true };
    const unmerged = { ...row, path: "/w/c", session: null, merged: false };
    expect(mergedWorktrees([deletable, held, unmerged])).toEqual([deletable]);
  });
});

describe("worktreeTarget", () => {
  it("names the branch, or the path when the worktree has no branch", () => {
    expect(worktreeTarget({ ...row, branch: "feat/x", path: "/w/x" })).toBe("feat/x");
    expect(worktreeTarget({ ...row, branch: "", path: "/w/x" })).toBe("/w/x");
  });
});

describe("deletion wording", () => {
  it.each(["fr", "en"] as const)("says in %s what leaves and that the branch stays", (language) => {
    const t = translator(language);
    for (const key of ["worktrees.removal.what", "worktrees.removal.whatOne"] as const) {
      expect(t(key)).toMatch(/\.env/);
      expect(t(key)).toMatch(/branch/i);
    }
  });
});

describe("repoShortName", () => {
  it("keeps the last segment of a repo path", () => {
    expect(repoShortName("/home/dev/projects/herrscher-desktop/")).toBe("herrscher-desktop");
    expect(repoShortName("herrscher")).toBe("herrscher");
  });
});

describe("worktreeDeleteBranchCall", () => {
  const list = {
    project: "herrscher",
    repo: "/r/herrscher",
    current: "master",
    default: "master",
    checkedOut: [],
    local: [],
    localTruncated: false,
  };
  const merged = {
    name: "old",
    lastCommit: 5,
    checkedOut: false,
    ahead: 0,
    behind: 3,
    merged: true,
  };

  it("builds the delete-branch verb for a merged, free branch", () => {
    expect(worktreeDeleteBranchCall(list, merged)?.input).toEqual({
      project: "herrscher",
      repo: "/r/herrscher",
      branch: "old",
    });
  });

  it("offers nothing for an unmerged or checked-out branch", () => {
    expect(worktreeDeleteBranchCall(list, { ...merged, merged: false })).toBeNull();
    expect(worktreeDeleteBranchCall(list, { ...merged, checkedOut: true })).toBeNull();
  });
});

describe("argv", () => {
  it("sends the path alone, with no force", () => {
    expect(argvOfCall(worktreeDeleteCall({ ...row, path: "/w/a" }))).toEqual([
      "worktree",
      "delete",
      "--path=/w/a",
    ]);
  });

  it("names the host of a worktree on another host", () => {
    expect(argvOfCall(worktreeDeleteCall({ ...row, host: "vps", path: "/w/a" }))).toEqual([
      "worktree",
      "delete",
      "--path=/w/a",
      "--host=vps",
    ]);
  });
});

describe("worktreeNameOf", () => {
  it("keeps the last path segment, ignoring a trailing slash", () => {
    expect(worktreeNameOf("/home/dev/repos/herrscher-fix-auth")).toBe("herrscher-fix-auth");
    expect(worktreeNameOf("/home/dev/repos/herrscher-fix-auth/")).toBe("herrscher-fix-auth");
  });

  it("returns the path itself when it has no segment", () => {
    expect(worktreeNameOf("/")).toBe("/");
  });
});
