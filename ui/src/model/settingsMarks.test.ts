import { describe, expect, it } from "vitest";
import { type HealthSnapshot, parseHealth } from "./health";
import { settingsMark } from "./settingsMarks";

function snapshotOf(checks: { group: string; name: string; state: string }[]): HealthSnapshot {
  const snapshot = parseHealth(JSON.stringify({ pid: 1, version: "0.23.0", socket: "", checks }));
  if (snapshot === null) {
    throw new Error("unreadable health");
  }
  return snapshot;
}

describe("settingsMark", () => {
  it("counts the gateways of the daemon beside their entry", () => {
    const snapshot = snapshotOf([
      { group: "gateways", name: "discord", state: "ok" },
      { group: "gateways", name: "telegram", state: "off" },
      { group: "backends", name: "claude", state: "ok" },
    ]);
    expect(settingsMark("passerelles", snapshot)).toEqual({ kind: "count", count: 2 });
  });

  it("shows no count when the daemon has no gateway", () => {
    expect(settingsMark("passerelles", snapshotOf([]))).toBeNull();
  });

  it.each(["degraded", "down"])("alerts beside the providers when one is %s", (state) => {
    const snapshot = snapshotOf([
      { group: "backends", name: "claude", state: "ok" },
      { group: "backends", name: "cursor", state },
    ]);
    expect(settingsMark("providers", snapshot)).toEqual({ kind: "alert" });
  });

  it("raises no alert for a provider that is only switched off, nor for another group", () => {
    const snapshot = snapshotOf([
      { group: "backends", name: "gemini", state: "off" },
      { group: "gateways", name: "discord", state: "down" },
    ]);
    expect(settingsMark("providers", snapshot)).toBeNull();
  });

  it("marks nothing before the daemon answers, nor any other entry", () => {
    expect(settingsMark("providers", null)).toBeNull();
    expect(
      settingsMark("bots", snapshotOf([{ group: "gateways", name: "discord", state: "ok" }])),
    ).toBeNull();
  });
});
