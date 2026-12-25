import { describe, expect, it } from "vitest";
import type { SessionSignals } from "./groups";
import { parseSessionListing } from "./sessions";
import { isLive, leadState, listedState, threadRows, threadState } from "./threads";

const silent: SessionSignals = { overview: "idle", awaiting: false };

function threadOf(status: string, usage: { messages?: number; turns?: number }) {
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
