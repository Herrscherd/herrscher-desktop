import { describe, expect, it } from "vitest";
import { isDue } from "./cadence";

describe("isDue", () => {
  it("is due when nothing was read yet", () => {
    expect(isDue(null, 60000, 0)).toBe(true);
  });

  it("is due once the interval has elapsed exactly", () => {
    expect(isDue(0, 60000, 60000)).toBe(true);
  });

  it("is not due before the interval has elapsed", () => {
    expect(isDue(0, 60000, 59999)).toBe(false);
  });
});
