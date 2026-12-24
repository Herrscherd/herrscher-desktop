import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import type { HealthCheck, HealthSnapshot } from "./health";
import { injectedMemoryText, memoryBackends } from "./memory";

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
