import { describe, expect, it } from "vitest";
import { indentPixels } from "./indent";

describe("indentPixels", () => {
  it("keeps the first level flush and steps 16 px for each deeper level", () => {
    expect([1, 2, 3].map((depth) => indentPixels(depth))).toEqual([0, 16, 32]);
  });

  it("never indents a depth below the first level", () => {
    expect(indentPixels(0)).toBe(0);
  });

  it("caps the indent so a deep lineage stays inside the panel", () => {
    expect([5, 6, 40].map((depth) => indentPixels(depth))).toEqual([64, 64, 64]);
  });
});
