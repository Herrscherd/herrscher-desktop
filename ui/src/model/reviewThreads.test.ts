import { describe, expect, it } from "vitest";
import { type PatchLine, renderedNewLines } from "./review";
import {
  anchoredAt,
  anchoredToFile,
  messageCount,
  openThreadCount,
  parseThreads,
  type ReviewThread,
  threadPlace,
} from "./reviewThreads";

const threadsJson = JSON.stringify([
  {
    id: "t1",
    path: "core/contracts/schema.go",
    line: 46,
    resolved: false,
    axis: "bugs",
    comments: [
      { author: "Claude", body: "note", createdAt: "2026-12-13T09:00:00Z", reviewer: true },
    ],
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
      axis: "bugs",
      comments: [
        {
          author: "Claude",
          body: "note",
          createdAt: "2026-12-13T09:00:00Z",
          byReviewer: true,
          mine: false,
        },
      ],
    });
  });

  it("tells the comments of the person from the others", () => {
    const comments = [{ author: "shan", mine: true }, { author: "ana" }];
    const read = parseThreads(JSON.stringify([{ id: "t", path: "a.go", comments }]));
    expect(read?.[0]?.comments.map((comment) => comment.mine)).toEqual([true, false]);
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
    expect(anchoredAt(threads, "core/contracts/schema.go", 46).map((thread) => thread.id)).toEqual([
      "t1",
    ]);
    expect(anchoredAt(threads, "core/contracts/schema.go", 47)).toEqual([]);
    expect(anchoredAt(threads, "other.go", 46)).toEqual([]);
  });

  it("finds nothing on a removed line that has no new-side number", () => {
    expect(anchoredAt(threads, "core/contracts/schema.go", null)).toEqual([]);
  });

  it("compte chaque message d'une conversation, réponses comprises", () => {
    const [first, second] = threads as [ReviewThread, ReviewThread];
    const answer = { author: "ana", body: "vu", createdAt: "", byReviewer: false, mine: false };
    const answered = { ...first, comments: [...first.comments, answer, answer] };
    expect(messageCount([answered, second])).toBe(3);
  });

  it("counts the open threads", () => {
    expect(openThreadCount(threads)).toBe(1);
  });
});

describe("anchoredToFile", () => {
  it("keeps threads whose line is absent from the diff or unknown", () => {
    const threads = [
      { id: "a", path: "x.go", line: 3, resolved: false, axis: null, comments: [] },
      { id: "b", path: "x.go", line: 40, resolved: false, axis: null, comments: [] },
      { id: "c", path: "x.go", line: null, resolved: false, axis: null, comments: [] },
      { id: "d", path: "y.go", line: 40, resolved: false, axis: null, comments: [] },
    ];
    const found = anchoredToFile(threads, "x.go", new Set([3, 4]));
    expect(found.map((thread) => thread.id)).toEqual(["b", "c"]);
  });
});

describe("anchoredToFile on a folded diff", () => {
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
    axis: null,
    comments: [{ author: "ana", body: "b", createdAt: "", byReviewer: false, mine: false }],
  });

  it("keeps a thread on a folded context line at file level", () => {
    const threads = [threadAt(4), threadAt(11)];
    const visible = renderedNewLines(lines, true, false);
    expect(anchoredToFile(threads, "a.go", visible).map((thread) => thread.id)).toEqual(["t4"]);
  });

  it("keeps every thread out of the file level when the diff is not folded", () => {
    const threads = [threadAt(4), threadAt(11)];
    const visible = renderedNewLines(lines, false, false);
    expect(anchoredToFile(threads, "a.go", visible)).toEqual([]);
  });
});

describe("threadPlace", () => {
  it("names the line of a thread, or only its file when it has none", () => {
    const base = { id: "a", resolved: false, axis: null, comments: [] };
    expect(threadPlace({ ...base, path: "x.go", line: 12 })).toBe("x.go:12");
    expect(threadPlace({ ...base, path: "x.go", line: null })).toBe("x.go");
  });
});
