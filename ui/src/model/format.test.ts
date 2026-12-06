import { describe, expect, it } from "vitest";
import { formatDollars } from "./format";

describe("formatDollars", () => {
  it("prints a dollar sign, two decimals and a dot", () => {
    expect(formatDollars(1.84)).toBe("$1.84");
    expect(formatDollars(5)).toBe("$5.00");
  });

  it("keeps a third decimal for sub-dollar amounts", () => {
    expect(formatDollars(0.042)).toBe("$0.042");
  });

  it("never adds a country code", () => {
    expect(formatDollars(6.42)).not.toContain("US");
  });
});
