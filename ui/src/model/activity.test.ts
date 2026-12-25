import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { translator } from "../i18n";
import { activityLabel, activityReading, isWithinTheHour } from "./activity";
import { DaemonClock } from "./clock.svelte";

const minute = 60_000;
const daemonNow = Date.UTC(2026, 11, 7, 10, 0);
const en = translator("en");

describe("activityReading", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("measures the duration between two daemon instants", () => {
    expect(activityReading(daemonNow - 12 * minute, daemonNow)).toEqual({
      kind: "elapsed",
      elapsed: { unit: "minutes", count: 12 },
    });
  });

  it("never reads the local clock when measuring a duration", () => {
    vi.setSystemTime(new Date(2026, 0, 1, 3, 0));
    expect(activityReading(daemonNow - 40 * minute, daemonNow)).toEqual({
      kind: "elapsed",
      elapsed: { unit: "minutes", count: 40 },
    });
  });

  it("gives an absolute instant and no duration while the daemon clock is unknown", () => {
    vi.setSystemTime(new Date(2026, 11, 7, 12, 0));
    expect(activityReading(daemonNow - 12 * minute, null)).toEqual({
      kind: "instant",
      instant: daemonNow - 12 * minute,
    });
  });

  it("returns none without an activity instant", () => {
    expect(activityReading(null, daemonNow)).toEqual({ kind: "none" });
    expect(activityLabel(activityReading(null, daemonNow), "en", en)).toBe("");
  });

  it("measures from the offset calibrated by the daemon clock, not from Date.now", () => {
    const clock = new DaemonClock();
    const localAtObservation = 10_000_000;
    clock.observe(localAtObservation, daemonNow, true);
    const localLater = localAtObservation + 90 * minute;
    vi.setSystemTime(new Date(2030, 0, 1));
    expect(activityReading(daemonNow - 30 * minute, clock.at(localLater))).toEqual({
      kind: "elapsed",
      elapsed: { unit: "hours", count: 2 },
    });
  });
});

describe("isWithinTheHour", () => {
  it.each([
    [0, true],
    [59, true],
    [60, false],
    [2 * 24 * 60, false],
  ])("reads an activity %i minutes old", (minutes, expected) => {
    expect(isWithinTheHour(activityReading(daemonNow - minutes * minute, daemonNow))).toBe(
      expected,
    );
  });

  it("claims nothing while the daemon clock is unknown", () => {
    expect(isWithinTheHour(activityReading(daemonNow, null))).toBe(false);
  });
});
