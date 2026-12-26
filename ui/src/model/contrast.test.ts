import { describe, expect, it } from "vitest";
import { contrastRatio, type Rgb, rgbOf } from "./contrast";

const black: Rgb = [0, 0, 0];
const white: Rgb = [255, 255, 255];

describe("rgbOf", () => {
  it("reads a six digit colour in either case", () => {
    expect(rgbOf("#f0ABfc")).toEqual([240, 171, 252]);
  });

  it.each(["", "#fff", "f0abfc", "#f0abfcff", "rouge"])("refuses %j", (color) => {
    expect(rgbOf(color)).toBeNull();
  });
});

describe("contrastRatio", () => {
  it("spans the two ends of the WCAG scale", () => {
    expect(contrastRatio(black, white)).toBeCloseTo(21, 5);
    expect(contrastRatio(white, white)).toBe(1);
  });

  it("weighs each channel as WCAG does, whichever colour comes first", () => {
    expect(contrastRatio([255, 0, 0], white)).toBeCloseTo(3.998, 3);
    expect(contrastRatio(white, [0, 128, 0])).toBeCloseTo(5.137, 2);
  });
});
