import { describe, expect, it } from "vitest";
import {
  checksForStep,
  continuesOnEnter,
  daemonCheck,
  firstRunSteps,
  hasSeenFirstRun,
  interfaceChecks,
  markFirstRunSeen,
  neighbourStep,
  shouldOpenFirstRun,
  stateCounts,
} from "./firstRun";
import type { FlagStorage } from "./focus";
import type { HealthCheck, HealthSnapshot } from "./health";

function memoryStorage(): FlagStorage & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

const throwingStorage: FlagStorage = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};

function check(overrides: Partial<HealthCheck>): HealthCheck {
  return {
    group: "backends",
    name: "claude",
    displayName: "",
    account: "",
    isDefault: false,
    state: "ok",
    detail: null,
    remedy: null,
    ...overrides,
  };
}

const snapshot: HealthSnapshot = {
  daemon: { pid: 1, version: "v1", socket: "/s" },
  selfTools: null,
  checks: [
    check({ group: "core", name: "daemon" }),
    check({ name: "claude", account: "work", state: "degraded" }),
    check({ name: "codex", state: "off" }),
    check({ name: "grok" }),
    check({ name: "gemini", state: "down" }),
  ],
};

describe("first-run flag", () => {
  it("reads unseen when nothing is stored", () => {
    expect(hasSeenFirstRun(memoryStorage())).toBe(false);
  });

  it("reads seen once it is marked", () => {
    const storage = memoryStorage();
    markFirstRunSeen(storage);
    expect(hasSeenFirstRun(storage)).toBe(true);
  });

  it("reads unseen and does not throw when storage is blocked", () => {
    expect(hasSeenFirstRun(throwingStorage)).toBe(false);
  });

  it("does not throw when storage is blocked on write", () => {
    expect(() => markFirstRunSeen(throwingStorage)).not.toThrow();
  });

  it("reads unseen when there is no storage at all", () => {
    expect(hasSeenFirstRun(null)).toBe(false);
  });

  it("opens only when the daemon answers and the flag is unset", () => {
    expect(shouldOpenFirstRun(true, false)).toBe(true);
    expect(shouldOpenFirstRun(false, false)).toBe(false);
    expect(shouldOpenFirstRun(true, true)).toBe(false);
  });
});

describe("steps", () => {
  it("lists the three steps in order", () => {
    expect(firstRunSteps).toEqual(["daemon", "providers", "project"]);
  });

  it("moves to a neighbour step and stops at both ends", () => {
    expect(neighbourStep("daemon", -1)).toBe("daemon");
    expect(neighbourStep("daemon", 1)).toBe("providers");
    expect(neighbourStep("project", 1)).toBe("project");
    expect(neighbourStep("project", -1)).toBe("providers");
  });

  it("shows only backends on the providers step", () => {
    expect(checksForStep(snapshot, "providers").map((item) => item.name)).toEqual([
      "claude",
      "codex",
      "grok",
      "gemini",
    ]);
  });

  it("keeps the plugin checks off the providers step", () => {
    const withPlugin: HealthSnapshot = {
      ...snapshot,
      checks: [...snapshot.checks, check({ group: "plugins", name: "discord" })],
    };
    expect(checksForStep(withPlugin, "providers").map((item) => item.name)).toEqual([
      "claude",
      "codex",
      "grok",
      "gemini",
    ]);
  });

  it("shows no check on the project step", () => {
    expect(checksForStep(snapshot, "project")).toEqual([]);
  });

  it("finds the daemon check of the core group", () => {
    expect(daemonCheck(snapshot)?.name).toBe("daemon");
    expect(daemonCheck({ daemon: snapshot.daemon, checks: [], selfTools: null })).toBeNull();
  });

  it("lists the plugin interfaces the host left out, and only those", () => {
    const left: HealthCheck = {
      group: "interfaces",
      name: "album",
      displayName: "",
      account: "",
      isDefault: false,
      state: "degraded",
      detail: { code: 110, args: [] },
      remedy: null,
    };
    expect(
      interfaceChecks({
        daemon: snapshot.daemon,
        checks: [...snapshot.checks, left],
        selfTools: null,
      }),
    ).toEqual([left]);
    expect(interfaceChecks(snapshot)).toEqual([]);
  });
});

describe("counts", () => {
  it("counts the rows by the state they show", () => {
    expect(stateCounts(snapshot.checks)).toEqual({ detected: 2, pending: 2, off: 1 });
  });
});

describe("enter key", () => {
  function focus(tagName: string, role: string | null = null, editable = false) {
    return {
      tagName,
      isContentEditable: editable,
      closest: (selector: string) => (role !== null && selector.includes(`"${role}"`) ? {} : null),
    };
  }

  it("continues when nothing is focused", () => {
    expect(continuesOnEnter(null)).toBe(true);
  });

  it("continues from a plain element", () => {
    expect(continuesOnEnter(focus("DIV"))).toBe(true);
  });

  it("leaves Enter to a field, a button or a link", () => {
    expect(continuesOnEnter(focus("INPUT"))).toBe(false);
    expect(continuesOnEnter(focus("BUTTON"))).toBe(false);
    expect(continuesOnEnter(focus("A"))).toBe(false);
  });

  it("leaves Enter to an open dialog, menu or switch", () => {
    expect(continuesOnEnter(focus("DIV", "dialog"))).toBe(false);
    expect(continuesOnEnter(focus("DIV", "menu"))).toBe(false);
    expect(continuesOnEnter(focus("SPAN", "switch"))).toBe(false);
  });

  it("leaves Enter to an editable area", () => {
    expect(continuesOnEnter(focus("DIV", null, true))).toBe(false);
  });
});
