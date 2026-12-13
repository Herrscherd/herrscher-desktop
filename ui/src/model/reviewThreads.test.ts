import { describe, expect, it } from "vitest";
import { type PatchLine, renderedNewLines } from "./review";
import {
  fileLevelThreads,
  fixRequestText,
  openThreadCount,
  parseThreads,
  type ReviewThread,
  threadCountByPath,
  threadPlace,
  threadsAt,
} from "./reviewThreads";

const threadsJson = JSON.stringify([
  {
    id: "t1",
    path: "core/contracts/schema.go",
    line: 46,
    resolved: false,
    comments: [{ author: "Claude", body: "note", createdAt: "2026-12-13T09:00:00Z" }],
  },
  {
    id: "t2",
    path: "core/contracts/schema.go",
    line: 0,
    resolved: true,
    comments: [],
  },
  { id: "", path: "x.go", line: 1, resolved: false, comments: [] },
  "not a thread",
]);

describe("parseThreads", () => {
  it("reads the threads and drops the rows without an id or a path", () => {
    const threads = parseThreads(threadsJson);
    expect(threads?.map((thread) => thread.id)).toEqual(["t1", "t2"]);
    expect(threads?.[0]).toEqual({
      id: "t1",
      path: "core/contracts/schema.go",
      line: 46,
      resolved: false,
      comments: [{ author: "Claude", body: "note", createdAt: "2026-12-13T09:00:00Z" }],
    });
  });

  it("keeps a thread that has no line as a file-level thread", () => {
    expect(parseThreads(threadsJson)?.[1]?.line).toBeNull();
  });

  it("refuses a reply that is not a list", () => {
    expect(parseThreads('{"threads": []}')).toBeNull();
    expect(parseThreads("not json")).toBeNull();
  });
});

describe("thread selection", () => {
  const threads = parseThreads(threadsJson) as ReviewThread[];

  it("finds the threads anchored on a new-side line of a file", () => {
    expect(threadsAt(threads, "core/contracts/schema.go", 46).map((thread) => thread.id)).toEqual([
      "t1",
    ]);
    expect(threadsAt(threads, "core/contracts/schema.go", 47)).toEqual([]);
    expect(threadsAt(threads, "other.go", 46)).toEqual([]);
  });

  it("finds nothing on a removed line that has no new-side number", () => {
    expect(threadsAt(threads, "core/contracts/schema.go", null)).toEqual([]);
  });

  it("counts the open threads and the threads per file", () => {
    expect(openThreadCount(threads)).toBe(1);
    expect(threadCountByPath(threads).get("core/contracts/schema.go")).toBe(2);
  });
});

describe("fileLevelThreads", () => {
  it("keeps threads whose line is absent from the diff or unknown", () => {
    const threads = [
      { id: "a", path: "x.go", line: 3, resolved: false, comments: [] },
      { id: "b", path: "x.go", line: 40, resolved: false, comments: [] },
      { id: "c", path: "x.go", line: null, resolved: false, comments: [] },
      { id: "d", path: "y.go", line: 40, resolved: false, comments: [] },
    ];
    const found = fileLevelThreads(threads, "x.go", new Set([3, 4]));
    expect(found.map((thread) => thread.id)).toEqual(["b", "c"]);
  });
});

describe("fileLevelThreads on a folded diff", () => {
  const unchanged: PatchLine[] = Array.from({ length: 12 }, (_, index) => ({
    kind: "context",
    text: "x",
    oldLine: index + 1,
    newLine: index + 1,
  }));
  const lines: PatchLine[] = [
    { kind: "hunk", text: "@@", oldLine: null, newLine: null },
    ...unchanged,
    { kind: "added", text: "y", oldLine: null, newLine: 13 },
  ];
  const threadAt = (line: number): ReviewThread => ({
    id: `t${line}`,
    path: "a.go",
    line,
    resolved: false,
    comments: [{ author: "ana", body: "b", createdAt: "" }],
  });

  it("keeps a thread on a folded context line at file level", () => {
    const threads = [threadAt(4), threadAt(11)];
    const visible = renderedNewLines(lines, true, false);
    expect(fileLevelThreads(threads, "a.go", visible).map((thread) => thread.id)).toEqual(["t4"]);
  });

  it("keeps every thread out of the file level when the diff is not folded", () => {
    const threads = [threadAt(4), threadAt(11)];
    const visible = renderedNewLines(lines, false, false);
    expect(fileLevelThreads(threads, "a.go", visible)).toEqual([]);
  });
});

describe("threadPlace", () => {
  it("names the line of a thread, or only its file when it has none", () => {
    const base = { id: "a", resolved: false, comments: [] };
    expect(threadPlace({ ...base, path: "x.go", line: 12 })).toBe("x.go:12");
    expect(threadPlace({ ...base, path: "x.go", line: null })).toBe("x.go");
  });
});

describe("fixRequestText", () => {
  it("lists the place and the first comment after the prompt", () => {
    const thread = {
      id: "a",
      path: "x.go",
      line: 3,
      resolved: false,
      comments: [{ author: "Grok", body: "bug", createdAt: "" }],
    };
    expect(fixRequestText("Corrige :", thread)).toBe("Corrige :\n- x.go:3 : bug");
  });

  it("quotes the first comment when the thread has several", () => {
    const thread = {
      id: "a",
      path: "x.go",
      line: 3,
      resolved: false,
      comments: [
        { author: "Grok", body: "premier constat", createdAt: "" },
        { author: "ana", body: "réponse", createdAt: "" },
      ],
    };
    expect(fixRequestText("Corrige :", thread)).toBe("Corrige :\n- x.go:3 : premier constat");
  });
});
