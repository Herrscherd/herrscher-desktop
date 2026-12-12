import { describe, expect, it } from "vitest";
import { firstFittingLevel } from "./collapseLevel";

describe("firstFittingLevel", () => {
  it("keeps level 0 when the title fits with nothing hidden", () => {
    expect(firstFittingLevel(3, () => true)).toBe(0);
  });

  it("stops at the first intermediate level where the title fits", () => {
    const probed: number[] = [];
    const level = firstFittingLevel(3, (candidate) => {
      probed.push(candidate);
      return candidate >= 2;
    });
    expect(level).toBe(2);
    expect(probed).toEqual([0, 1, 2]);
  });

  it("returns the deepest level when the title never fits", () => {
    expect(firstFittingLevel(3, () => false)).toBe(3);
  });

  it("returns 0 when there is no level to hide", () => {
    expect(firstFittingLevel(0, () => false)).toBe(0);
  });

  it("does not depend on the level chosen by a previous call", () => {
    const fitsFromOne = (candidate: number) => candidate >= 1;
    const first = firstFittingLevel(3, fitsFromOne);
    firstFittingLevel(3, () => false);
    firstFittingLevel(3, () => true);
    expect(firstFittingLevel(3, fitsFromOne)).toBe(first);
    expect(first).toBe(1);
  });
});
