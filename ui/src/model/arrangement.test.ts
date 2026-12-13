import { describe, expect, it } from "vitest";
import { moveEntry, orderBy, visibleIn } from "./arrangement";

describe("moveEntry", () => {
  it("moves an entry one place up or down", () => {
    expect(moveEntry(["a", "b", "c"], "b", 1)).toEqual(["a", "c", "b"]);
    expect(moveEntry(["a", "b", "c"], "b", -1)).toEqual(["b", "a", "c"]);
  });

  it("keeps the order when the move leaves the list or the entry is unknown", () => {
    expect(moveEntry(["a", "b"], "a", -1)).toEqual(["a", "b"]);
    expect(moveEntry(["a", "b"], "b", 1)).toEqual(["a", "b"]);
    expect(moveEntry(["a", "b"], "z", 1)).toEqual(["a", "b"]);
  });
});

describe("orderBy", () => {
  it("follows the saved order and keeps unknown items last, in their own order", () => {
    const items = ["x", "b", "y", "a"];
    expect(orderBy(items, (item) => item, ["a", "b"])).toEqual(["a", "b", "x", "y"]);
  });
});

describe("visibleIn", () => {
  it("drops the hidden keys", () => {
    expect(visibleIn(["a", "b", "c"], (item) => item, ["b"])).toEqual(["a", "c"]);
  });
});
