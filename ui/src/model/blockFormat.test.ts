import { describe, expect, it } from "vitest";
import { formatValue } from "./blockFormat";

const now = Date.parse("2026-12-12T12:00:00Z");

describe("formatValue", () => {
  it("leaves an absent value without text", () => {
    expect(formatValue("number", undefined, "en", now)).toBeNull();
    expect(formatValue("badge", null, "en", now)).toBeNull();
  });

  it("groups the thousands of a number in the language of the app", () => {
    expect(formatValue("number", 1234567, "en", now)).toBe("1,234,567");
    expect(formatValue("number", 1234567, "fr", now)).toMatch(/^1\s234\s567$/u);
  });

  it("shows a byte count with the largest unit that fits", () => {
    expect(formatValue("bytes", 1500, "en", now)).toBe("1.5 kB");
    expect(formatValue("bytes", 3_000_000_000, "en", now)).toBe("3 GB");
  });

  it("shows a duration in the largest unit that fits", () => {
    expect(formatValue("duration", 90_000, "en", now)).toBe("1.5 minutes");
  });

  it("shows a relative time against the given instant", () => {
    expect(formatValue("relative", now - 3_600_000 * 2, "en", now)).toBe("2 hours ago");
    expect(formatValue("relative", "2026-12-13T12:00:00Z", "en", now)).toBe("tomorrow");
  });

  it("keeps the text of a relative time that cannot be read as a date", () => {
    expect(formatValue("relative", "jamais", "en", now)).toBe("jamais");
  });

  it("refuses a time that is neither a number nor a text", () => {
    expect(formatValue("time", { at: 1 }, "en", now)).toBeNull();
  });

  it("falls back to the raw value for a format without a rule", () => {
    expect(formatValue("badge", "ok", "en", now)).toBe("ok");
    expect(formatValue("code", { a: 1 }, "en", now)).toBe('{"a":1}');
  });
});
