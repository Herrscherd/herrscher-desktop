import { describe, expect, it } from "vitest";
import {
  baseNameOf,
  type ChangedFile,
  fileCountKey,
  filterFiles,
  foldUnchanged,
  groupByFolder,
  parseChanges,
  patchLines,
  readoutBranch,
  selectedFile,
  splitLines,
  visibleFileOrder,
  visibleFolderRows,
} from "./review";

const file = (path: string): ChangedFile => ({
  path,
  oldPath: null,
  status: "modified",
  binary: false,
  added: 1,
  removed: 0,
  patch: "",
  truncated: false,
  fingerprint: "",
});

const changes = {
  session: "alpha",
  base: "origin/master",
  mergeBase: "3f2a",
  head: "9c1d2e3f4a5b",
  files: [
    {
      path: "core/new.go",
      oldPath: "core/old.go",
      status: "renamed",
      binary: false,
      added: 4,
      removed: 1,
      patch: "@@ -1 +1 @@\n-a\n+b",
      truncated: false,
    },
    {
      path: "img/logo.png",
      status: "added",
      binary: true,
      added: 0,
      removed: 0,
      patch: "",
      truncated: false,
    },
  ],
  totals: { files: 2, added: 4, removed: 1 },
  truncated: false,
};

describe("parseChanges", () => {
  it("reads the base, head, files and totals of the answer", () => {
    expect(parseChanges(JSON.stringify(changes))).toEqual({
      base: "origin/master",
      head: "9c1d2e3f4a5b",
      files: [
        {
          path: "core/new.go",
          oldPath: "core/old.go",
          status: "renamed",
          binary: false,
          added: 4,
          removed: 1,
          patch: "@@ -1 +1 @@\n-a\n+b",
          truncated: false,
          fingerprint: null,
        },
        {
          path: "img/logo.png",
          oldPath: null,
          status: "added",
          binary: true,
          added: 0,
          removed: 0,
          patch: "",
          truncated: false,
          fingerprint: null,
        },
      ],
      totals: { files: 2, added: 4, removed: 1 },
      truncated: false,
    });
  });

  it("reads the fingerprint of a file and keeps it null when absent", () => {
    const parsed = parseChanges(
      JSON.stringify({
        ...changes,
        files: [
          { path: "a.go", status: "modified", binary: false, fingerprint: "9f2c" },
          { path: "b.go", status: "modified", binary: false, fingerprint: "" },
        ],
      }),
    );
    expect(parsed?.files.map((file) => file.fingerprint)).toEqual(["9f2c", null]);
  });

  it("keeps an old path only for a renamed file", () => {
    const parsed = parseChanges(
      JSON.stringify({
        ...changes,
        files: [{ path: "a", oldPath: "b", status: "modified", binary: false }],
      }),
    );
    expect(parsed?.files[0]?.oldPath).toBeNull();
  });

  it("names an unrecognised status as unknown instead of guessing", () => {
    const parsed = parseChanges(
      JSON.stringify({ ...changes, files: [{ path: "a", status: "copied" }] }),
    );
    expect(parsed?.files[0]?.status).toBe("unknown");
  });

  it("carries the truncation of the answer and of each file", () => {
    const parsed = parseChanges(
      JSON.stringify({
        ...changes,
        truncated: true,
        files: [{ path: "big.go", status: "modified", patch: "@@", truncated: true }],
      }),
    );
    expect(parsed?.truncated).toBe(true);
    expect(parsed?.files[0]?.truncated).toBe(true);
  });

  it("drops a file without a path and keeps the others", () => {
    const parsed = parseChanges(
      JSON.stringify({ ...changes, files: [{ status: "added" }, { path: "kept.go" }] }),
    );
    expect(parsed?.files.map((file) => file.path)).toEqual(["kept.go"]);
  });

  it.each([
    ["a reply that is not an object", "[]"],
    ["a reply without files", JSON.stringify({ totals: { files: 0 } })],
    ["a reply without totals", JSON.stringify({ files: [] })],
    ["text that is not JSON", "session n'a pas de changements"],
  ])("rejects %s", (_label, json) => {
    expect(parseChanges(json)).toBeNull();
  });
});

describe("patchLines", () => {
  it("hides the git header and keeps the hunks and the changed lines of a patch", () => {
    const lines = patchLines(
      [
        "diff --git a/x b/x",
        "index 1..2 100644",
        "--- a/x",
        "+++ b/x",
        "@@ -1,2 +1,2 @@",
        " kept",
        "-gone",
        "+new",
      ].join("\n"),
    );
    expect(lines.map((line) => line.kind)).toEqual(["hunk", "context", "removed", "added"]);
  });

  it("returns no line for an empty patch", () => {
    expect(patchLines("")).toEqual([]);
  });

  it("keeps a removed line whose text starts with dashes as a changed line", () => {
    const lines = patchLines("@@ -1 +0,0 @@\n--- a comment");
    expect(lines[1]).toEqual({ kind: "removed", text: "--- a comment", oldLine: 1, newLine: null });
  });

  it("numbers the old and new side of each context and changed line", () => {
    const lines = patchLines("@@ -41,3 +41,4 @@\n keep\n-gone\n+new\n+added\n tail");
    expect(lines.slice(1).map(({ kind, oldLine, newLine }) => [kind, oldLine, newLine])).toEqual([
      ["context", 41, 41],
      ["removed", 42, null],
      ["added", null, 42],
      ["added", null, 43],
      ["context", 43, 44],
    ]);
  });

  it("restarts the numbering at each hunk header", () => {
    const lines = patchLines("@@ -1 +1 @@\n-a\n+b\n@@ -88,2 +97,1 @@\n c");
    expect(lines[4]).toEqual({ kind: "context", text: " c", oldLine: 88, newLine: 97 });
  });

  it("does not number the no-newline marker", () => {
    const lines = patchLines("@@ -1 +1 @@\n-a\n\\ No newline at end of file\n+a");
    expect(lines[2]).toEqual({
      kind: "meta",
      text: "\\ No newline at end of file",
      oldLine: null,
      newLine: null,
    });
    expect(lines[3]).toEqual({ kind: "added", text: "+a", oldLine: null, newLine: 1 });
  });

  it("returns no lines for an empty patch", () => {
    expect(patchLines("")).toEqual([]);
  });
});

describe("filterFiles", () => {
  const files = [
    { path: "core/contracts/schema.go", oldPath: null },
    { path: "core/new.go", oldPath: "core/old.go" },
    { path: "docs/inventory.md", oldPath: null },
  ] as ChangedFile[];

  it("keeps every file for a blank query", () => {
    expect(filterFiles(files, "  ")).toHaveLength(3);
  });

  it("matches the path and the former path, ignoring case", () => {
    expect(filterFiles(files, "SCHEMA").map((file) => file.path)).toEqual([
      "core/contracts/schema.go",
    ]);
    expect(filterFiles(files, "old.go").map((file) => file.path)).toEqual(["core/new.go"]);
  });
});

describe("selectedFile", () => {
  const files = [{ path: "a.go" }, { path: "b.go" }] as ChangedFile[];

  it("returns the picked file when it is still in the list", () => {
    expect(selectedFile(files, "b.go")?.path).toBe("b.go");
  });

  it("falls back to the first file when nothing is picked or the pick vanished", () => {
    expect(selectedFile(files, null)?.path).toBe("a.go");
    expect(selectedFile(files, "gone.go")?.path).toBe("a.go");
  });

  it("returns nothing when there are no files", () => {
    expect(selectedFile([], null)).toBeNull();
  });
});

describe("fileCountKey", () => {
  it("picks the singular message for exactly one file", () => {
    expect(fileCountKey(1)).toBe("review.fileOne");
  });

  it.each([0, 2, 12])("picks the plural message for %i files", (files) => {
    expect(fileCountKey(files)).toBe("review.fileCount");
  });
});

describe("splitLines", () => {
  it("pairs removed and added runs side by side and keeps context on both sides", () => {
    const lines = patchLines("@@ -1,3 +1,3 @@\n a\n-b\n-c\n+B\n d");
    const items = splitLines(lines);
    expect(
      items.map((item) =>
        item.kind === "full" ? "full" : [item.left?.text ?? "", item.right?.text ?? ""],
      ),
    ).toEqual(["full", [" a", " a"], ["-b", "+B"], ["-c", ""], [" d", " d"]]);
  });

  it("gives unmatched added lines an empty left side", () => {
    const items = splitLines(patchLines("@@ -1 +1,2 @@\n x\n+y"));
    expect(items.at(-1)).toEqual({
      kind: "pair",
      left: null,
      right: expect.objectContaining({ text: "+y" }),
    });
  });
});

describe("foldUnchanged", () => {
  const body = Array.from({ length: 10 }, (_, index) => ` c${index}`).join("\n");

  it("collapses unchanged runs far from any change into a count", () => {
    const items = foldUnchanged(patchLines(`@@ -1,10 +1,10 @@\n${body}\n-x\n+y`), 2);
    const kinds = items.map((item) =>
      item.kind === "fold" ? `fold:${item.count}` : item.line.kind,
    );
    expect(kinds).toEqual([
      "hunk",
      "context",
      "context",
      "fold:6",
      "context",
      "context",
      "removed",
      "added",
    ]);
  });

  it("keeps every line when nothing is far from a change", () => {
    const items = foldUnchanged(patchLines("@@ -1,2 +1,2 @@\n a\n-b\n+c"));
    expect(items.every((item) => item.kind === "line")).toBe(true);
    expect(items).toHaveLength(4);
  });
});

describe("readoutBranch", () => {
  it("prend la branche de session git quand elle est disponible", () => {
    expect(readoutBranch({ branch: "session/alpha" }, "abc1234")).toBe("session/alpha");
  });

  it("retombe sur le head quand session git a échoué", () => {
    expect(readoutBranch(null, "abc1234")).toBe("abc1234");
  });
});

describe("groupByFolder", () => {
  it("groups the files by folder in first-seen order and keeps root files under an empty folder", () => {
    const groups = groupByFolder([
      file("core/contracts/schema.go"),
      file("core/contracts/session.go"),
      file("docs/protocol/inventory.md"),
      file("README.md"),
    ]);
    expect(groups.map((group) => [group.folder, group.files.map((entry) => entry.path)])).toEqual([
      ["core/contracts", ["core/contracts/schema.go", "core/contracts/session.go"]],
      ["docs/protocol", ["docs/protocol/inventory.md"]],
      ["", ["README.md"]],
    ]);
  });

  it("gives the base name of a path", () => {
    expect(baseNameOf("docs/protocol/inventory.md")).toBe("inventory.md");
    expect(baseNameOf("README.md")).toBe("README.md");
  });
});

describe("visibleFileOrder", () => {
  it("orders the files the way the list displays them, folder by folder, so keyboard order matches the screen", () => {
    const files = [file("a/x"), file("b/y"), file("a/z")];
    expect(visibleFileOrder(files, "").map((entry) => entry.path)).toEqual(["a/x", "a/z", "b/y"]);
  });

  it("lists the folders in first-seen order, root files included, not alphabetically", () => {
    const files = [file("README.md"), file("b/y"), file("a/x"), file("b/z")];
    expect(visibleFileOrder(files, "").map((entry) => entry.path)).toEqual([
      "README.md",
      "b/y",
      "b/z",
      "a/x",
    ]);
  });

  it("keeps the folder order when a query filters the files", () => {
    const files = [file("a/x"), file("b/y"), file("a/z")];
    expect(visibleFileOrder(files, "/").map((entry) => entry.path)).toEqual(["a/x", "a/z", "b/y"]);
    expect(visibleFileOrder(files, "y").map((entry) => entry.path)).toEqual(["b/y"]);
  });

  it("returns an empty order for an empty list", () => {
    expect(visibleFileOrder([], "")).toEqual([]);
  });

  it("treats a nested folder as its own group, distinct from its parent", () => {
    const files = [file("a/x"), file("a/b/c/y"), file("a/z")];
    expect(visibleFileOrder(files, "").map((entry) => entry.path)).toEqual([
      "a/x",
      "a/z",
      "a/b/c/y",
    ]);
  });

  it("keeps only the files whose path matches a folder query", () => {
    const files = [file("a/x"), file("b/y"), file("a/z")];
    expect(visibleFileOrder(files, "b/").map((entry) => entry.path)).toEqual(["b/y"]);
  });
});

describe("visibleFolderRows", () => {
  const files = [file("README.md"), file("b/y"), file("a/x"), file("b/z")];

  it("gives each row its position in the visible order, across root and several folders", () => {
    const rows = visibleFolderRows(files, "").flatMap((group) => group.rows);
    expect(rows.map((row) => [row.file.path, row.index])).toEqual([
      ["README.md", 0],
      ["b/y", 1],
      ["b/z", 2],
      ["a/x", 3],
    ]);
  });

  it("keeps the folders in visible order, each row indexed globally rather than per folder", () => {
    expect(
      visibleFolderRows(files, "").map((group) => [
        group.folder,
        group.rows.map((row) => row.index),
      ]),
    ).toEqual([
      ["", [0]],
      ["b", [1, 2]],
      ["a", [3]],
    ]);
  });

  it("keeps each row's position in the visible order once a query filters the files", () => {
    const rows = visibleFolderRows(files, "/").flatMap((group) => group.rows);
    expect(rows.map((row) => [row.file.path, row.index])).toEqual([
      ["b/y", 0],
      ["b/z", 1],
      ["a/x", 2],
    ]);
  });

  it("returns no group for an empty list", () => {
    expect(visibleFolderRows([], "")).toEqual([]);
  });

  it("returns no group when no file matches the query", () => {
    expect(visibleFolderRows(files, "nothing-matches")).toEqual([]);
  });

  it("treats a nested folder as its own group and keeps the indexes continuous across groups", () => {
    const nested = [file("a/x"), file("a/b/x"), file("a/z")];
    expect(
      visibleFolderRows(nested, "").map((group) => [
        group.folder,
        group.rows.map((row) => [row.file.path, row.index]),
      ]),
    ).toEqual([
      [
        "a",
        [
          ["a/x", 0],
          ["a/z", 1],
        ],
      ],
      ["a/b", [["a/b/x", 2]]],
    ]);
  });
});
