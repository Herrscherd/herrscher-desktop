import { describe, expect, it } from "vitest";
import {
  initials,
  isOpen,
  parseSessionList,
  type Session,
  type SessionUsage,
  sortRecent,
  statusTone,
  titleOf,
  tokenBudgetRatio,
} from "./sessions";

const row = {
  id: "fix-auth",
  incarnation: "i1",
  name: "fix-auth",
  agent: "claude",
  project: "herrscher",
  status: "running",
  worktree: "/w/fix-auth",
  gateways: ["discord"],
  resumable: true,
  usage: {
    cost: 0.42,
    tokens_in: 1200,
    tokens_out: 300,
    turns: 3,
    cost_cap: 2,
    token_cap: 200000,
    started_at: "2026-12-06T09:00:00Z",
  },
};

function sessionNamed(name: string, usage: Record<string, unknown>, parent = ""): Session {
  const [session] =
    parseSessionList(JSON.stringify([{ ...row, name, parent, usage: { cost: 0, ...usage } }])) ??
    [];
  if (session === undefined) {
    throw new Error(`fixture ${name} did not parse`);
  }
  return session;
}

describe("parseSessionList", () => {
  it("reads every field the list prints", () => {
    expect(parseSessionList(JSON.stringify([row]))).toEqual([
      {
        name: "fix-auth",
        agent: "claude",
        project: "herrscher",
        status: "running",
        worktree: "/w/fix-auth",
        gateways: ["discord"],
        task: "",
        parent: "",
        usage: {
          cost: 0.42,
          tokensIn: 1200,
          tokensOut: 300,
          turns: 3,
          costCap: 2,
          tokenCap: 200000,
          startedAt: Date.parse("2026-12-06T09:00:00Z"),
          pausedReason: "",
        },
      },
    ]);
  });

  it("keeps a session without agent or usage", () => {
    const bare = {
      name: "notes",
      agent: "",
      project: "",
      status: "paused",
      worktree: "",
      gateways: [],
    };
    const [session] = parseSessionList(JSON.stringify([bare])) ?? [];
    expect(session?.agent).toBe("");
    expect(session?.usage).toBeNull();
  });

  it("refuses a reply that is not a list of sessions", () => {
    expect(parseSessionList("2 sessions")).toBeNull();
    expect(parseSessionList("{}")).toBeNull();
    expect(parseSessionList(JSON.stringify([{ ...row, status: "lost" }]))).toBeNull();
    expect(parseSessionList(JSON.stringify([{ ...row, name: "" }]))).toBeNull();
  });
});

describe("isOpen", () => {
  it("hides archived sessions only", () => {
    const [running] = parseSessionList(JSON.stringify([row])) ?? [];
    const [archived] = parseSessionList(JSON.stringify([{ ...row, status: "archived" }])) ?? [];
    expect(running && isOpen(running)).toBe(true);
    expect(archived && isOpen(archived)).toBe(false);
  });
});

describe("sortRecent", () => {
  it("lists the most recently started session first and unstarted ones last", () => {
    const sessions = [
      sessionNamed("older", { started_at: "2026-12-05T10:00:00Z" }),
      sessionNamed("unknown", {}),
      sessionNamed("newest", { started_at: "2026-12-06T08:00:00Z" }),
    ];
    expect(sortRecent(sessions).map((session) => session.name)).toEqual([
      "newest",
      "older",
      "unknown",
    ]);
  });

  it("does not reorder the list it was given", () => {
    const sessions = [
      sessionNamed("a", { started_at: "2026-12-05T10:00:00Z" }),
      sessionNamed("b", { started_at: "2026-12-06T08:00:00Z" }),
    ];
    sortRecent(sessions);
    expect(sessions.map((session) => session.name)).toEqual(["a", "b"]);
  });
});

describe("statusTone", () => {
  it("shows a running session in blue, a paused one in yellow and an archived one in grey", () => {
    expect(statusTone("running")).toBe("info");
    expect(statusTone("paused")).toBe("warn");
    expect(statusTone("archived")).toBe("di");
  });
});

describe("titleOf", () => {
  it("prefers the task, and falls back to the session name", () => {
    expect(titleOf(sessionNamed("revue", {}))).toBe("revue");
    expect(titleOf({ ...sessionNamed("revue", {}), task: "Relire le schéma" })).toBe(
      "Relire le schéma",
    );
  });
});

describe("tokenBudgetRatio", () => {
  const budget = (usage: Partial<SessionUsage>): SessionUsage => ({
    cost: 0,
    tokensIn: 0,
    tokensOut: 0,
    turns: 0,
    costCap: 0,
    tokenCap: 0,
    startedAt: null,
    pausedReason: "",
    ...usage,
  });

  it("sums the tokens read and written over the token cap", () => {
    const split = budget({ tokensIn: 40000, tokensOut: 60000, tokenCap: 200000 });
    expect(tokenBudgetRatio(split)).toBe(0.5);
    expect(tokenBudgetRatio(budget({ tokensIn: 82000, tokenCap: 200000 }))).toBeCloseTo(0.41, 6);
  });

  it("has no ratio without a token cap", () => {
    expect(tokenBudgetRatio(budget({ tokensIn: 82000, tokenCap: 0 }))).toBeNull();
  });
});

describe("initials", () => {
  it("takes the first letters of the first two words", () => {
    expect(initials("vsk studio")).toBe("VS");
    expect(initials("herrscher-desktop")).toBe("HD");
    expect(initials("vogt")).toBe("VO");
    expect(initials("")).toBe("");
  });
});
