import { describe, expect, it } from "vitest";
import { ariaSortOf, type SortState } from "./sortState";

const columns = ["title", "kind", "model", "cost"] as const;

describe("ariaSortOf", () => {
  it("marks only the sorted column with its direction", () => {
    const state: SortState<(typeof columns)[number]> = { key: "kind", direction: "ascending" };
    const sorts = columns.map((key) => ariaSortOf(state, key));
    expect(sorts).toEqual([undefined, "ascending", undefined, undefined]);
  });

  it("renders the descending direction", () => {
    const state: SortState<(typeof columns)[number]> = { key: "cost", direction: "descending" };
    const sorts = columns.map((key) => ariaSortOf(state, key));
    expect(sorts).toEqual([undefined, undefined, undefined, "descending"]);
  });

  it("returns undefined for every column when no sort state is set", () => {
    expect(columns.map((key) => ariaSortOf(null, key))).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    expect(columns.map((key) => ariaSortOf(undefined, key))).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });
});
