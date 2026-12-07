import { describe, expect, it } from "vitest";
import {
  type ChangedFile,
  fileCountKey,
  parseChanges,
  patchLines,
  selectedFile,
  shortHead,
} from "./review";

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
        },
      ],
      totals: { files: 2, added: 4, removed: 1 },
      truncated: false,
    });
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
  it("classifies the header, the hunks and the changed lines of a patch", () => {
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
    expect(lines.map((line) => line.kind)).toEqual([
      "meta",
      "meta",
      "meta",
      "meta",
      "hunk",
      "context",
      "removed",
      "added",
    ]);
  });

  it("keeps a removed line whose text starts with dashes as a changed line", () => {
    const lines = patchLines("@@ -1 +0,0 @@\n--- a comment");
    expect(lines[1]).toEqual({ kind: "removed", text: "--- a comment" });
  });

  it("returns no lines for an empty patch", () => {
    expect(patchLines("")).toEqual([]);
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

describe("shortHead", () => {
  it("keeps the seven first characters of the head", () => {
    expect(shortHead("9c1d2e3f4a5b")).toBe("9c1d2e3");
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
