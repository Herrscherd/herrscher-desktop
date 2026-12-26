import { describe, expect, it } from "vitest";
import { ageOf, reviewersOf } from "./reviewers";
import type { ReviewThread } from "./reviewThreads";

const minute = 60_000;
const now = Date.parse("2026-12-13T12:00:00Z");

function thread(id: string, author: string, createdAt: string, resolved = false): ReviewThread {
  return {
    id,
    path: "x.go",
    line: 1,
    resolved,
    axis: null,
    comments: [{ author, body: "note", createdAt, mine: false, byReviewer: author === "Grok" }],
  };
}

describe("reviewersOf", () => {
  it("counts the remarks of each reviewer and keeps the latest one", () => {
    const threads = [
      thread("a", "Grok", "2026-12-13T11:00:00Z"),
      thread("b", "Grok", "2026-12-13T11:30:00Z", true),
      thread("c", "Léo", "2026-12-13T10:00:00Z"),
    ];
    expect(reviewersOf(threads)).toEqual([
      { author: "Grok", byAgent: true, remarks: 2, latest: "2026-12-13T11:30:00Z" },
      { author: "Léo", byAgent: false, remarks: 1, latest: "2026-12-13T10:00:00Z" },
    ]);
  });

  it("orders by remarks, then by name, and skips threads without an author", () => {
    const threads = [
      thread("a", "Zoé", "2026-12-13T11:00:00Z"),
      thread("b", "Ada", "2026-12-13T11:00:00Z"),
      thread("c", "", "2026-12-13T11:00:00Z"),
      { id: "d", path: "x.go", line: null, resolved: false, axis: null, comments: [] },
    ];
    expect(reviewersOf(threads).map((reviewer) => reviewer.author)).toEqual(["Ada", "Zoé"]);
  });
});

describe("ageOf", () => {
  it("reads a comment posted under a minute as now", () => {
    expect(ageOf(now, "2026-12-13T11:59:30Z")).toEqual({ unit: "now" });
  });

  it("counts whole minutes, hours and days", () => {
    expect(ageOf(now, new Date(now - 4 * minute).toISOString())).toEqual({
      unit: "minutes",
      count: 4,
    });
    expect(ageOf(now, "2026-12-13T09:30:00Z")).toEqual({ unit: "hours", count: 2 });
    expect(ageOf(now, "2026-12-10T12:00:00Z")).toEqual({ unit: "days", count: 3 });
  });

  it("returns nothing for a date that cannot be read", () => {
    expect(ageOf(now, "pas une date")).toBeNull();
  });

  it("never reads a comment from the future as negative", () => {
    expect(ageOf(now, "2026-12-13T13:00:00Z")).toEqual({ unit: "now" });
  });
});
