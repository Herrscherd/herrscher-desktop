import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import {
  continuesOnEnter,
  daemonCheck,
  type FirstRunStep,
  firstRunSteps,
  forgeChecks,
  hasSeenFirstRun,
  interfaceChecks,
  markFirstRunSeen,
  neighbourStep,
  shouldOpenFirstRun,
  stepHint,
  stepState,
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
  it("moves to a neighbour step and stops at both ends", () => {
    expect(neighbourStep("daemon", -1)).toBe("daemon");
    expect(neighbourStep("daemon", 1)).toBe("providers");
    expect(neighbourStep("providers", 1)).toBe("gateways");
    expect(neighbourStep("project", 1)).toBe("project");
    expect(neighbourStep("project", -1)).toBe("forge");
  });

  function statesOn(current: FirstRunStep, read: HealthSnapshot | null, projectCount = 0) {
    return firstRunSteps.map((step) => stepState(step, current, read, projectCount));
  }

  const connected: HealthSnapshot = {
    ...snapshot,
    checks: [
      check({ name: "claude" }),
      check({ group: "gateways", name: "discord" }),
      check({ group: "forge", name: "github" }),
    ],
  };

  it("checks a step once its connection works, wherever the reader stands", () => {
    expect(statesOn("daemon", connected, 1)).toEqual(["current", "done", "done", "done", "done"]);
    expect(statesOn("project", connected, 1)).toEqual(["done", "done", "done", "done", "current"]);
  });

  it("leaves a skipped step without a check", () => {
    const signedOut: HealthSnapshot = {
      ...snapshot,
      checks: connected.checks.map((known) => ({ ...known, state: "off" as const })),
    };
    expect(statesOn("project", signedOut)).toEqual(["done", "todo", "todo", "todo", "current"]);
  });

  it("checks nothing while the daemon has not answered", () => {
    expect(statesOn("providers", null)).toEqual(["todo", "current", "todo", "todo", "todo"]);
  });

  it("names the running daemon and its version, and no version it does not know", () => {
    const t = translator("fr");
    const unversioned = { ...snapshot, daemon: { ...snapshot.daemon, version: "" } };
    expect(stepHint("daemon", snapshot, t)).toBe("herrscherd v1 en route, local");
    expect(stepHint("daemon", unversioned, t)).toBe("Le processus local et son socket");
    expect(stepHint("daemon", null, t)).toBe("Le processus local et son socket");
  });

  it("keeps the forge checks for the forge step", () => {
    expect(forgeChecks(connected).map((known) => known.name)).toEqual(["github"]);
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
