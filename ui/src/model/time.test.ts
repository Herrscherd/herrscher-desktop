import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { translator } from "../i18n";
import {
  clockOfDay,
  clockReading,
  datedClock,
  dayClock,
  durationText,
  elapsedSince,
  elapsedText,
  shortDate,
  stepClock,
} from "./time";

const now = new Date(2026, 11, 6, 15, 0).getTime();

describe("clockOfDay", () => {
  it("writes the wall-clock hour and minute in 24-hour form in both languages", () => {
    const launch = new Date(2026, 11, 7, 14, 3).getTime();
    expect(clockOfDay(launch, "fr")).toBe("14:03");
    expect(clockOfDay(launch, "en")).toBe("14:03");
  });

  it("pads the hour and minute of a morning launch", () => {
    expect(clockOfDay(new Date(2026, 11, 7, 9, 5).getTime(), "en")).toBe("09:05");
  });
});

describe("datedClock", () => {
  const t = translator("fr");

  it.each([
    [new Date(2026, 11, 6, 0, 5), "aujourd’hui à 00:05"],
    [new Date(2026, 11, 5, 23, 55), "hier à 23:55"],
    [new Date(2026, 11, 4, 14, 3), "4 décembre à 14:03"],
  ])("names the day of %s", (instant, shown) => {
    expect(datedClock(instant.getTime(), now, "fr", t)).toBe(shown);
  });
});

describe("dayClock", () => {
  const t = translator("fr");

  it.each([
    [new Date(2026, 11, 6, 14, 2), "14:02"],
    [new Date(2026, 11, 5, 23, 55), "hier"],
    [new Date(2026, 11, 3, 14, 3), "3 déc."],
  ])("writes the short day of %s", (instant, shown) => {
    expect(dayClock(instant.getTime(), now, "fr", t)).toBe(shown);
  });
});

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
  it("writes seconds under one minute", () => {
    expect(elapsedSince(now, now)).toEqual({ unit: "seconds", count: 0 });
    expect(elapsedSince(now - 40_000, now)).toEqual({ unit: "seconds", count: 40 });
    expect(elapsedSince(now - 59_000, now)).toEqual({ unit: "seconds", count: 59 });
  });

  it("truncates a partial second instead of rounding it up", () => {
    expect(elapsedSince(now - 59_999, now)).toEqual({ unit: "seconds", count: 59 });
  });

  it("switches to whole minutes at sixty seconds", () => {
    expect(elapsedSince(now - 60_000, now)).toEqual({ unit: "minutes", count: 1 });
  });

  it("counts whole minutes inside the first hour", () => {
    expect(elapsedSince(now - 12 * 60_000, now)).toEqual({ unit: "minutes", count: 12 });
  });

  it("keeps counting minutes up to the last second before one hour", () => {
    expect(elapsedSince(now - 3_599_000, now)).toEqual({ unit: "minutes", count: 59 });
  });

  it("switches to whole hours at exactly one hour", () => {
    expect(elapsedSince(now - 3_600_000, now)).toEqual({ unit: "hours", count: 1 });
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
    expect(elapsedSince(now + 5 * 60_000, now)).toEqual({ unit: "seconds", count: 0 });
  });
});

describe("elapsedText", () => {
  it("writes seconds in both languages", () => {
    expect(elapsedText({ unit: "seconds", count: 40 }, translator("en"))).toBe("40 s");
    expect(elapsedText({ unit: "seconds", count: 40 }, translator("fr"))).toBe("40 s");
  });
});

function pinParisTimezone() {
  const originalTimezone = process.env.TZ;

  beforeAll(() => {
    process.env.TZ = "Europe/Paris";
  });

  afterAll(() => {
    if (originalTimezone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = originalTimezone;
    }
  });
}

describe("elapsedSince just after local midnight", () => {
  const justAfterMidnight = new Date(2026, 11, 17, 0, 0, 20).getTime();

  pinParisTimezone();

  it("writes seconds, not yesterday, for an activity 40 s old across midnight", () => {
    expect(elapsedSince(justAfterMidnight - 40_000, justAfterMidnight)).toEqual({
      unit: "seconds",
      count: 40,
    });
  });

  it("writes minutes, not yesterday, for an activity 53 min old across midnight", () => {
    expect(elapsedSince(justAfterMidnight - 53 * 60_000, justAfterMidnight)).toEqual({
      unit: "minutes",
      count: 53,
    });
  });
});

describe("elapsedSince outside a daylight-saving change", () => {
  const hour = 60 * 60_000;

  pinParisTimezone();

  it("counts calendar days across a December night without a clock change", () => {
    const start = new Date(2026, 11, 4, 23, 30).getTime();
    expect(elapsedSince(start, new Date(2026, 11, 7, 0, 30).getTime())).toEqual({
      unit: "days",
      count: 3,
    });
  });

  it("counts 48 hours of a December stretch as two days", () => {
    const start = new Date(2026, 11, 4, 9, 0).getTime();
    expect(elapsedSince(start, start + 48 * hour)).toEqual({ unit: "days", count: 2 });
  });
});

describe("elapsedSince across a daylight-saving change", () => {
  const hour = 60 * 60_000;

  pinParisTimezone();

  it("counts 48 hours as two days over the spring change", () => {
    const start = new Date(2026, 2, 28, 23, 30).getTime();
    expect(elapsedSince(start, start + 48 * hour)).toEqual({ unit: "days", count: 2 });
  });

  it("keeps yesterday for a short night that crosses the spring change", () => {
    const start = new Date(2026, 2, 28, 23, 30).getTime();
    expect(elapsedSince(start, new Date(2026, 2, 29, 6, 0).getTime())).toEqual({
      unit: "yesterday",
    });
  });

  it("counts 48 hours as two days over the autumn change, not as yesterday", () => {
    const start = new Date(2026, 9, 24, 0, 30).getTime();
    expect(elapsedSince(start, start + 48 * hour)).toEqual({ unit: "days", count: 2 });
  });

  it("labels two calendar days as two days over the spring night", () => {
    const start = new Date(2026, 2, 28, 23, 30).getTime();
    expect(elapsedSince(start, new Date(2026, 2, 30, 0, 30).getTime())).toEqual({
      unit: "days",
      count: 2,
    });
  });

  it("labels two calendar days as two days over the autumn night", () => {
    const start = new Date(2026, 9, 24, 23, 30).getTime();
    expect(elapsedSince(start, new Date(2026, 9, 26, 0, 30).getTime())).toEqual({
      unit: "days",
      count: 2,
    });
  });

  it("rounds a two-and-a-half-day stretch up over the spring change", () => {
    const start = new Date(2026, 2, 28, 23, 30).getTime();
    expect(elapsedSince(start, start + 60 * hour)).toEqual({ unit: "days", count: 3 });
  });
});

describe("durationText", () => {
  const t = translator("en");

  it("writes a short duration in seconds only", () => {
    expect(durationText(38_000, t)).toBe("38 s");
  });

  it("writes a longer duration in minutes and seconds", () => {
    expect(durationText(161_000, t)).toBe("2 min 41");
  });

  it("pads the seconds of a minute to two digits in both languages", () => {
    expect(durationText(62_000, translator("en"))).toBe("1 min 02");
    expect(durationText(62_000, translator("fr"))).toBe("1 min 02");
  });
});

describe("shortDate", () => {
  it("writes the day and the short month of each language", () => {
    expect(shortDate("2026-11-04T12:00:00Z", "fr")).toBe("4 nov.");
    expect(shortDate("2026-11-04T12:00:00Z", "en")).toBe("Nov 4");
  });

  it("has nothing to write for a missing or unreadable date", () => {
    expect(shortDate("", "fr")).toBeNull();
    expect(shortDate("hier", "fr")).toBeNull();
  });
});
