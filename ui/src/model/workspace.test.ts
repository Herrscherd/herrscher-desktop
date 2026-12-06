import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome, EventCursor, FollowEnd, StartOutcome } from "../daemon";
import { turnElapsed } from "./events";
import { Workspace } from "./workspace.svelte";

const daemon = vi.hoisted(() => ({
  runCommand: vi.fn(),
  startDaemon: vi.fn(),
  followEvents: vi.fn(),
}));

vi.mock("../daemon", () => daemon);

interface FakeFollow {
  cursor: EventCursor;
  emit: (event: object) => void;
  end: (end: FollowEnd) => void;
}

const sessionName = "fix-auth";

const row = {
  id: sessionName,
  incarnation: "i1",
  name: sessionName,
  agent: "claude",
  project: "herrscher",
  status: "running",
  worktree: "/w/fix-auth",
  gateways: [],
  resumable: true,
  usage: { cost: 0, tokens_in: 0, tokens_out: 0, turns: 0, cost_cap: 0 },
};

const unreachable: CommandOutcome = {
  ok: false,
  failure: { code: "daemon_unreachable", detail: "" },
};

const accepted: CommandOutcome = {
  ok: true,
  reply: { kind: "done", text: "", notice: null, output: null },
};

let up = true;
let sendOutcome: CommandOutcome = accepted;
let listed: object[] = [row];
let follows: FakeFollow[] = [];
let workspace: Workspace;

function listCalls(): number {
  return daemon.runCommand.mock.calls.filter(([argv]) => argv[1] === "list").length;
}

function sentTexts(): string[] {
  return daemon.runCommand.mock.calls
    .filter(([argv]) => argv[1] === "send")
    .map(([argv]) => String(argv[3]));
}

async function advanceTo(milliseconds: number) {
  await vi.advanceTimersByTimeAsync(milliseconds - Date.now());
}

async function openSessionThenLoseDaemon() {
  await workspace.refresh();
  workspace.select(sessionName);
  up = false;
  await workspace.refresh();
}

beforeEach(() => {
  vi.useFakeTimers({ now: 0 });
  up = true;
  sendOutcome = accepted;
  listed = [row];
  follows = [];
  daemon.runCommand.mockReset().mockImplementation(async (argv: string[]) => {
    if (!up) {
      return unreachable;
    }
    if (argv[1] === "list") {
      return {
        ok: true,
        reply: { kind: "done", text: JSON.stringify(listed), notice: null, output: null },
      };
    }
    return sendOutcome;
  });
  daemon.startDaemon.mockReset().mockResolvedValue({ ok: true } satisfies StartOutcome);
  daemon.followEvents
    .mockReset()
    .mockImplementation((cursor: EventCursor, onEvent: (line: string) => void) => {
      let end: (end: FollowEnd) => void = () => {};
      const ended = new Promise<FollowEnd>((resolve) => {
        end = resolve;
      });
      follows.push({ cursor, emit: (event) => onEvent(JSON.stringify(event)), end: (e) => end(e) });
      return {
        ended,
        stop: async () => {
          end({ kind: "stopped" });
          return true;
        },
      };
    });
  workspace = new Workspace("fr");
});

afterEach(() => {
  workspace.dispose();
  vi.useRealTimers();
});

describe("Workspace while the daemon is away", () => {
  it("never starts the daemon on its own", async () => {
    up = false;
    await workspace.refresh();
    await advanceTo(300_000);
    expect(daemon.startDaemon).not.toHaveBeenCalled();
    expect(workspace.connection.state).toBe("offline");
  });

  it("retries after 2, 4, 8 and 16 s, then every 30 s", async () => {
    up = false;
    await workspace.refresh();
    const schedule: [number, number][] = [
      [1999, 1],
      [2000, 2],
      [5999, 2],
      [6000, 3],
      [13_999, 3],
      [14_000, 4],
      [29_999, 4],
      [30_000, 5],
      [59_999, 5],
      [60_000, 6],
      [90_000, 7],
    ];
    for (const [time, calls] of schedule) {
      await advanceTo(time);
      expect(listCalls(), `at ${time} ms`).toBe(calls);
    }
  });

  it("keeps the time of the first loss and the retry pace through a failed start", async () => {
    up = false;
    await workspace.refresh();
    await advanceTo(3000);
    daemon.startDaemon.mockResolvedValue({
      ok: false,
      failure: { code: "service_refused", detail: "unit not found" },
    } satisfies StartOutcome);
    await workspace.start();
    const connection = workspace.connection;
    expect(connection.state).toBe("offline");
    if (connection.state === "offline") {
      expect(connection.since).toBe(0);
      expect(connection.retryAt).toBe(3000 + 8000);
    }
  });

  it("polls ten times, one second apart, after a start", async () => {
    up = false;
    await workspace.refresh();
    const before = listCalls();
    const started = workspace.start();
    await advanceTo(8999);
    expect(listCalls() - before).toBe(9);
    await advanceTo(9000);
    await started;
    expect(listCalls() - before).toBe(10);
    expect(workspace.connection.state).toBe("offline");
  });

  it("comes online at the first poll that answers", async () => {
    up = false;
    await workspace.refresh();
    const started = workspace.start();
    await advanceTo(2500);
    up = true;
    await advanceTo(3000);
    await started;
    expect(workspace.connection.state).toBe("online");
  });

  it("resumes the followed session after the last event and replays nothing", async () => {
    await workspace.refresh();
    workspace.select(sessionName);
    follows[0]?.emit({ t: "human", who: "shan", text: "one", seq: 1 });
    up = false;
    follows[0]?.end({ kind: "failed", code: "stream_ended", detail: "" });
    await vi.advanceTimersByTimeAsync(0);
    expect(workspace.connection.state).toBe("offline");
    up = true;
    await advanceTo(2000);
    expect(workspace.connection.state).toBe("online");
    expect(follows[1]?.cursor).toEqual({ session: sessionName, since: 1 });
    follows[1]?.emit({ t: "human", who: "shan", text: "one", seq: 1 });
    follows[1]?.emit({ t: "human", who: "shan", text: "two", seq: 2 });
    expect(workspace.transcript.entries).toHaveLength(2);
  });

  it("sends a message written while offline once the daemon is back", async () => {
    await openSessionThenLoseDaemon();
    await workspace.send("hello");
    expect(workspace.queued).toEqual({ session: sessionName, text: "hello" });
    expect(sentTexts()).toEqual([]);
    up = true;
    await advanceTo(2000);
    expect(sentTexts()).toEqual(["--text=hello"]);
    expect(workspace.queued).toBeNull();
    expect(workspace.draft).toBe("");
  });

  it("puts a queued message the daemon refuses back in the draft", async () => {
    await openSessionThenLoseDaemon();
    await workspace.send("hello");
    sendOutcome = { ok: true, reply: { kind: "refused", reason: "turn running", notice: null } };
    up = true;
    await advanceTo(2000);
    expect(workspace.queued).toBeNull();
    expect(workspace.draft).toBe("hello");
    expect(workspace.sendNotice).toEqual({ kind: "refused", reason: "turn running" });
  });

  it("keeps what was typed since when a queued message comes back", async () => {
    await openSessionThenLoseDaemon();
    await workspace.send("hello");
    workspace.draft = "more";
    sendOutcome = { ok: true, reply: { kind: "refused", reason: "turn running", notice: null } };
    up = true;
    await advanceTo(2000);
    expect(workspace.draft).toBe("hello\nmore");
  });

  it("runs one retry at a time", async () => {
    up = false;
    await workspace.refresh();
    const before = listCalls();
    const first = workspace.reconnect();
    await workspace.reconnect();
    await first;
    expect(listCalls() - before).toBe(1);
    const connection = workspace.connection;
    expect(connection.state === "offline" && connection.attempt).toBe(1);
  });

  it("ignores a manual retry while a start is under way", async () => {
    up = false;
    await workspace.refresh();
    const before = listCalls();
    const started = workspace.start();
    await workspace.reconnect();
    expect(workspace.connection.state).toBe("starting");
    await advanceTo(10_000);
    await started;
    expect(listCalls() - before).toBe(10);
  });
});

describe("Workspace during a running turn", () => {
  async function openRunningTurn() {
    await workspace.refresh();
    workspace.select(sessionName);
    follows[0]?.emit({ t: "human", who: "shan", text: "go", seq: 1 });
  }

  async function openCappedSession() {
    listed = [
      {
        ...row,
        status: "paused",
        usage: { ...row.usage, cost: 5, cost_cap: 5, paused_reason: "cost" },
      },
    ];
    await workspace.refresh();
    workspace.select(sessionName);
  }

  it("lists a message sent behind the running turn until the turn takes it", async () => {
    await openRunningTurn();
    await workspace.send("next");
    expect(sentTexts()).toEqual(["--text=next"]);
    expect(workspace.pending).toEqual([{ session: sessionName, text: "next" }]);
    follows[0]?.emit({ t: "human", who: "shan", text: "next", seq: 2 });
    expect(workspace.pending).toEqual([]);
  });

  it("drops a waiting message the daemon refuses", async () => {
    await openRunningTurn();
    sendOutcome = { ok: true, reply: { kind: "refused", reason: "queue full", notice: null } };
    await workspace.send("next");
    expect(workspace.pending).toEqual([]);
    expect(workspace.sendNotice).toEqual({ kind: "refused", reason: "queue full" });
  });

  it("does not list a message sent while no turn runs", async () => {
    await workspace.refresh();
    workspace.select(sessionName);
    await workspace.send("hello");
    expect(workspace.pending).toEqual([]);
  });

  it("forgets the waiting messages when another session is opened", async () => {
    listed = [row, { ...row, id: "other", name: "other", task: "" }];
    await openRunningTurn();
    await workspace.send("next");
    workspace.select("other");
    expect(workspace.selectedName).toBe("other");
    expect(workspace.pending).toEqual([]);
  });

  it("does not settle a second waiting message on a replayed echo", async () => {
    await openRunningTurn();
    await workspace.send("next");
    await workspace.send("next");
    follows[0]?.emit({ t: "human", who: "shan", text: "next", seq: 2 });
    expect(workspace.pending).toHaveLength(1);
    follows[0]?.emit({ t: "human", who: "shan", text: "next", seq: 2 });
    expect(workspace.pending).toHaveLength(1);
  });

  it("keeps a delivered waiting message listed after the turn ends until its echo", async () => {
    await openRunningTurn();
    await workspace.send("next");
    follows[0]?.emit({ t: "reply", done: true, seq: 2 });
    expect(workspace.pending).toEqual([{ session: sessionName, text: "next" }]);
    follows[0]?.emit({ t: "human", who: "shan", text: "next", seq: 3 });
    expect(workspace.pending).toEqual([]);
  });

  it("forgets the waiting messages when the daemon pauses the session", async () => {
    await openRunningTurn();
    await workspace.send("next");
    await workspace.send("later");
    expect(workspace.pending).toHaveLength(2);
    follows[0]?.emit({ t: "paused", text: "budget", seq: 2 });
    expect(workspace.pending).toEqual([]);
  });

  it("times the second turn from its own first event", async () => {
    await openRunningTurn();
    await advanceTo(60_000);
    follows[0]?.emit({ t: "reply", done: true, seq: 2 });
    await advanceTo(100_000);
    follows[0]?.emit({ t: "human", who: "shan", text: "again", seq: 3 });
    await advanceTo(103_000);
    expect(turnElapsed(workspace.transcript, Date.now())).toBe(3000);
  });

  it("asks the daemon to interrupt the selected session", async () => {
    await openRunningTurn();
    await workspace.interrupt();
    expect(daemon.runCommand).toHaveBeenLastCalledWith(
      ["session", "interrupt", `--name=${sessionName}`],
      "fr",
    );
    expect(workspace.sendNotice).toBeNull();
  });

  it("raises the cost cap of a session stopped by it to twice the cap", async () => {
    await openCappedSession();
    await workspace.raiseCostCap();
    expect(daemon.runCommand).toHaveBeenCalledWith(
      ["session", "set-budget", `--name=${sessionName}`, "--cost_cap=10"],
      "fr",
    );
    expect(listCalls()).toBe(2);
  });

  it("sends the draft once the raised cap lets the turn resume", async () => {
    await openCappedSession();
    workspace.draft = "Continue avec le test";
    await workspace.raiseCostCap();
    expect(sentTexts()).toEqual(["--text=Continue avec le test"]);
    expect(workspace.draft).toBe("");
  });

  it("keeps the draft and shows the notice when the daemon refuses the new cap", async () => {
    await openCappedSession();
    workspace.draft = "Continue";
    sendOutcome = { ok: true, reply: { kind: "refused", reason: "budget", notice: null } };
    await workspace.raiseCostCap();
    expect(workspace.sendNotice).toEqual({ kind: "refused", reason: "budget" });
    expect(sentTexts()).toEqual([]);
    expect(workspace.draft).toBe("Continue");
  });

  it("shows an interrupt the daemon refuses", async () => {
    await openRunningTurn();
    sendOutcome = { ok: true, reply: { kind: "refused", reason: "no turn", notice: null } };
    await workspace.interrupt();
    expect(workspace.sendNotice).toEqual({ kind: "refused", reason: "no turn" });
  });

  it("runs one clock however many times the UI goes online", async () => {
    const setIntervalSpy = vi.spyOn(globalThis, "setInterval");
    try {
      await workspace.refresh();
      await workspace.refresh();
      await workspace.refresh();
      expect(setIntervalSpy).toHaveBeenCalledTimes(1);
    } finally {
      setIntervalSpy.mockRestore();
    }
  });

  it("keeps the clock moving while the daemon answers", async () => {
    await workspace.refresh();
    await advanceTo(3000);
    expect(workspace.now).toBe(3000);
  });
});
