import { describe, expect, it } from "vitest";
import type { SessionSignals } from "./groups";
import { parseSessionListing } from "./sessions";
import {
  canBeStopped,
  hasThread,
  isLive,
  lastSpokeSince,
  launchPoints,
  leadState,
  listedState,
  type ThreadRow,
  threadRows,
  threadState,
} from "./threads";
import type { Block, ToolEntry } from "./transcript";

const silent: SessionSignals = { overview: "idle", awaiting: false };

function threadOf(
  status: string,
  usage: { messages?: number; turns?: number; lastReplyAt?: string },
) {
  const listing = parseSessionListing(
    JSON.stringify([
      {
        id: "s",
        incarnation: "i",
        name: "schema",
        agent: "claude",
        host: "",
        branch: "",
        account: "",
        project: "",
        repo: "",
        status,
        worktree: "",
        gateways: [],
        resumable: true,
        usage: {
          tool_calls: 0,
          messages: usage.messages ?? 0,
          last_turn_ms: 0,
          last_reply: "",
          started_at: "2026-12-16T14:03:00Z",
          turns: usage.turns ?? 0,
          ...(usage.lastReplyAt === undefined ? {} : { last_reply_at: usage.lastReplyAt }),
        },
      },
    ]),
  );
  const session = listing?.sessions[0];
  if (session === undefined) {
    throw new Error("the listing must hold one session");
  }
  return session;
}

describe("listedState", () => {
  it("shows a finished task as done unless its agent works again", () => {
    const session = { ...threadOf("running", {}), taskDone: true };
    expect(listedState({ session, state: "ready" })).toBe("done");
    expect(listedState({ session, state: "working" })).toBe("working");
    expect(listedState({ session: threadOf("running", {}), state: "ready" })).toBe("ready");
  });
});

describe("threadState", () => {
  it("is ready until the agent has received or finished something", () => {
    expect(threadState(threadOf("running", {}), silent)).toBe("ready");
    expect(threadState(threadOf("running", { messages: 1 }), silent)).toBe("done");
    expect(threadState(threadOf("running", { turns: 1 }), silent)).toBe("done");
  });

  it("puts a pending approval before the running turn", () => {
    const thread = threadOf("running", { turns: 1 });
    expect(threadState(thread, { overview: "working", awaiting: true })).toBe("awaiting");
    expect(threadState(thread, { overview: "working", awaiting: false })).toBe("working");
  });

  it("counts only the threads that work or wait as live", () => {
    expect(isLive("working")).toBe(true);
    expect(isLive("awaiting")).toBe(true);
    expect(isLive("ready")).toBe(false);
    expect(isLive("done")).toBe(false);
    expect(isLive("paused")).toBe(false);
  });
});

describe("canBeStopped", () => {
  const stoppable: Record<ThreadRow["state"], boolean> = {
    working: true,
    awaiting: true,
    ready: false,
    done: false,
    paused: false,
    archived: false,
    unknown: false,
  };

  it.each(Object.entries(stoppable))("a sub-agent %s: %s", (state, expected) => {
    expect(canBeStopped(state as ThreadRow["state"])).toBe(expected);
  });
});

describe("leadState", () => {
  const threadsIn = (overview: "working" | "idle") =>
    threadRows(
      [
        { ...threadOf("running", {}), name: "protocole" },
        { ...threadOf("running", {}), name: "schema", parent: "protocole" },
      ],
      "protocole",
      () => ({ overview, awaiting: false }),
    );

  it("keeps a lead between two turns at work while a sub-agent is live", () => {
    expect(leadState("done", threadsIn("working"))).toBe("working");
    expect(leadState("done", threadsIn("idle"))).toBe("done");
  });

  it("never hides an approval, a pause or an unread state of the lead itself", () => {
    for (const own of ["awaiting", "paused", "archived", "unknown"] as const) {
      expect(leadState(own, threadsIn("working"))).toBe(own);
    }
  });
});

describe("threadRows", () => {
  it("closes the branch on the last shown thread once the quiet ones are left out", () => {
    const sessions = [
      { ...threadOf("running", {}), name: "protocole" },
      { ...threadOf("running", {}), name: "inventaire", parent: "protocole" },
      { ...threadOf("running", {}), name: "schema", parent: "protocole" },
    ];
    const signalsOf = (name: string): SessionSignals => ({
      overview: name === "inventaire" ? "working" : "idle",
      awaiting: false,
    });
    const flags = (rows: ReturnType<typeof threadRows>) =>
      rows.map((row) => [row.session.name, row.last]);
    expect(flags(threadRows(sessions, "protocole", signalsOf))).toEqual([
      ["inventaire", false],
      ["schema", true],
    ]);
    expect(flags(threadRows(sessions, "protocole", signalsOf, isLive))).toEqual([
      ["inventaire", true],
    ]);
  });
});

describe("hasThread", () => {
  const rowOf = (usage: { messages?: number }, state: ThreadRow["state"]): ThreadRow => ({
    session: threadOf("running", usage),
    depth: 1,
    last: true,
    state,
    paint: null,
  });

  it("holds once the agent works or has said something", () => {
    expect(hasThread(rowOf({}, "ready"))).toBe(false);
    expect(hasThread(rowOf({}, "working"))).toBe(true);
    expect(hasThread(rowOf({ messages: 2 }, "done"))).toBe(true);
  });
});

describe("lastSpokeSince", () => {
  const spoke = (lastReplyAt?: string) =>
    threadOf("running", lastReplyAt === undefined ? {} : { lastReplyAt });
  const now = Date.parse("2026-12-16T14:08:40Z");

  it("counts from the agent's last message", () => {
    expect(lastSpokeSince(spoke("2026-12-16T14:08:28Z"), now)).toEqual({
      unit: "seconds",
      count: 12,
    });
    expect(lastSpokeSince(spoke("2026-12-16T14:06:40Z"), now)).toEqual({
      unit: "minutes",
      count: 2,
    });
  });

  it("says nothing without that date, or before the daemon's clock is known", () => {
    expect(lastSpokeSince(spoke(), now)).toBeNull();
    expect(lastSpokeSince(spoke("bientôt"), now)).toBeNull();
    expect(lastSpokeSince(spoke("2026-12-16T14:08:28Z"), null)).toBeNull();
  });
});

describe("launchPoints", () => {
  const minute = (value: number) => Date.UTC(2026, 11, 16, 14, value);
  const step = (key: string, since: number | null): ToolEntry => ({
    kind: "tool",
    key,
    id: key,
    tool: "Agent",
    detail: "",
    label: "",
    state: "succeeded",
    error: "",
    since,
    endedAt: null,
  });
  const turn = (key: string, since: number | null): Block => ({
    kind: "agent",
    key,
    items: [
      {
        kind: "steps",
        key: `${key}-steps`,
        entries: [step(`${key}-1`, null), step(`${key}-2`, since)],
      },
    ],
  });
  const child = (name: string, launchedAt: number | null, depth = 1): ThreadRow => {
    const session = threadOf("running", {});
    return {
      session: {
        ...session,
        name,
        usage: session.usage === null ? null : { ...session.usage, startedAt: launchedAt },
      },
      depth,
      last: false,
      state: "working",
      paint: null,
    };
  };
  const placed = (blocks: Block[], rows: ThreadRow[]) => {
    const points = launchPoints(blocks, rows);
    return {
      after: [...points.afterSteps].map(([key, found]) => [
        key,
        found.map((row) => row.session.name),
      ]),
      unplaced: points.unplaced.map((row) => row.session.name),
    };
  };

  it("puts each thread under the last steps begun before its launch", () => {
    expect(
      placed(
        [turn("a", minute(2)), turn("b", minute(10))],
        [child("first", minute(3)), child("second", minute(4)), child("third", minute(10))],
      ),
    ).toEqual({
      after: [
        ["a-steps", ["first", "second"]],
        ["b-steps", ["third"]],
      ],
      unplaced: [],
    });
  });

  it("keeps a nested thread with the one that launched it", () => {
    expect(
      placed(
        [turn("a", minute(2)), turn("b", minute(5))],
        [child("first", minute(3)), child("nested", minute(6), 2)],
      ),
    ).toEqual({ after: [["a-steps", ["first", "nested"]]], unplaced: [] });
  });

  it("leaves aside a thread older than the steps, undated, or facing undated steps", () => {
    const rows = [child("old", minute(1)), child("undated", null)];
    expect(placed([turn("a", minute(2))], rows)).toEqual({
      after: [],
      unplaced: ["old", "undated"],
    });
    expect(placed([turn("a", null)], [child("first", minute(3))]).unplaced).toEqual(["first"]);
  });
});
