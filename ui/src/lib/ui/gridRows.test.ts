import { describe, expect, it } from "vitest";
import { itemsInView } from "./gridRows";

const grid = {
  height: 600,
  scrollHeight: 14 + 200 * 110 - 10 + 14,
  paddingTop: 14,
  paddingBottom: 14,
  rowGap: 10,
  columns: 5,
  count: 998,
};

describe("itemsInView", () => {
  it("counts a row cut by either edge as whole rows", () => {
    expect(itemsInView({ ...grid, top: 14 + 96 * 110 + 40 })).toEqual({ from: 480, to: 510 });
  });

  it("leaves out a row that only touches an edge", () => {
    expect(itemsInView({ ...grid, top: 14 + 96 * 110, height: 550 })).toEqual({
      from: 480,
      to: 505,
    });
  });

  it("keeps a row whose last pixels still show", () => {
    expect(itemsInView({ ...grid, top: 14 + 96 * 110 - 12 }).from).toBe(475);
  });

  it("stops at the last item of an unfinished row", () => {
    expect(itemsInView({ ...grid, top: grid.scrollHeight - 600 })).toEqual({ from: 970, to: 998 });
  });

  it("starts at the first item above the first row", () => {
    expect(itemsInView({ ...grid, top: 0 })).toEqual({ from: 0, to: 30 });
  });
});
