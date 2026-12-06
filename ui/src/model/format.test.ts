import { describe, expect, it } from "vitest";
import { formatDollars } from "./format";

describe("formatDollars", () => {
  it("prints a whole amount without decimals", () => {
    expect(formatDollars(5)).toBe("$5");
  });

  it("prints any other amount with two decimals", () => {
    expect(formatDollars(1.84)).toBe("$1.84");
    expect(formatDollars(0.5)).toBe("$0.50");
  });
});
