import { describe, expect, it } from "vitest";
import { formatDollars } from "./format";

describe("formatDollars", () => {
  it("prints a whole amount without decimals", () => {
    expect(formatDollars(5)).toBe("$5");
  });

  it("prints a whole amount of zero without decimals", () => {
    expect(formatDollars(0)).toBe("$0");
  });

  it("prints a fractional amount of one dollar or more with two decimals", () => {
    expect(formatDollars(1.84)).toBe("$1.84");
  });

  it("prints a fractional amount under one dollar with three decimals", () => {
    expect(formatDollars(0.5)).toBe("$0.500");
    expect(formatDollars(0.042)).toBe("$0.042");
    expect(formatDollars(0.004)).toBe("$0.004");
  });
});
