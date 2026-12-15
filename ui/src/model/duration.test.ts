import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { formatDuration } from "./duration";

describe("formatDuration", () => {
  it("names a duration in English with the plural handled", () => {
    const t = translator("en");
    expect(formatDuration(600, "en", t)).toBe("10 minutes");
    expect(formatDuration(60, "en", t)).toBe("1 minute");
    expect(formatDuration(3600, "en", t)).toBe("1 hour");
    expect(formatDuration(5430, "en", t)).toBe("1 hour 30 minutes 30 seconds");
  });

  it("names a duration in French with the plural handled", () => {
    const t = translator("fr");
    expect(formatDuration(600, "fr", t)).toBe("10 minutes");
    expect(formatDuration(60, "fr", t)).toBe("1 minute");
    expect(formatDuration(7200, "fr", t)).toBe("2 heures");
    expect(formatDuration(5430, "fr", t)).toBe("1 heure 30 minutes 30 secondes");
  });
});
