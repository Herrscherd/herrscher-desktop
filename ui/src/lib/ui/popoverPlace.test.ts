import { describe, expect, it } from "vitest";
import { popoverTop } from "./popoverPlace";

const place = (top: number, height: number) =>
  popoverTop({ top, bottom: top + 28 }, height, 900, 6, 8);

describe("popoverTop", () => {
  it("opens under its trigger while it fits", () => {
    expect(place(100, 300)).toBe(134);
    expect(place(558, 300)).toBe(592);
  });

  it("opens above when the bottom of the window would cut it", () => {
    expect(place(559, 300)).toBe(253);
  });

  it("stays under when neither side has room", () => {
    expect(place(300, 880)).toBe(334);
  });
});
