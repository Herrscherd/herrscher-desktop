import { describe, expect, it } from "vitest";
import { retryDelay } from "./reconnect";

describe("retryDelay", () => {
  it("doubles after each failed attempt", () => {
    expect([0, 1, 2, 3].map(retryDelay)).toEqual([2000, 4000, 8000, 16000]);
  });

  it("stops growing at thirty seconds", () => {
    expect(retryDelay(4)).toBe(30000);
    expect(retryDelay(40)).toBe(30000);
  });

  it("treats a nonsense attempt as the first one", () => {
    expect(retryDelay(-3)).toBe(2000);
  });
});
