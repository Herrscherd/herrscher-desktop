import { describe, expect, it } from "vitest";
import { elapsedSince } from "./time";

const now = new Date(2026, 11, 6, 15, 0).getTime();

describe("elapsedSince", () => {
  it("counts whole minutes inside the first hour", () => {
    expect(elapsedSince(now - 12 * 60_000, now)).toEqual({ unit: "minutes", count: 12 });
  });

  it("counts whole hours on the same day", () => {
    expect(elapsedSince(now - 61 * 60_000, now)).toEqual({ unit: "hours", count: 1 });
  });

  it("says yesterday when the start is on the previous calendar day", () => {
    expect(elapsedSince(new Date(2026, 11, 5, 23, 30).getTime(), now)).toEqual({
      unit: "yesterday",
    });
  });

  it("counts days beyond yesterday", () => {
    expect(elapsedSince(new Date(2026, 11, 3, 12).getTime(), now)).toEqual({
      unit: "days",
      count: 3,
    });
  });

  it("never reports a negative duration", () => {
    expect(elapsedSince(now + 5 * 60_000, now)).toEqual({ unit: "minutes", count: 0 });
  });
});
