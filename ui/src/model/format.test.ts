import { describe, expect, it } from "vitest";
import { formatDollars } from "./format";

describe("formatDollars", () => {
  it("prints a whole amount without decimals", () => {
    expect(formatDollars("en", 5)).toBe("$5");
  });

  it("prints a whole amount of zero without decimals", () => {
    expect(formatDollars("en", 0)).toBe("$0");
  });

  it("prints a fractional amount of one dollar or more with two decimals", () => {
    expect(formatDollars("en", 1.84)).toBe("$1.84");
  });

  it("prints a fractional amount under one dollar with up to three decimals", () => {
    expect(formatDollars("en", 0.5)).toBe("$0.50");
    expect(formatDollars("en", 0.042)).toBe("$0.042");
    expect(formatDollars("en", 0.004)).toBe("$0.004");
  });

  it("shows a non-zero amount that rounds to zero as a bound", () => {
    expect(formatDollars("en", 0.0004)).toBe("<$0.001");
    expect(formatDollars("en", 0.0005)).toBe("$0.001");
  });

  it("bounds a tiny negative amount and never prints a negative zero", () => {
    expect(formatDollars("en", -0.0004)).toBe(">-$0.001");
    expect(formatDollars("en", -0)).toBe("$0");
  });

  it("follows the interface language", () => {
    expect(formatDollars("fr", 1.84)).toBe("1,84\u00a0$");
    expect(formatDollars("fr", 0.0004)).toBe("<0,001\u00a0$");
  });
});
