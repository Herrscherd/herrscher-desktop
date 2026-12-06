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
let outcomes: Record<string, CommandOutcome> = {};
let onCommand: (argv: string[]) => void = () => {};
let listed: object[] = [row];
let follows: FakeFollow[] = [];
let workspace: Workspace;

const pausedOnCost = {
  ...row,
  status: "paused",
  usage: { ...row.usage, cost: 5, cost_cap: 5, paused_reason: "cost" },
};

const raisedAndRunning = {
  ...row,
  status: "running",
  usage: { ...row.usage, cost: 5, cost_cap: 10, paused_reason: "" },
};

const archivedRow = { ...pausedOnCost, status: "archived" };

function listCalls(): number {
  return daemon.runCommand.mock.calls.filter(
    ([argv]) => argv[0] === "session" && argv[1] === "list",
  ).length;
}

function commandCalls(verb: string): unknown[][] {
  return daemon.runCommand.mock.calls.filter(([argv]) => argv[1] === verb);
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
  outcomes = {};
  onCommand = () => {};
  listed = [row];
  follows = [];
  daemon.runCommand.mockReset().mockImplementation(async (argv: string[]) => {
    if (!up) {
      return unreachable;
    }
    const verb = argv[1] ?? "";
    if (verb === "list") {
      return {
        ok: true,
        reply: { kind: "done", text: JSON.stringify(listed), notice: null, output: null },
      };
    }
    onCommand(argv);
    const fallback = ["set-budget", "archive"].includes(verb) ? accepted : sendOutcome;
    return outcomes[verb] ?? fallback;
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
    expect(workspace.sendNoticeFor(sessionName)).toEqual({
      session: sessionName,
      kind: "refused",
      reason: "turn running",
    });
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

  async function openCappedSession(extra: object[] = []) {
    listed = [pausedOnCost, ...extra];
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
    expect(workspace.sendNoticeFor(sessionName)).toEqual({
      session: sessionName,
      kind: "refused",
      reason: "queue full",
    });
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

  it("reports a turn as running only while its events say so, whatever the daemon status", async () => {
    await openRunningTurn();
    expect(workspace.turnRunning).toBe(true);
    follows[0]?.emit({ t: "reply", done: true, seq: 2 });
    expect(workspace.turnRunning).toBe(false);
    expect(workspace.selected).toMatchObject({ status: "running" });
  });

  it("asks the daemon to interrupt the selected session", async () => {
    await openRunningTurn();
    await workspace.interrupt();
    expect(daemon.runCommand).toHaveBeenLastCalledWith(
      ["session", "interrupt", `--name=${sessionName}`],
      "fr",
    );
    expect(workspace.sendNoticeFor(sessionName)).toBeNull();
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

  it("refuses to raise a cap that is not set, so the daemon never receives a zero cap", async () => {
    listed = [{ ...pausedOnCost, usage: { ...pausedOnCost.usage, cost_cap: 0 } }];
    await workspace.refresh();
    workspace.select(sessionName);
    await workspace.raiseCostCap();
    expect(commandCalls("set-budget")).toEqual([]);
  });

  it("sends one raise when the raise is activated twice", async () => {
    await openCappedSession();
    const first = workspace.raiseCostCap();
    const second = workspace.raiseCostCap();
    await Promise.all([first, second]);
    expect(commandCalls("set-budget")).toHaveLength(1);
  });

  it("sends the draft after the refresh that clears the pause, and reads the session as no longer paused", async () => {
    onCommand = (argv) => {
      if (argv[1] === "set-budget") {
        listed = [raisedAndRunning];
      }
    };
    await openCappedSession();
    workspace.draft = "Continue avec le test";
    daemon.runCommand.mockClear();
    await workspace.raiseCostCap();
    expect(daemon.runCommand.mock.calls.map(([argv]) => argv[1])).toEqual([
      "set-budget",
      "list",
      "overview",
      "list",
      "info",
      "send",
    ]);
    expect(sentTexts()).toEqual(["--text=Continue avec le test"]);
    expect(workspace.draft).toBe("");
    expect(workspace.selected).toMatchObject({
      status: "running",
      usage: { costCap: 10, pausedReason: "" },
    });
  });

  it("keeps the session unpaused and the draft when the resend is refused after a raise", async () => {
    onCommand = (argv) => {
      if (argv[1] === "set-budget") {
        listed = [raisedAndRunning];
      }
    };
    sendOutcome = { ok: true, reply: { kind: "refused", reason: "turn busy", notice: null } };
    await openCappedSession();
    workspace.draft = "Continue";
    await workspace.raiseCostCap();
    expect(workspace.selected).toMatchObject({
      status: "running",
      usage: { costCap: 10, pausedReason: "" },
    });
    expect(workspace.draft).toBe("Continue");
    expect(workspace.sendNoticeFor(sessionName)).toEqual({
      session: sessionName,
      kind: "refused",
      reason: "turn busy",
    });
  });

  it("sends the draft to the session it was written in, when another is opened during the raise", async () => {
    await openCappedSession([{ ...row, id: "other", name: "other", task: "" }]);
    workspace.draft = "Continue";
    onCommand = (argv) => {
      if (argv[1] === "set-budget") {
        workspace.select("other");
      }
    };
    await workspace.raiseCostCap();
    expect(daemon.runCommand).toHaveBeenCalledWith(
      ["session", "send", `--name=${sessionName}`, "--text=Continue"],
      "fr",
    );
    expect(workspace.selectedName).toBe("other");
    expect(workspace.draft).toBe("");
  });

  it("keeps the draft and shows the notice when the daemon refuses the new cap", async () => {
    await openCappedSession();
    workspace.draft = "Continue";
    outcomes["set-budget"] = {
      ok: true,
      reply: { kind: "refused", reason: "budget", notice: null },
    };
    await workspace.raiseCostCap();
    expect(workspace.sendNoticeFor(sessionName)).toEqual({
      session: sessionName,
      kind: "refused",
      reason: "budget",
    });
    expect(sentTexts()).toEqual([]);
    expect(workspace.draft).toBe("Continue");
  });

  it("archives the selected session by name and reads it as archived, with no notice", async () => {
    onCommand = (argv) => {
      if (argv[1] === "archive") {
        listed = [archivedRow];
      }
    };
    await openCappedSession();
    await workspace.stopHere();
    expect(daemon.runCommand).toHaveBeenCalledWith(
      ["session", "archive", `--name=${sessionName}`],
      "fr",
    );
    expect(workspace.selectedName).toBe(sessionName);
    expect(workspace.selected).toMatchObject({ status: "archived" });
    expect(workspace.sendNoticeFor(sessionName)).toBeNull();
  });

  it("keeps the session paused and shows the refusal when the daemon refuses the stop", async () => {
    outcomes.archive = { ok: true, reply: { kind: "refused", reason: "turn busy", notice: null } };
    await openCappedSession();
    await workspace.stopHere();
    expect(workspace.sendNoticeFor(sessionName)).toEqual({
      session: sessionName,
      kind: "refused",
      reason: "turn busy",
    });
    expect(workspace.selected).toMatchObject({ status: "paused" });
  });

  it("shows a stop the daemon cannot take", async () => {
    outcomes.archive = unreachable;
    await openCappedSession();
    await workspace.stopHere();
    expect(workspace.sendNoticeFor(sessionName)).toEqual({
      session: sessionName,
      kind: "failed",
      failure: unreachable.failure,
    });
  });

  it("sends one stop when the stop is activated twice", async () => {
    await openCappedSession();
    const first = workspace.stopHere();
    const second = workspace.stopHere();
    await Promise.all([first, second]);
    expect(commandCalls("archive")).toHaveLength(1);
  });

  it("shows an interrupt the daemon refuses", async () => {
    await openRunningTurn();
    sendOutcome = { ok: true, reply: { kind: "refused", reason: "no turn", notice: null } };
    await workspace.interrupt();
    expect(workspace.sendNoticeFor(sessionName)).toEqual({
      session: sessionName,
      kind: "refused",
      reason: "no turn",
    });
  });

  it("keeps a send failure on the session it was sent to", async () => {
    const other = {
      ...row,
      id: "other-run",
      incarnation: "i2",
      name: "other-run",
      worktree: "/w/other-run",
    };
    listed = [row, other];
    await workspace.refresh();
    workspace.select(sessionName);
    let answer: (outcome: CommandOutcome) => void = () => {};
    daemon.runCommand.mockImplementationOnce(
      () =>
        new Promise<CommandOutcome>((resolve) => {
          answer = resolve;
        }),
    );
    const sending = workspace.send("first message");
    workspace.select("other-run");
    answer(unreachable);
    await sending;
    expect(workspace.sendNoticeFor(sessionName)).toEqual({
      session: sessionName,
      kind: "failed",
      failure: unreachable.failure,
    });
    expect(workspace.visibleSendNotice).toBeNull();
    workspace.select(sessionName);
    expect(workspace.visibleSendNotice).toEqual({
      session: sessionName,
      kind: "failed",
      failure: unreachable.failure,
    });
  });

  it("keeps each session's send failure through sends to other sessions", async () => {
    const other = {
      ...row,
      id: "other-run",
      incarnation: "i2",
      name: "other-run",
      worktree: "/w/other-run",
    };
    listed = [row, other];
    await workspace.refresh();
    workspace.select(sessionName);
    sendOutcome = unreachable;
    await workspace.send("first message");
    workspace.select("other-run");
    sendOutcome = accepted;
    await workspace.send("second message");
    sendOutcome = { ok: true, reply: { kind: "refused", reason: "turn busy", notice: null } };
    await workspace.send("third message");
    expect(workspace.visibleSendNotice).toEqual({
      session: "other-run",
      kind: "refused",
      reason: "turn busy",
    });
    workspace.select(sessionName);
    expect(workspace.visibleSendNotice).toEqual({
      session: sessionName,
      kind: "failed",
      failure: unreachable.failure,
    });
  });

  it("shows a send failure on the session it concerns", async () => {
    await workspace.refresh();
    workspace.select(sessionName);
    sendOutcome = { ok: true, reply: { kind: "refused", reason: "turn busy", notice: null } };
    await workspace.send("hello");
    expect(workspace.visibleSendNotice).toEqual({
      session: sessionName,
      kind: "refused",
      reason: "turn busy",
    });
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

describe("Workspace session creation", () => {
  const draft = {
    prompt: "  fix login  ",
    project: "",
    base: "",
    agent: "",
    model: null,
    approvals: "ask" as const,
    costCap: "",
  };

  it("creates the session under a slug of the prompt, selects it and sends the prompt", async () => {
    await workspace.refresh();
    const outcome = await workspace.createSession(draft);
    expect(outcome).toEqual({ kind: "created", name: "fix-login" });
    expect(commandCalls("create")[0]?.[0]).toEqual([
      "session",
      "create",
      "--name=fix-login",
      "--approvals=ask",
    ]);
    expect(workspace.selectedName).toBe("fix-login");
    expect(sentTexts()).toEqual(["--text=fix login"]);
  });

  it("does not reuse the name of an existing session", async () => {
    await workspace.refresh();
    const outcome = await workspace.createSession({ ...draft, prompt: sessionName });
    expect(outcome).toEqual({ kind: "created", name: "fix-auth-2" });
  });

  it("reports a refusal and creates nothing to select", async () => {
    await workspace.refresh();
    outcomes = {
      create: { ok: true, reply: { kind: "refused", reason: "no budget", notice: null } },
    };
    const outcome = await workspace.createSession(draft);
    expect(outcome).toEqual({ kind: "refused", reason: "no budget" });
    expect(workspace.selectedName).toBeNull();
    expect(sentTexts()).toEqual([]);
  });

  it("reports a transport failure without selecting anything", async () => {
    await workspace.refresh();
    outcomes = { create: unreachable };
    const outcome = await workspace.createSession(draft);
    expect(outcome).toEqual({
      kind: "failed",
      failure: { code: "daemon_unreachable", detail: "" },
    });
    expect(workspace.selectedName).toBeNull();
  });

  it("keeps the prompt as a draft when the first message cannot be delivered", async () => {
    await workspace.refresh();
    outcomes = { send: unreachable };
    await workspace.createSession(draft);
    expect(workspace.selectedName).toBe("fix-login");
    expect(workspace.draft).toBe("fix login");
  });
});
