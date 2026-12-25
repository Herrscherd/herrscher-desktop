import { describe, expect, it } from "vitest";
import { filterSessions } from "./search";
import type { Session } from "./sessions";

function session(overrides: Partial<Session>): Session {
  return {
    name: "feat/protocol-schema",
    agent: "claude",
    project: "herrscher",
    status: "running",
    worktree: "feat/protocol-schema",
    gateways: [],
    host: "",
    branch: "",
    account: "",
    task: "Inventaire du protocole client",
    title: "",
    brief: "",
    parent: "",
    previousAgents: [],
    toolAccess: null,
    pullRequest: null,
    issue: null,
    usage: null,
    ...overrides,
  };
}

const sessions = [
  session({}),
  session({
    name: "feat/studio-sync",
    project: "neublox",
    task: "Synchro du studio",
    worktree: "feat/studio-sync",
  }),
  session({
    name: "fix/clippy",
    project: "vogt",
    task: "Clippy sur vogt-interface",
    agent: "codex",
    worktree: "",
  }),
];

describe("filterSessions", () => {
  it("returns every session for an empty query", () => {
    expect(filterSessions(sessions, "   ")).toEqual(sessions);
  });

  it("matches the project, the task, the worktree and the agent", () => {
    expect(filterSessions(sessions, "neublox").map((item) => item.name)).toEqual([
      "feat/studio-sync",
    ]);
    expect(filterSessions(sessions, "protocole").map((item) => item.name)).toEqual([
      "feat/protocol-schema",
    ]);
    expect(filterSessions(sessions, "studio-sync").map((item) => item.name)).toEqual([
      "feat/studio-sync",
    ]);
    expect(filterSessions(sessions, "codex").map((item) => item.name)).toEqual(["fix/clippy"]);
  });

  it("matches the title the daemon gives a session", () => {
    const titled = [session({ name: "feat/menu", task: "", title: "Refonte du menu" })];
    expect(filterSessions(titled, "refonte").map((item) => item.name)).toEqual(["feat/menu"]);
  });

  it("ignores case and requires every word to match", () => {
    expect(filterSessions(sessions, "HERRSCHER protocole").map((item) => item.name)).toEqual([
      "feat/protocol-schema",
    ]);
    expect(filterSessions(sessions, "herrscher neublox")).toEqual([]);
  });

  it("returns nothing when no field contains the query", () => {
    expect(filterSessions(sessions, "introuvable")).toEqual([]);
  });
});
