import { describe, expect, it } from "vitest";
import { clockReading, elapsedSince, stepClock } from "./time";

const now = new Date(2026, 11, 6, 15, 0).getTime();

describe("clockReading", () => {
  it("splits a duration into whole minutes and seconds", () => {
    expect(clockReading(192_900)).toEqual({ minutes: 3, seconds: 12 });
  });

  it("never reports a negative duration", () => {
    expect(clockReading(-4_000)).toEqual({ minutes: 0, seconds: 0 });
  });
});

describe("stepClock", () => {
  it("writes the seconds of a short step with two digits", () => {
    expect(stepClock(38_000)).toBe("0:38");
    expect(stepClock(5_000)).toBe("0:05");
  });

  it("keeps counting minutes past the first hour", () => {
    expect(stepClock(3_605_000)).toBe("60:05");
  });
});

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
