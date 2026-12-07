import { describe, expect, it } from "vitest";
import {
  checksForStep,
  daemonCheck,
  firstRunSteps,
  forgeFacts,
  hasSeenFirstRun,
  markFirstRunSeen,
  neighbourStep,
  readyCount,
  searchChecks,
  shouldOpenFirstRun,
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
    account: "",
    isDefault: false,
    state: "ok",
    latencyNs: 0,
    detail: null,
    remedy: null,
    forge: null,
    ...overrides,
  };
}

const snapshot: HealthSnapshot = {
  daemon: { pid: 1, started: "", version: "v1", socket: "/s" },
  probedAt: "",
  checks: [
    check({ group: "core", name: "daemon" }),
    check({ group: "gateways", name: "discord" }),
    check({ name: "claude", account: "work", state: "degraded" }),
    check({ name: "codex", state: "off" }),
    check({
      group: "forge",
      name: "github",
      forge: {
        login: "octocat",
        repo: "example/sample",
        quota: { remaining: 4778, reset: "2026-12-06T20:19:19+01:00" },
      },
    }),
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
  it("lists the five steps in order", () => {
    expect(firstRunSteps).toEqual(["daemon", "providers", "gateways", "forge", "project"]);
  });

  it("moves to a neighbour step and stops at both ends", () => {
    expect(neighbourStep("daemon", -1)).toBe("daemon");
    expect(neighbourStep("daemon", 1)).toBe("providers");
    expect(neighbourStep("project", 1)).toBe("project");
    expect(neighbourStep("gateways", -1)).toBe("providers");
  });

  it("shows only backends on the providers step", () => {
    expect(checksForStep(snapshot, "providers").map((item) => item.name)).toEqual([
      "claude",
      "codex",
    ]);
  });

  it("shows only gateways on the gateways step", () => {
    expect(checksForStep(snapshot, "gateways").map((item) => item.name)).toEqual(["discord"]);
  });

  it("shows the forge checks on the forge step and none on the project step", () => {
    expect(checksForStep(snapshot, "forge").map((item) => item.name)).toEqual(["github"]);
    expect(checksForStep(snapshot, "project")).toEqual([]);
  });

  it("finds the daemon check of the core group", () => {
    expect(daemonCheck(snapshot)?.name).toBe("daemon");
    expect(daemonCheck({ daemon: snapshot.daemon, probedAt: "", checks: [] })).toBeNull();
  });
});

describe("search and counts", () => {
  it("matches a name or an account, without case or accent", () => {
    expect(searchChecks(snapshot.checks, "WORK").map((item) => item.name)).toEqual(["claude"]);
    expect(searchChecks(snapshot.checks, "  codex ").map((item) => item.name)).toEqual(["codex"]);
  });

  it("keeps every row for an empty query", () => {
    expect(searchChecks(snapshot.checks, "   ")).toHaveLength(snapshot.checks.length);
  });

  it("counts only the rows in the ok state as ready", () => {
    expect(readyCount(snapshot.checks)).toBe(3);
  });
});

describe("forgeFacts", () => {
  it("lists the account, repository, quota and reset of a forge check", () => {
    const facts = forgeFacts(snapshot.checks[4] as HealthCheck);
    expect(facts).toEqual([
      { label: "firstRun.forge.login", value: "octocat", isDate: false },
      { label: "firstRun.forge.repo", value: "example/sample", isDate: false },
      { label: "firstRun.forge.quota", value: "4778", isDate: false },
      { label: "firstRun.forge.reset", value: "2026-12-06T20:19:19+01:00", isDate: true },
    ]);
  });

  it("lists only the facts the daemon sends", () => {
    const facts = forgeFacts(
      check({ group: "forge", name: "github", forge: { login: "octocat", repo: "", quota: null } }),
    );
    expect(facts).toEqual([{ label: "firstRun.forge.login", value: "octocat", isDate: false }]);
  });

  it("lists no reset when the quota has none", () => {
    const facts = forgeFacts(
      check({
        group: "forge",
        name: "github",
        forge: { login: "", repo: "", quota: { remaining: 0, reset: "" } },
      }),
    );
    expect(facts).toEqual([{ label: "firstRun.forge.quota", value: "0", isDate: false }]);
  });

  it("lists nothing for a check without forge state", () => {
    expect(forgeFacts(check({ name: "claude" }))).toEqual([]);
  });
});
