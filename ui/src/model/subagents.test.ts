import { describe, expect, it } from "vitest";
import type { Session } from "./sessions";
import { subagentThread } from "./subagents";

const now = Date.parse("2026-12-07T14:10:00Z");

function session(name: string, parent: string, overrides: Partial<Session> = {}): Session {
  return {
    name,
    agent: "claude",
    project: "herrscher",
    status: "running",
    worktree: `/w/${name}`,
    gateways: [],
    task: `tâche ${name}`,
    parent,
    usage: {
      cost: 0.31,
      tokensIn: 1200,
      tokensOut: 300,
      turns: 3,
      costCap: 0,
      tokenCap: 0,
      startedAt: Date.parse("2026-12-07T14:03:00Z"),
      pausedReason: "",
    },
    ...overrides,
  };
}

function startedAt(instant: string): Session["usage"] {
  return {
    cost: 0,
    tokensIn: 0,
    tokensOut: 0,
    turns: 0,
    costCap: 0,
    tokenCap: 0,
    startedAt: Date.parse(instant),
    pausedReason: "",
  };
}

describe("subagentThread", () => {
  it("lists the children, then their own children right after each one", () => {
    const sessions = [
      session("lead", ""),
      session("inventaire-tui", "lead"),
      session("sous-sous", "inventaire-tui"),
      session("schema-draft", "lead"),
    ];
    const names = subagentThread(sessions, "lead", now).map((entry) => [entry.name, entry.depth]);
    expect(names).toEqual([
      ["inventaire-tui", 1],
      ["sous-sous", 2],
      ["schema-draft", 1],
    ]);
  });

  it("orders siblings by launch time, oldest first, then by name", () => {
    const sessions = [
      session("lead", ""),
      session("tard", "lead", { usage: startedAt("2026-12-07T14:08:00Z") }),
      session("beta", "lead", { usage: startedAt("2026-12-07T14:03:00Z") }),
      session("alpha", "lead", { usage: startedAt("2026-12-07T14:03:00Z") }),
    ];
    expect(subagentThread(sessions, "lead", now).map((entry) => entry.name)).toEqual([
      "alpha",
      "beta",
      "tard",
    ]);
  });

  it("leaves out the sessions that belong to another lead", () => {
    const sessions = [
      session("lead", ""),
      session("autre", ""),
      session("enfant", "autre"),
      session("mien", "lead"),
    ];
    expect(subagentThread(sessions, "lead", now).map((entry) => entry.name)).toEqual(["mien"]);
  });

  it("gives the elapsed time only to a running sub-agent that has a start", () => {
    const sessions = [
      session("lead", ""),
      session("en-cours", "lead"),
      session("en-pause", "lead", { status: "paused" }),
      session("sans-debut", "lead", { usage: null }),
    ];
    const entries = Object.fromEntries(
      subagentThread(sessions, "lead", now).map((entry) => [entry.name, entry]),
    );
    expect(entries["en-cours"]?.elapsedMilliseconds).toBe(7 * 60_000);
    expect(entries["en-pause"]?.elapsedMilliseconds).toBeNull();
    expect(entries["sans-debut"]?.elapsedMilliseconds).toBeNull();
  });

  it("never reports a negative elapsed time", () => {
    const sessions = [
      session("lead", ""),
      session("futur", "lead", { usage: startedAt("2026-12-07T14:30:00Z") }),
    ];
    expect(subagentThread(sessions, "lead", now)[0]?.elapsedMilliseconds).toBe(0);
  });

  it("carries the cost, the turns, the task and the agent of each sub-agent", () => {
    const sessions = [session("lead", ""), session("revue", "lead")];
    expect(subagentThread(sessions, "lead", now)).toEqual([
      {
        name: "revue",
        depth: 1,
        status: "running",
        task: "tâche revue",
        agent: "claude",
        cost: 0.31,
        turns: 3,
        elapsedMilliseconds: 7 * 60_000,
      },
    ]);
  });

  it("reports zero cost and zero turns when the daemon sent no usage", () => {
    const sessions = [session("lead", ""), session("neuf", "lead", { usage: null })];
    expect(subagentThread(sessions, "lead", now)[0]).toMatchObject({ cost: 0, turns: 0 });
  });

  it("stops on a parent cycle instead of looping", () => {
    const sessions = [session("lead", ""), session("a", "b"), session("b", "a")];
    expect(subagentThread(sessions, "a", now).map((entry) => entry.name)).toEqual(["b"]);
    expect(subagentThread(sessions, "lead", now)).toEqual([]);
  });
});
