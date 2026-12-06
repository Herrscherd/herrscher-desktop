import { describe, expect, it } from "vitest";
import { activityInstant, groupSessions, sessionBadge } from "./groups";
import type { Session, SessionUsage } from "./sessions";

const noon = new Date(2026, 11, 6, 12, 0, 0).getTime();
const yesterday = new Date(2026, 11, 5, 23, 30, 0).getTime();

function usage(overrides: Partial<SessionUsage> = {}): SessionUsage {
  return {
    cost: 0,
    tokensIn: 0,
    tokensOut: 0,
    turns: 0,
    costCap: 0,
    tokenCap: 0,
    startedAt: noon,
    pausedReason: "",
    ...overrides,
  };
}

function session(name: string, overrides: Partial<Session> = {}): Session {
  return {
    name,
    agent: "claude",
    project: "herrscher",
    status: "running",
    worktree: "",
    gateways: [],
    task: "",
    parent: "",
    usage: usage(),
    ...overrides,
  };
}

describe("groupSessions", () => {
  it("puts each session in the group of its state, most recent first", () => {
    const groups = groupSessions([
      session("old-run", { usage: usage({ startedAt: yesterday }) }),
      session("new-run"),
      session("held", { status: "paused" }),
      session("closed", { status: "archived" }),
    ]);
    expect(groups.running.map((item) => item.name)).toEqual(["new-run", "old-run"]);
    expect(groups.paused.map((item) => item.name)).toEqual(["held"]);
    expect(groups.archived.map((item) => item.name)).toEqual(["closed"]);
  });

  it("keeps each session in exactly one group, with no session lost or repeated", () => {
    const sessions = [
      session("a"),
      session("b", { status: "paused" }),
      session("c", { status: "archived" }),
      session("d"),
      session("e", { status: "paused" }),
    ];
    const groups = groupSessions(sessions);
    const placed = [...groups.running, ...groups.paused, ...groups.archived].map(
      (item) => item.name,
    );
    expect([...placed].sort()).toEqual(sessions.map((item) => item.name).sort());
    expect(new Set(placed).size).toBe(sessions.length);
    expect(groups.running.every((item) => item.status === "running")).toBe(true);
    expect(groups.paused.every((item) => item.status === "paused")).toBe(true);
    expect(groups.archived.every((item) => item.status === "archived")).toBe(true);
  });
});

describe("sessionBadge", () => {
  it("shows a paused session with the reason the daemon gave", () => {
    const badge = sessionBadge(
      session("held", { status: "paused", usage: usage({ pausedReason: "cost" }) }),
      { overview: "working", awaiting: true },
    );
    expect(badge).toEqual({ kind: "paused", pausedReason: "cost" });
  });

  it("shows an archived session as archived whatever the activity says", () => {
    expect(
      sessionBadge(session("closed", { status: "archived" }), {
        overview: "working",
        awaiting: false,
      }).kind,
    ).toBe("archived");
  });

  it("shows a running session waiting for an approval as awaiting", () => {
    expect(sessionBadge(session("a"), { overview: "working", awaiting: true }).kind).toBe(
      "awaiting",
    );
  });

  it("shows a running session that is working as working", () => {
    expect(sessionBadge(session("a"), { overview: "working", awaiting: false }).kind).toBe(
      "working",
    );
  });

  it("shows a running session with no overview as idle", () => {
    expect(sessionBadge(session("a"), { overview: null, awaiting: false }).kind).toBe("idle");
  });
});

describe("activityInstant", () => {
  it("prefers the last daemon activity over the start time", () => {
    expect(activityInstant(session("a"), yesterday)).toBe(yesterday);
  });

  it("falls back to the start time when the daemon gave no activity", () => {
    expect(activityInstant(session("a"), null)).toBe(noon);
  });
});
