import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import type { HealthCheck, HealthSnapshot } from "./health";
import type { Reading } from "./listing";
import { injectedMemoryText, memoryBackends, staleMemoryKey } from "./memory";

function check(group: HealthCheck["group"], name: string): HealthCheck {
  return {
    group,
    name,
    displayName: "",
    account: "",
    isDefault: false,
    state: "ok",
    detail: null,
    remedy: null,
  };
}

function snapshot(checks: HealthCheck[]): HealthSnapshot {
  return {
    daemon: { pid: 1128, version: "v0.130.1", socket: "/run/x.sock" },
    checks,
    selfTools: null,
  };
}

const readSnapshot: Reading<HealthSnapshot> = {
  ok: true,
  value: snapshot([]),
};

const failedRead: Reading<HealthSnapshot> = {
  ok: false,
  failure: { code: "daemon_unreachable", detail: "" },
};

describe("memoryBackends", () => {
  it("keeps only the checks of the memory group, in the order the daemon sends them", () => {
    const backends = memoryBackends(
      snapshot([
        check("core", "daemon"),
        check("memory", "obsidian"),
        check("backends", "github"),
        check("memory", "sqlite"),
      ]),
    );
    expect(backends.map((backend) => backend.name)).toEqual(["obsidian", "sqlite"]);
  });

  it("is empty when the daemon reports no memory backend", () => {
    expect(memoryBackends(snapshot([check("core", "daemon")]))).toEqual([]);
  });
});

describe("staleMemoryKey", () => {
  it("flags the last successful reading while the daemon is offline", () => {
    expect(staleMemoryKey(false, readSnapshot)).toBe("memory.stale");
  });

  it("says nothing while the daemon is online", () => {
    expect(staleMemoryKey(true, readSnapshot)).toBeNull();
  });

  it("says nothing before any reading succeeded", () => {
    expect(staleMemoryKey(false, null)).toBeNull();
  });

  it("says nothing when the last reading failed", () => {
    expect(staleMemoryKey(false, failedRead)).toBeNull();
  });
});

describe("injectedMemoryText", () => {
  it("says nothing when the daemon sent no count", () => {
    expect(injectedMemoryText(null, "fr", translator("fr"))).toBeNull();
  });

  it("names the three states in French", () => {
    const t = translator("fr");
    expect(injectedMemoryText(0, "fr", t)).toBe("Aucun rappel injecté");
    expect(injectedMemoryText(1, "fr", t)).toBe("1 rappel injecté");
    expect(injectedMemoryText(12, "fr", t)).toBe("12 rappels injectés");
  });

  it("names the three states in English", () => {
    const t = translator("en");
    expect(injectedMemoryText(0, "en", t)).toBe("No memory injected");
    expect(injectedMemoryText(1, "en", t)).toBe("1 memory injected");
    expect(injectedMemoryText(12, "en", t)).toBe("12 memories injected");
  });
});
