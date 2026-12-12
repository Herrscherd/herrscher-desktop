import { describe, expect, it } from "vitest";
import { parseDaemonProbedAt } from "./app";

describe("parseDaemonProbedAt", () => {
  it("reads the probe instant of the health snapshot", () => {
    expect(parseDaemonProbedAt('{"version":"0.23","probed_at":"2026-12-12T10:00:00Z"}')).toBe(
      Date.parse("2026-12-12T10:00:00Z"),
    );
  });

  it("returns null when the instant is missing or unreadable", () => {
    expect(parseDaemonProbedAt('{"version":"0.23"}')).toBeNull();
    expect(parseDaemonProbedAt('{"probed_at":"yesterday"}')).toBeNull();
    expect(parseDaemonProbedAt("[]")).toBeNull();
  });
});
