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
    toolCalls: 0,
    messages: 0,
    lastTurnMs: 0,
    lastReply: "",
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
    host: "",
    branch: "",
    account: "",
    task: "",
    title: "",
    brief: "",
    parent: "",
    previousAgents: [],
    toolAccess: null,
    pullRequest: null,
    issue: null,
    usage: usage(),
    ...overrides,
  };
}

describe("groupSessions", () => {
  it("lists the pinned sessions first and the others as recent, most recent first", () => {
    const groups = groupSessions(
      [
        session("old-run", { usage: usage({ startedAt: yesterday }) }),
        session("new-run"),
        session("held", { status: "paused" }),
        session("closed", { status: "archived" }),
      ],
      new Set(["old-run"]),
    );
    expect(groups.pinned.map((item) => item.name)).toEqual(["old-run"]);
    expect(groups.recent.map((item) => item.name)).toEqual(["new-run", "held"]);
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
    const groups = groupSessions(sessions, new Set(["b", "c", "e"]));
    const placed = [...groups.pinned, ...groups.recent, ...groups.archived].map(
      (item) => item.name,
    );
    expect([...placed].sort()).toEqual(sessions.map((item) => item.name).sort());
    expect(new Set(placed).size).toBe(sessions.length);
    expect(groups.pinned.every((item) => item.status !== "archived")).toBe(true);
    expect(groups.archived.every((item) => item.status === "archived")).toBe(true);
  });

  it("never lists an archived session as pinned, even when it was pinned", () => {
    const groups = groupSessions([session("closed", { status: "archived" })], new Set(["closed"]));
    expect(groups.pinned).toEqual([]);
    expect(groups.archived.map((item) => item.name)).toEqual(["closed"]);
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

  it("shows a running session whose reading is incomplete as unknown", () => {
    expect(sessionBadge(session("a"), { overview: "unknown", awaiting: false }).kind).toBe(
      "unknown",
    );
  });

  it("keeps an approval wait ahead of an incomplete reading", () => {
    expect(sessionBadge(session("a"), { overview: "unknown", awaiting: true }).kind).toBe(
      "awaiting",
    );
  });

  it("shows a running session with no overview as idle", () => {
    expect(sessionBadge(session("a"), { overview: null, awaiting: false }).kind).toBe("idle");
  });
});

describe("activityInstant", () => {
  it("prefers the last daemon activity over the start time", () => {
    expect(activityInstant(session("a"), { lastTs: yesterday, incomplete: false })).toBe(yesterday);
  });

  it("falls back to the start time when the daemon gave no activity", () => {
    expect(activityInstant(session("a"), { lastTs: null, incomplete: false })).toBe(noon);
    expect(activityInstant(session("a"), null)).toBe(noon);
  });

  it("gives no activity for an incomplete reading, not even the start time", () => {
    expect(activityInstant(session("a"), { lastTs: null, incomplete: true })).toBeNull();
    expect(activityInstant(session("a"), { lastTs: yesterday, incomplete: true })).toBeNull();
  });
});
