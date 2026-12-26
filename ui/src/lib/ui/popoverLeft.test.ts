import { describe, expect, it } from "vitest";
import { type PopoverAlign, type PopoverPlace, popoverLeft } from "./popoverLeft";

const place: PopoverPlace = {
  align: "start",
  width: 200,
  shift: 0,
  anchor: { left: 400, right: 480 },
  lane: 350,
  column: { left: 300, right: 900 },
  window: { left: 0, right: 1200 },
};

describe("popoverLeft", () => {
  it.each<[PopoverAlign, number]>([
    ["start", 400],
    ["end", 308],
    ["center", 500],
    ["lane", 362],
  ])("aligned on %s", (align, left) => {
    expect(popoverLeft({ ...place, align })).toBe(left);
  });

  it("stays in its column", () => {
    expect(popoverLeft({ ...place, anchor: { left: 850, right: 880 } })).toBe(692);
  });

  it("stays in the window when its column is too narrow", () => {
    const narrow = { left: 1000, right: 1100 };
    expect(popoverLeft({ ...place, anchor: narrow, column: narrow })).toBe(992);
  });
});
