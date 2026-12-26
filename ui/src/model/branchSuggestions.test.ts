import { describe, expect, it } from "vitest";
import {
  type BranchSources,
  branchGroups,
  creatableBranch,
  knownBranches,
  proposedIssue,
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

  it("matches without case or accents, ahead of the rest", () => {
    expect(names(rankBranches(options, "etat"))).toEqual(["fix/État", "main-old", "main"]);
  });

  it("puts the exact match first", () => {
    expect(names(rankBranches(options, "main"))).toEqual(["main", "main-old", "fix/État"]);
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
  localTruncated: false,
};

const naming: BranchList = { ...listing, acceptsBranchName: true };

function shownGroups(
  query: string,
  list = listing,
  { worktrees = [], pulls = [] }: Partial<Omit<BranchSources, "list">> = {},
) {
  return branchGroups({ list, worktrees, pulls }, query).map(({ kind, rows }) => [
    kind,
    rows.map(({ index, name }) => [index, name]),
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

  it("keeps the other branches below the new name, and leaves out the base already said", () => {
    expect(shownGroups("legacy-2", naming)).toEqual([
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

  it("keeps the order of the groups when a new name only resembles a local branch", () => {
    const pulls = [{ number: 1, title: "", head: "fix/sweep", author: "" }];
    expect(shownGroups("legacy", naming, { pulls }).map(([kind]) => kind)).toEqual([
      "worktree",
      "local",
      "pull",
    ]);
  });

  it("lists a pull request only when its branch is not already here", () => {
    const pulls = ["fix/legacy", "fix/sweep"].map((head, index) => ({
      number: index + 1,
      title: "",
      head,
      author: "",
    }));
    expect(shownGroups("fix", listing, { pulls })).toEqual([
      ["local", [[0, "fix/legacy"]]],
      ["pull", [[1, "fix/sweep"]]],
    ]);
  });

  it("joins a checked out branch to its worktree in the same repository", () => {
    const list = { ...listing, repo: "/repos/herrscher" };
    const held = (repo: string, path: string) => ({
      path,
      host: "",
      repo,
      session: null,
      missing: false,
      broken: false,
      branch: "feat/schema",
      base: "",
      head: "",
      dirty: false,
      merged: null,
      ahead: null,
      unpushed: null,
      size: null,
      sizeComplete: true,
      freeSince: null,
    });
    const worktrees = [held("/repos/other", "/w/other"), held("/repos/herrscher", "/w/here")];
    const [group] = branchGroups({ list, worktrees, pulls: [] }, "schema");
    expect(group?.rows[0]).toMatchObject({ kind: "worktree", worktree: { path: "/w/here" } });
  });
});

describe("proposedIssue", () => {
  it("proposes the branch of the issue only to a daemon that accepts a branch name", () => {
    const issue = { number: 277, title: "État", branch: "fix/277", tasks: null };
    expect(proposedIssue(naming, issue)).toBe(issue);
    expect(proposedIssue(listing, issue)).toBeNull();
  });
});

describe("creatableBranch", () => {
  it("offers the typed name only to a daemon that accepts a branch name", () => {
    expect(creatableBranch(naming, " fix/st ")).toBe("fix/st");
    expect(creatableBranch(listing, "fix/st")).toBeNull();
  });

  it("offers nothing for an empty name or a branch that exists in another case", () => {
    expect(creatableBranch(naming, " ")).toBeNull();
    expect(creatableBranch(naming, "FIX/legacy")).toBeNull();
  });
});
