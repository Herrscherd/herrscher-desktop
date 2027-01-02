import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome, FollowEnd, StartOutcome } from "../daemon";
import { translator } from "../i18n";
import type { EventCursor } from "../protocol/types";
import { Workspace } from "./workspace.svelte";

const staging = vi.hoisted(() => ({ handOverFiles: vi.fn(), discardFiles: vi.fn() }));

const sound = vi.hoisted(() => ({ playNoticeSound: vi.fn() }));

vi.mock("../lib/noticeSound", () => sound);

const daemon = vi.hoisted(() => ({
  runCommand: vi.fn(),
  startDaemon: vi.fn(),
  followEvents: vi.fn(),
}));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

vi.mock("../bridge/commands", async (importOriginal) => {
  const bridge = await importOriginal<typeof import("../bridge/commands")>();
  return { ...bridge, commands: { ...bridge.commands, ...staging } };
});

interface FakeFollow {
  cursor: EventCursor | null;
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
  repo: "herrscher",
  status: "running",
  worktree: "/w/fix-auth",
  gateways: [],
  host: "",
  branch: "",
  account: "",
  resumable: true,
  usage: { cost: 0, tokens_in: 0, tokens_out: 0, turns: 0, cost_cap: 0 },
};

const journal = { name: "journal.log", path: "/staged/a/journal.log" };
const capture = { name: "capture.png", path: "/staged/b/capture.png" };

const unreachable: CommandOutcome = {
  ok: false,
  failure: { code: "daemon_unreachable", detail: "" },
};

const refused: CommandOutcome = {
  ok: false,
  failure: { code: "protocol_unsupported", detail: "" },
};

const accepted: CommandOutcome = {
  ok: true,
  reply: { kind: "done", text: "", notice: null, output: null },
};

let up = true;
let refusing = false;
let sendOutcome: CommandOutcome = accepted;
let outcomes: Record<string, CommandOutcome> = {};
let onCommand: (argv: string[]) => void = () => {};
let listed: object[] = [row];
let follows: FakeFollow[] = [];
let appFollows: FakeFollow[] = [];
let scriptedReplies: Record<string, CommandOutcome | Promise<CommandOutcome>> = {};
let workspace: Workspace;

function scriptKeys(argv: string[]): string[] {
  const key = scriptKey(argv);
  const name = argv.find((arg) => arg.startsWith("--name="))?.slice("--name=".length);
  return name === undefined ? [key] : [`${key}@${name}`, key];
}

function scriptKey(argv: string[]): string {
  if (argv[0] === "approve" && (argv[1] === "granted" || argv[1] === "quiet")) {
    return `approve ${argv[1]}`;
  }
  if (argv[0] !== "session") {
    return argv[0] ?? "";
  }
  return argv[1] === "pr" ? `pr ${argv[2]}` : (argv[1] ?? "");
}

function replyWith(text: string): CommandOutcome {
  return { ok: true, reply: { kind: "done", text, notice: null, output: null } };
}

function quietReply(active: boolean): CommandOutcome {
  return replyWith(
    JSON.stringify({
      quiet_from: "22:00",
      quiet_to: "08:00",
      quiet_active: active,
      approval_remind: "2m0s",
      approval_remind_min: "10s",
      approval_remind_max: "1h0m0s",
    }),
  );
}

function refusedWith(reason: string): CommandOutcome {
  return { ok: true, reply: { kind: "refused", reason, notice: null } };
}

function callsTo(...words: string[]): unknown[][] {
  return daemon.runCommand.mock.calls.filter(([argv]) =>
    words.every((word, index) => argv[index] === word),
  );
}

const approvalJson = JSON.stringify([
  { id: "a1", session: sessionName, tool: "Bash", subject: "rm" },
]);

const usageJson = (cost: number) =>
  JSON.stringify({
    at: "x",
    range: "24h",
    spend: { cost, sessions: 1, tokens: 1, buckets: [] },
    limits: {},
  });

const pullRequestFields = {
  recorded: true,
  number: 9,
  url: "https://github.com/o/r/pull/9",
  state: "open",
  draft: false,
  merge: "clean",
  checks: "passed",
  headSha: "abc",
  revision: "r1",
  latestReview: "none",
};

const pullRequestJson = JSON.stringify(pullRequestFields);

const pullRequestWith = (fields: Record<string, unknown>) =>
  JSON.stringify({ ...pullRequestFields, ...fields });

const pullRequestStatusJson = JSON.stringify({
  number: 9,
  title: "Titre",
  url: "https://github.com/o/r/pull/9",
  state: "open",
  draft: false,
  merge: "clean",
  head: "feat/x",
  base: "master",
  headSha: "abc",
  unrecorded: false,
});

const statusJson = (title: string, head: string, base: string) =>
  JSON.stringify({ ...JSON.parse(pullRequestStatusJson), title, head, base });

const otherRow = { ...row, id: "other", name: "other", worktree: "/w/other", project: "other" };

const checksJson = (conclusion: string) =>
  JSON.stringify([{ name: "build", status: "completed", conclusion, url: "https://ci/1" }]);

const pausedOnCost = {
  ...row,
  status: "paused",
  usage: { ...row.usage, cost: 5, cost_cap: 5, paused_reason: "cost" },
};

const raisedAndRunning = {
  ...row,
  status: "running",
  usage: { ...row.usage, cost: 5, cost_cap: 10 },
};

const archivedRow = { ...pausedOnCost, status: "archived" };

function listCalls(): number {
  return daemon.runCommand.mock.calls.filter(
    ([argv]) => argv[0] === "session" && argv[1] === "list",
  ).length;
}

function pullRequestCalls(verb: string): number {
  return daemon.runCommand.mock.calls.filter(([argv]) => argv[1] === "pr" && argv[2] === verb)
    .length;
}

function commandCalls(verb: string): unknown[][] {
  return daemon.runCommand.mock.calls.filter(([argv]) => argv[1] === verb);
}

function sentTexts(): string[] {
  return daemon.runCommand.mock.calls
    .filter(([argv]) => argv[1] === "send")
    .map(([argv]) => String(argv[3]));
}

function sentAttachments(): string[] {
  return commandCalls("send").flatMap(([argv]) =>
    (argv as string[]).filter((argument) => argument.startsWith("--attachments=")),
  );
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
  refusing = false;
  sendOutcome = accepted;
  outcomes = {};
  scriptedReplies = {};
  onCommand = () => {};
  listed = [row];
  follows = [];
  appFollows = [];
  daemon.runCommand.mockReset().mockImplementation(async (argv: string[]) => {
    if (!up) {
      return unreachable;
    }
    if (refusing) {
      return refused;
    }
    const verb = argv[1] ?? "";
    const scripted = scriptKeys(argv)
      .map((key) => scriptedReplies[key])
      .find((reply) => reply !== undefined);
    if (scripted !== undefined) {
      return scripted;
    }
    if (argv[0] === "session" && verb === "list") {
      return {
        ok: true,
        reply: { kind: "done", text: JSON.stringify(listed), notice: null, output: null },
      };
    }
    onCommand(argv);
    const fallback = ["set-budget", "archive"].includes(verb) ? accepted : sendOutcome;
    return outcomes[verb] ?? fallback;
  });
  sound.playNoticeSound.mockReset();
  staging.handOverFiles.mockReset().mockResolvedValue(null);
  staging.discardFiles.mockReset().mockResolvedValue(null);
  daemon.startDaemon.mockReset().mockResolvedValue({ ok: true } satisfies StartOutcome);
  daemon.followEvents
    .mockReset()
    .mockImplementation((cursor: EventCursor, onEvent: (line: string) => void) => {
      let end: (end: FollowEnd) => void = () => {};
      const ended = new Promise<FollowEnd>((resolve) => {
        end = resolve;
      });
      const fake: FakeFollow = {
        cursor,
        emit: (event) => onEvent(JSON.stringify(event)),
        end: (e) => end(e),
      };
      if (cursor === null) {
        appFollows.push(fake);
      } else {
        follows.push(fake);
      }
      return {
        ended,
        stop: async () => {
          end({ kind: "stopped" });
          return true;
        },
      };
    });
  workspace = new Workspace("fr", () => 0);
});

afterEach(() => {
  workspace.dispose();
  vi.useRealTimers();
});

describe("Workspace when the daemon speaks another protocol", () => {
  it("stops retrying the listing after a version refusal", async () => {
    refusing = true;
    await workspace.refresh();
    const connection = workspace.connection;
    expect(connection.state === "offline" && connection.failure.code).toBe("protocol_unsupported");
    const calls = listCalls();
    await advanceTo(300_000);
    expect(listCalls()).toBe(calls);
  });

  it("relaunches the listing once when the user retries", async () => {
    refusing = true;
    await workspace.refresh();
    const calls = listCalls();
    await advanceTo(300_000);
    refusing = false;
    await workspace.reconnect();
    expect(listCalls()).toBe(calls + 1);
    expect(workspace.connection.state).toBe("online");
  });

  it("keeps the automatic retries for any other failure", async () => {
    up = false;
    await workspace.refresh();
    await advanceTo(2000);
    expect(listCalls()).toBe(2);
    await advanceTo(6000);
    expect(listCalls()).toBe(3);
  });

  it("does not relaunch the app feed after a version refusal, but relaunches it once on retry", async () => {
    await workspace.refresh();
    expect(appFollows).toHaveLength(1);
    appFollows[0]?.end({ kind: "failed", code: "protocol_unsupported", detail: "" });
    await vi.advanceTimersByTimeAsync(0);
    await advanceTo(300_000);
    expect(appFollows).toHaveLength(1);
    expect(workspace.appFollowLost).toBe(true);
    await workspace.reconnect();
    expect(appFollows).toHaveLength(2);
  });

  it("keeps relaunching the app feed after any other failure", async () => {
    await workspace.refresh();
    appFollows[0]?.end({ kind: "failed", code: "stream_ended", detail: "" });
    await vi.advanceTimersByTimeAsync(0);
    await advanceTo(2000);
    expect(appFollows).toHaveLength(2);
  });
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
    follows[0]?.emit({ t: "human", who: "alice", text: "one", seq: 1 });
    up = false;
    follows[0]?.end({ kind: "failed", code: "stream_ended", detail: "" });
    await vi.advanceTimersByTimeAsync(0);
    expect(workspace.connection.state).toBe("offline");
    up = true;
    await advanceTo(2000);
    expect(workspace.connection.state).toBe("online");
    expect(follows[1]?.cursor).toEqual({ session: sessionName, since: 1 });
    follows[1]?.emit({ t: "human", who: "alice", text: "one", seq: 1 });
    follows[1]?.emit({ t: "human", who: "alice", text: "two", seq: 2 });
    expect(workspace.transcript.entries).toHaveLength(2);
  });

  it("sends a message written while offline once the daemon is back", async () => {
    await openSessionThenLoseDaemon();
    await workspace.send("hello");
    expect(workspace.held).toEqual([{ session: sessionName, text: "hello", attached: [] }]);
    expect(sentTexts()).toEqual([]);
    up = true;
    await advanceTo(2000);
    expect(sentTexts()).toEqual(["--text=hello"]);
    expect(workspace.held).toEqual([]);
    expect(workspace.draft).toBe("");
  });

  it("puts a queued message the daemon refuses back in the draft", async () => {
    await openSessionThenLoseDaemon();
    await workspace.send("hello");
    sendOutcome = { ok: true, reply: { kind: "refused", reason: "turn running", notice: null } };
    up = true;
    await advanceTo(2000);
    expect(workspace.held).toEqual([]);
    expect(workspace.draft).toBe("hello");
    expect(workspace.sendNoticeFor(sessionName)).toEqual({
      session: sessionName,
      kind: "refused",
      reason: "turn running",
    });
  });

  it("sends the attached files with the message written offline", async () => {
    await openSessionThenLoseDaemon();
    workspace.attachments.add([journal]);
    await workspace.send("read this");
    expect(workspace.attachments.files).toEqual([]);
    up = true;
    await advanceTo(2000);
    expect(sentAttachments()).toEqual([`--attachments=["${journal.path}"]`]);
  });

  it("puts the files back with a queued message the daemon refuses or the writer takes back", async () => {
    await openSessionThenLoseDaemon();
    workspace.attachments.add([journal]);
    await workspace.send("read this");
    for (const message of workspace.heldFor(sessionName)) {
      workspace.unhold(message);
    }
    expect(workspace.attachments.files).toEqual([journal]);
    await workspace.send("read this");
    sendOutcome = { ok: true, reply: { kind: "refused", reason: "turn running", notice: null } };
    up = true;
    await advanceTo(2000);
    expect(workspace.draft).toBe("read this");
    expect(workspace.attachments.files).toEqual([journal]);
  });

  it("keeps the files until the daemon has taken the message", async () => {
    await workspace.refresh();
    workspace.select(sessionName);
    workspace.attachments.add([journal]);
    sendOutcome = { ok: true, reply: { kind: "refused", reason: "turn running", notice: null } };
    await workspace.send("read this");
    expect(workspace.attachments.files).toEqual([journal]);
    sendOutcome = accepted;
    await workspace.send("read this");
    expect(sentAttachments()).toHaveLength(2);
    expect(workspace.attachments.files).toEqual([]);
  });

  it("keeps a draft per session, text and files, and finds it again on the way back", async () => {
    listed = [row, otherRow];
    await workspace.refresh();
    workspace.select(sessionName);
    workspace.draft = "for the first";
    workspace.attachments.add([journal]);
    workspace.select("other");
    expect(workspace.draft).toBe("");
    expect(workspace.attachments.files).toEqual([]);
    workspace.draft = "for the other";
    workspace.attachments.add([capture]);
    workspace.select(sessionName);
    expect(workspace.draft).toBe("for the first");
    expect(workspace.attachments.files).toEqual([journal]);
    workspace.select("other");
    expect(workspace.draft).toBe("for the other");
    expect(workspace.attachments.files).toEqual([capture]);
    expect(staging.discardFiles).not.toHaveBeenCalled();
  });

  it("gives a refused queued message back to its own session when another was opened meanwhile", async () => {
    listed = [row, otherRow];
    await openSessionThenLoseDaemon();
    workspace.attachments.add([journal]);
    await workspace.send("hello");
    workspace.draft = "typed since";
    let answer: (outcome: CommandOutcome) => void = () => {};
    scriptedReplies.send = new Promise((resolve) => (answer = resolve));
    up = true;
    await advanceTo(2000);
    expect(workspace.held).toEqual([]);
    workspace.select("other");
    workspace.draft = "for the other";
    answer(refusedWith("turn running"));
    await vi.advanceTimersByTimeAsync(0);
    expect(workspace.draft).toBe("for the other");
    expect(workspace.attachments.files).toEqual([]);
    workspace.select(sessionName);
    expect(workspace.draft).toBe("hello\ntyped since");
    expect(workspace.attachments.files).toEqual([journal]);
  });

  it("sends every message written offline once, in the order written", async () => {
    await openSessionThenLoseDaemon();
    await workspace.send("first");
    await workspace.send("second");
    expect(workspace.heldFor(sessionName).map((message) => message.text)).toEqual([
      "first",
      "second",
    ]);
    up = true;
    await advanceTo(2000);
    expect(sentTexts()).toEqual(["--text=first", "--text=second"]);
    up = false;
    await workspace.refresh();
    up = true;
    await advanceTo(10000);
    expect(sentTexts()).toHaveLength(2);
  });

  it("takes back only the message removed", async () => {
    await openSessionThenLoseDaemon();
    await workspace.send("first");
    await workspace.send("second");
    const [first] = workspace.heldFor(sessionName);
    if (first !== undefined) {
      workspace.unhold(first);
      workspace.unhold(first);
    }
    expect(workspace.draft).toBe("first");
    up = true;
    await advanceTo(2000);
    expect(sentTexts()).toEqual(["--text=second"]);
  });

  it("gives back a held message whose send has no answer and everything written after it, unsent", async () => {
    await openSessionThenLoseDaemon();
    await workspace.send("first");
    await workspace.send("second");
    sendOutcome = unreachable;
    up = true;
    await advanceTo(2000);
    sendOutcome = accepted;
    await advanceTo(60000);
    expect(sentTexts()).toEqual(["--text=first"]);
    expect(workspace.held).toEqual([]);
    expect(workspace.draft).toBe("first\nsecond");
  });

  it("still sends what other sessions hold when one of them refuses", async () => {
    listed = [row, otherRow];
    await openSessionThenLoseDaemon();
    await workspace.send("refused");
    workspace.held = [...workspace.held, { session: "other", text: "kept", attached: [] }];
    scriptedReplies.send = refusedWith("turn running");
    scriptedReplies["send@other"] = accepted;
    up = true;
    await advanceTo(2000);
    expect(sentTexts()).toEqual(["--text=refused", "--text=kept"]);
    expect(workspace.held).toEqual([]);
  });

  it("drops what was held for a session gone when the link comes back", async () => {
    listed = [row, otherRow];
    await openSessionThenLoseDaemon();
    await workspace.send("hello");
    listed = [otherRow];
    up = true;
    await advanceTo(2000);
    expect(sentTexts()).toEqual([]);
    expect(workspace.held).toEqual([]);
  });

  it("knows its state as of the last thing heard, not as of the cut", async () => {
    await workspace.refresh();
    expect(workspace.knownAt).toBeNull();
    const heardAt = Date.now();
    await vi.advanceTimersByTimeAsync(700);
    up = false;
    await workspace.refresh();
    expect(workspace.knownAt).toBe(heardAt);
    await workspace.reconnect();
    expect(workspace.knownAt).toBe(heardAt);
  });

  it("counts a received event as the last thing heard", async () => {
    await workspace.refresh();
    workspace.select(sessionName);
    await vi.advanceTimersByTimeAsync(500);
    const heardAt = Date.now();
    follows[0]?.emit({ t: "human", who: "alice", text: "one", seq: 1 });
    await vi.advanceTimersByTimeAsync(700);
    up = false;
    await workspace.refresh();
    expect(workspace.knownAt).toBe(heardAt);
  });

  it("keeps what is typed while a message is on its way, whether it is taken or refused", async () => {
    await workspace.refresh();
    workspace.select(sessionName);
    for (const [outcome, draft] of [
      [accepted, "typed since"],
      [unreachable, "hello\ntyped since"],
    ] as const) {
      let answer: (outcome: CommandOutcome) => void = () => {};
      scriptedReplies.send = new Promise((resolve) => (answer = resolve));
      workspace.draft = "hello";
      const sending = workspace.send("hello");
      workspace.draft = "typed since";
      answer(outcome);
      await sending;
      expect(workspace.draft).toBe(draft);
    }
  });

  it("sends one message at a time in a session, and stays busy until each has its answer", async () => {
    listed = [row, otherRow];
    await workspace.refresh();
    const answers: Record<string, (outcome: CommandOutcome) => void> = {};
    for (const name of [sessionName, "other"]) {
      scriptedReplies[`send@${name}`] = new Promise((resolve) => {
        answers[name] = resolve;
      });
    }
    workspace.select(sessionName);
    const first = workspace.send("one");
    workspace.draft = "two";
    await workspace.send("two");
    expect(sentTexts()).toEqual(["--text=one"]);
    expect(workspace.draft).toBe("two");
    workspace.select("other");
    expect(workspace.sending).toBe(false);
    const second = workspace.send("three");
    answers.other?.(accepted);
    await second;
    expect(workspace.sending).toBe(false);
    workspace.select(sessionName);
    expect(workspace.sending).toBe(true);
    answers[sessionName]?.(accepted);
    await first;
    expect(workspace.sending).toBe(false);
    expect(sentTexts()).toEqual(["--text=one", "--text=three"]);
  });

  it("drops the copies once the turn that reads them has ended", async () => {
    await workspace.refresh();
    workspace.select(sessionName);
    workspace.attachments.add([journal]);
    await workspace.send("read this");
    expect(staging.handOverFiles).toHaveBeenCalledWith([journal.path]);
    const human = { t: "human", who: "alice", text: "read this", seq: 1, session: sessionName };
    const reply = { t: "reply", text: "ok", done: true, outcome: "", cost: 0, seq: 2 };
    appFollows[0]?.emit(human);
    expect(staging.discardFiles).not.toHaveBeenCalled();
    appFollows[0]?.emit({ ...reply, session: sessionName });
    expect(staging.discardFiles).toHaveBeenCalledWith([journal.path]);
  });

  it("gives a channel message the daemon refuses back to the draft of its thread", async () => {
    await workspace.refresh();
    const thread = workspace.channelDraft(sessionName, "other");
    thread.text = "look at this";
    thread.attachments.add([journal]);
    sendOutcome = unreachable;
    const refusals = await workspace.sendToChannel(thread, "look at this", ["other"]);
    expect(refusals.map(({ message, failure }) => [message.session, failure])).toEqual([
      ["other", unreachable.failure],
    ]);
    expect(workspace.channelDraft(sessionName, "other").text).toBe("look at this");
    expect(workspace.channelDraft(sessionName, "other").attachments.files).toEqual([journal]);
    expect(workspace.channelDraft(sessionName).text).toBe("");
    sendOutcome = accepted;
    expect(await workspace.sendToChannel(thread, "look at this", ["other"])).toEqual([]);
    expect(thread.text).toBe("");
    expect(sentAttachments()).toHaveLength(2);
  });

  describe("a channel message sent to two sessions", () => {
    const text = "look at this";
    const both = [sessionName, "other"];

    async function sendWhile(refusing: readonly string[]) {
      listed = [row, otherRow];
      await workspace.refresh();
      refuse(refusing);
      const draft = workspace.channelDraft(sessionName);
      draft.text = text;
      draft.attachments.add([journal]);
      return { draft, refusals: await workspace.sendToChannel(draft, text, both) };
    }

    function refuse(names: readonly string[]) {
      for (const name of both) {
        scriptedReplies[`send@${name}`] = names.includes(name) ? unreachable : accepted;
      }
    }

    function recipientsSent(): string[] {
      return commandCalls("send").map(([argv]) => String((argv as string[])[2]));
    }

    function readsAndEnds(session: string) {
      const human = { t: "human", who: "alice", text, seq: 1, session };
      const reply = { t: "reply", text: "ok", done: true, outcome: "", cost: 0, seq: 2, session };
      appFollows[0]?.emit(human);
      appFollows[0]?.emit(reply);
    }

    const unserved = (draft: ReturnType<typeof workspace.channelDraft>) =>
      draft.undelivered.map((refusals) => refusals.map(({ message }) => message.session));

    it.each(both)("tells only %s was not served", async (refusing) => {
      const { draft, refusals } = await sendWhile([refusing]);
      expect(recipientsSent()).toEqual([`--name=${sessionName}`, "--name=other"]);
      expect(refusals).toEqual([]);
      expect(draft.text).toBe("");
      expect(draft.attachments.files).toEqual([]);
      expect(unserved(draft)).toEqual([[refusing]]);
    });

    it("comes back whole when nobody was served", async () => {
      const { draft, refusals } = await sendWhile(both);
      expect(refusals.map(({ message }) => message.session)).toEqual(both);
      expect(draft.text).toBe(text);
      expect(draft.attachments.files).toEqual([journal]);
      expect(unserved(draft)).toEqual([]);
    });

    it("is sent again to the unserved session only, with its files", async () => {
      const { draft } = await sendWhile(["other"]);
      readsAndEnds(sessionName);
      expect(staging.discardFiles).not.toHaveBeenCalled();
      refuse([]);
      daemon.runCommand.mockClear();
      const [undelivered = []] = draft.undelivered;
      const again = workspace.resend(draft, undelivered);
      await workspace.resend(draft, undelivered);
      await again;
      expect(recipientsSent()).toEqual(["--name=other"]);
      expect(sentTexts()).toEqual([`--text=${text}`]);
      expect(sentAttachments()).toEqual([`--attachments=${JSON.stringify([journal.path])}`]);
      expect(unserved(draft)).toEqual([]);
      expect(staging.discardFiles).not.toHaveBeenCalled();
      readsAndEnds("other");
      expect(staging.discardFiles.mock.calls).toEqual([[[journal.path]]]);
    });

    it("stays to be sent again while the session refuses it", async () => {
      const { draft } = await sendWhile(["other"]);
      const [undelivered = []] = draft.undelivered;
      await workspace.resend(draft, undelivered);
      expect(unserved(draft)).toEqual([["other"]]);
      readsAndEnds(sessionName);
      expect(staging.discardFiles).not.toHaveBeenCalled();
    });

    it("lets its files go when it is given up", async () => {
      const { draft } = await sendWhile(["other"]);
      readsAndEnds(sessionName);
      const [undelivered = []] = draft.undelivered;
      workspace.giveUp(draft, undelivered);
      expect(unserved(draft)).toEqual([]);
      expect(staging.discardFiles.mock.calls).toEqual([[[journal.path]]]);
    });
  });

  describe("what is written to a session", () => {
    async function writeEverywhere() {
      listed = [row, otherRow];
      await workspace.refresh();
      workspace.select("other");
      workspace.draft = "to the session";
      workspace.attachments.add([journal]);
      workspace.select(sessionName);
      const thread = workspace.channelDraft(sessionName, "other");
      thread.text = "to the thread";
      thread.attachments.add([capture]);
      workspace.draft = "to the parent";
    }

    function written(): string[] {
      const thread = workspace.channelDraft(sessionName, "other").text;
      const parent = workspace.draft;
      workspace.select("other");
      return [workspace.draft, thread, parent];
    }

    it("goes with its files when the session leaves the listing", async () => {
      await writeEverywhere();
      listed = [row];
      await workspace.refresh();
      expect(staging.discardFiles.mock.calls).toEqual([[[journal.path]], [[capture.path]]]);
      expect(written()).toEqual(["", "", "to the parent"]);
    });

    it("takes along the message a vanished session never read", async () => {
      await writeEverywhere();
      const thread = workspace.channelDraft(sessionName, "other");
      await workspace.sendToChannel(thread, "to the thread", ["other"]);
      expect(staging.discardFiles).not.toHaveBeenCalled();
      listed = [row];
      await workspace.refresh();
      expect(staging.discardFiles.mock.calls).toEqual([[[journal.path]], [[capture.path]]]);
    });

    it.each([
      {
        cause: "the daemon is lost",
        lose: () => {
          up = false;
        },
      },
      {
        cause: "a listed session cannot be read",
        lose: () => {
          listed = [row, { name: 3 }];
        },
      },
    ])("stays when $cause", async ({ lose }) => {
      await writeEverywhere();
      lose();
      await workspace.refresh();
      up = true;
      listed = [row, otherRow];
      await workspace.refresh();
      expect(staging.discardFiles).not.toHaveBeenCalled();
      expect(written()).toEqual(["to the session", "to the thread", "to the parent"]);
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
    follows[0]?.emit({ t: "human", who: "alice", text: "go", seq: 1 });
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
    follows[0]?.emit({ t: "human", who: "alice", text: "next", seq: 2 });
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

  it("has no memory count for a session selected without a completed turn", async () => {
    await workspace.refresh();
    workspace.select(sessionName);
    expect(workspace.transcript.memoryItems).toBeNull();
  });

  it("clears the memory count when another session is opened", async () => {
    listed = [row, otherRow];
    await openRunningTurn();
    follows[0]?.emit({
      t: "reply",
      done: true,
      seq: 2,
      injected: [{ part: "memory", tokens: 300, items: 12 }],
    });
    expect(workspace.transcript.memoryItems).toBe(12);
    workspace.select("other");
    expect(workspace.transcript.memoryItems).toBeNull();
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
    follows[0]?.emit({ t: "human", who: "alice", text: "next", seq: 2 });
    expect(workspace.pending).toHaveLength(1);
    follows[0]?.emit({ t: "human", who: "alice", text: "next", seq: 2 });
    expect(workspace.pending).toHaveLength(1);
  });

  it("keeps a delivered waiting message listed after the turn ends until its echo", async () => {
    await openRunningTurn();
    await workspace.send("next");
    follows[0]?.emit({ t: "reply", done: true, seq: 2 });
    expect(workspace.pending).toEqual([{ session: sessionName, text: "next" }]);
    follows[0]?.emit({ t: "human", who: "alice", text: "next", seq: 3 });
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
      ["session", "set-budget", `--name=${sessionName}`, "--cost-cap=10"],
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
    expect(
      daemon.runCommand.mock.calls
        .filter(([argv]) => argv[0] === "session")
        .map(([argv]) => argv[1]),
    ).toEqual(["set-budget", "list", "overview", "info", "send"]);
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
      about: "raiseCap",
      kind: "refused",
      reason: "budget",
    });
    expect(sentTexts()).toEqual([]);
    expect(workspace.draft).toBe("Continue");
  });

  it("asks the agent to go on after a raise when nothing is written, since the daemon restarts no turn", async () => {
    onCommand = (argv) => {
      if (argv[1] === "set-budget") {
        listed = [raisedAndRunning];
      }
    };
    await openCappedSession();
    await workspace.raiseCostCap();
    expect(sentTexts()).toEqual(["--text=Reprends le tour là où il s’est arrêté."]);
  });

  it("adds no message after a raise that leaves the session stopped", async () => {
    await openCappedSession();
    await workspace.raiseCostCap();
    expect(commandCalls("set-budget")).toHaveLength(1);
    expect(sentTexts()).toEqual([]);
  });

  it("adds no message after a raise when the daemon replays the ones it kept", async () => {
    onCommand = (argv) => {
      if (argv[1] === "set-budget") {
        listed = [raisedAndRunning];
      }
    };
    await openCappedSession();
    workspace.waiting.messages = [
      { id: "m1", text: "Et le test", preview: "Et le test", attachments: 0 },
    ];
    await workspace.raiseCostCap();
    expect(commandCalls("set-budget")).toHaveLength(1);
    expect(sentTexts()).toEqual([]);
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
      about: "stopHere",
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
      about: "stopHere",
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
      about: "interrupt",
      kind: "refused",
      reason: "no turn",
    });
  });

  it("interrupts a session once however fast it is asked, and again once answered", async () => {
    await openRunningTurn();
    let answer: (outcome: CommandOutcome) => void = () => {};
    scriptedReplies.interrupt = new Promise((resolve) => (answer = resolve));
    const first = workspace.interrupt();
    await workspace.interrupt();
    expect(workspace.isInterrupting(sessionName)).toBe(true);
    expect(workspace.isInterrupting("other")).toBe(false);
    answer(refusedWith("no turn"));
    await first;
    expect(commandCalls("interrupt")).toHaveLength(1);
    expect(workspace.isInterrupting(sessionName)).toBe(false);
    scriptedReplies = {};
    await workspace.interrupt();
    expect(commandCalls("interrupt")).toHaveLength(2);
    expect(workspace.sendNoticeFor(sessionName)).toBeNull();
  });

  it("can interrupt a session again after the call threw", async () => {
    await openRunningTurn();
    daemon.runCommand.mockRejectedValueOnce(new Error("bridge gone"));
    await expect(workspace.interrupt()).rejects.toThrow("bridge gone");
    expect(workspace.isInterrupting(sessionName)).toBe(false);
    await workspace.interrupt();
    expect(commandCalls("interrupt")).toHaveLength(2);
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
      const clockCalls = setIntervalSpy.mock.calls.filter(([, delay]) => delay === 1000);
      expect(clockCalls).toHaveLength(1);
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
    project: "herrscher",
    base: "",
    branch: null,
    acceptsBranchName: null,
    agent: "",
    model: null,
    account: "",
    approvals: "ask" as const,
    costCap: "",
    shared: false,
    host: "",
    worktree: "",
    gateways: [],
  };

  it("creates the session under a slug of the prompt, selects it and sends the prompt", async () => {
    await workspace.refresh();
    const outcome = await workspace.createSession(draft);
    expect(outcome).toEqual({ kind: "created", name: "fix-login" });
    expect(commandCalls("create")[0]?.[0]).toEqual([
      "session",
      "create",
      "--name=fix-login",
      "--project=herrscher",
      "--approvals=ask",
    ]);
    expect(workspace.selectedName).toBe("fix-login");
    expect(sentTexts()).toEqual(["--text=fix login"]);
  });

  it("refuses a draft without a project, names the project as the cause, and sends nothing", async () => {
    await workspace.refresh();
    const outcome = await workspace.createSession({ ...draft, project: "" });
    expect(outcome).toEqual({
      kind: "refused",
      reason: translator("fr")("newSession.projectRequired"),
    });
    expect(commandCalls("create")).toEqual([]);
    expect(sentTexts()).toEqual([]);
  });

  it("refuses a project made only of spaces the same way", async () => {
    await workspace.refresh();
    const outcome = await workspace.createSession({ ...draft, project: "   " });
    expect(outcome).toEqual({
      kind: "refused",
      reason: translator("fr")("newSession.projectRequired"),
    });
    expect(commandCalls("create")).toEqual([]);
  });

  it("refuses an empty prompt, names the prompt as the cause, and sends nothing", async () => {
    await workspace.refresh();
    const outcome = await workspace.createSession({ ...draft, prompt: "" });
    expect(outcome).toEqual({
      kind: "refused",
      reason: translator("fr")("newSession.promptRequired"),
    });
    expect(commandCalls("create")).toEqual([]);
    expect(sentTexts()).toEqual([]);
  });

  it("refuses a prompt made only of spaces the same way", async () => {
    await workspace.refresh();
    const outcome = await workspace.createSession({ ...draft, prompt: "   " });
    expect(outcome).toEqual({
      kind: "refused",
      reason: translator("fr")("newSession.promptRequired"),
    });
    expect(commandCalls("create")).toEqual([]);
    expect(sentTexts()).toEqual([]);
  });

  it("refuses a named branch the daemon does not announce, says so, and sends nothing", async () => {
    await workspace.refresh();
    const outcome = await workspace.createSession({
      ...draft,
      branch: { name: "fix/st", origin: "typed" },
      acceptsBranchName: false,
    });
    expect(outcome).toEqual({
      kind: "refused",
      reason: translator("fr")("newSession.branchNotAnnounced"),
    });
    expect(commandCalls("create")).toEqual([]);
    expect(sentTexts()).toEqual([]);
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

  it("keeps the prompt and its files as a draft when the first message cannot be delivered", async () => {
    await workspace.refresh();
    outcomes = { send: unreachable };
    await workspace.createSession(draft, [capture]);
    expect(workspace.selectedName).toBe("fix-login");
    expect(workspace.draft).toBe("fix login");
    expect(workspace.attachments.files).toEqual([capture]);
  });
});

async function settle() {
  for (let step = 0; step < 20; step += 1) {
    await Promise.resolve();
  }
}

describe("Workspace notifications", () => {
  it("does not toast the approvals already pending at startup", async () => {
    scriptedReplies.approve = replyWith(approvalJson);
    await workspace.refresh();
    expect(workspace.toast).toBeNull();
    expect(workspace.notifications.map((item) => item.key)).toEqual(["approval:a1"]);
  });

  it("toasts an approval that arrives after startup", async () => {
    scriptedReplies.approve = replyWith("[]");
    await workspace.refresh();
    scriptedReplies.approve = replyWith(approvalJson);
    await workspace.refresh();
    expect(workspace.toast?.item.key).toBe("approval:a1");
  });

  it("leaves out the approvals of the conversation on screen and its sub-agents, until it is left", async () => {
    listed = [row, { ...row, name: "lint", parent: sessionName }, { ...row, name: "other" }];
    const waiting = (id: string, session: string) => ({
      id,
      session,
      tool: "Bash",
      subject: "ls",
      age_ms: 0,
    });
    scriptedReplies.approve = replyWith(
      JSON.stringify([waiting("a1", sessionName), waiting("a2", "lint"), waiting("a3", "other")]),
    );
    await workspace.refresh();
    const keys = () => workspace.notifications.map((item) => item.key).sort();
    const leave = workspace.showConversation(sessionName);
    expect(keys()).toEqual(["approval:a3"]);
    leave();
    expect(keys()).toEqual(["approval:a1", "approval:a2", "approval:a3"]);
  });

  it("toasts an approval during quiet hours", async () => {
    scriptedReplies["approve quiet"] = quietReply(true);
    scriptedReplies.approve = replyWith("[]");
    await workspace.refresh();
    scriptedReplies.approve = replyWith(approvalJson);
    await workspace.refresh();
    expect(workspace.toast?.item.key).toBe("approval:a1");
  });

  it("toasts the end of a turn in the session on screen once, though both feeds carry it", async () => {
    await workspace.refresh();
    workspace.select(sessionName);
    follows[0]?.emit({ t: "caught_up", value: "idle", seq: 1 });
    follows[0]?.emit({ t: "human", who: "alice", text: "go", seq: 2 });
    expect(workspace.turnRunning).toBe(true);
    const reply = {
      t: "reply",
      text: "boom",
      done: true,
      outcome: "failed",
      cost: 0,
      seq: 3,
      session: sessionName,
    };
    follows[0]?.emit(reply);
    appFollows[0]?.emit(reply);
    expect(workspace.turnRunning).toBe(false);
    expect(workspace.notifications.map((item) => item.kind)).toEqual(["turnFinished"]);
    expect(workspace.toast?.item.key).toBe(`turnFinished:${sessionName}:3`);
  });

  it("lists an announcement made before connecting once, without a toast, even when it comes in live again", async () => {
    const at = "2026-12-07T14:00:00Z";
    const checks = [
      { name: "Name", kind: 1, value: sessionName },
      { name: "Number", kind: 1, value: "286" },
      { name: "Check", kind: 1, value: "lint" },
      { name: "Failed", kind: 1, value: "1" },
      { name: "Total", kind: 1, value: "412" },
    ];
    scriptedReplies.notice = replyWith(
      JSON.stringify([{ session: sessionName, at, notice: { code: 128, args: checks } }]),
    );
    await workspace.refresh();
    expect(workspace.toast).toBeNull();
    expect(workspace.notifications.map((item) => item.kind)).toEqual(["checksRed"]);
    expect(appFollows.length).toBeGreaterThan(0);
    appFollows[0]?.emit({
      t: "notice",
      session: sessionName,
      seq: 9,
      notice: { code: 128, args: checks },
      at_ms: Date.parse(at),
    });
    expect(workspace.notifications.map((item) => item.kind)).toEqual(["checksRed"]);
    expect(workspace.toast).toBeNull();
  });

  it("keeps an announcement missed during an outage unread and silent when the feed comes back", async () => {
    const checksRed = (check: string, at: string) => ({
      session: sessionName,
      at,
      notice: {
        code: 128,
        args: [
          { name: "Name", kind: 1, value: sessionName },
          { name: "Number", kind: 1, value: "286" },
          { name: "Check", kind: 1, value: check },
          { name: "Failed", kind: 1, value: "1" },
          { name: "Total", kind: 1, value: "412" },
        ],
      },
    });
    const listedBefore = checksRed("lint", "2026-12-07T14:00:00Z");
    const missed = checksRed("fmt", "2026-12-07T14:05:00Z");
    scriptedReplies.notice = replyWith(JSON.stringify([listedBefore]));
    await workspace.refresh();
    const seenBefore = workspace.notifications.map((item) => item.key);
    expect(seenBefore).toHaveLength(1);
    expect(workspace.readKeys.has(seenBefore[0] ?? "")).toBe(true);
    appFollows[0]?.end({ kind: "failed", code: "stream_ended", detail: "" });
    await vi.advanceTimersByTimeAsync(0);
    scriptedReplies.notice = replyWith(JSON.stringify([listedBefore, missed]));
    await workspace.reconnect();
    const announced = workspace.notifications.filter((item) => !seenBefore.includes(item.key));
    expect(announced.map((item) => item.kind)).toEqual(["checksRed"]);
    expect(announced.map((item) => workspace.readKeys.has(item.key))).toEqual([false]);
    expect(workspace.notifications).toHaveLength(2);
    expect(workspace.toast).toBeNull();
    expect(sound.playNoticeSound).not.toHaveBeenCalled();
  });

  describe("app-wide feed", () => {
    const prMerged = (number: string, session: string, seq: number) => ({
      t: "notice",
      notice: {
        code: 62,
        args: [
          { name: "Name", kind: 1, value: session },
          { name: "Number", kind: 1, value: number },
        ],
      },
      seq,
      session,
    });

    const turnDone = (session: string, seq: number, outcome = "") => ({
      t: "reply",
      text: "fini",
      done: true,
      outcome,
      cost: 0,
      seq,
      session,
    });

    const toastKeys = () => workspace.toasts.map((toast) => toast.item.key);

    it("toasts a merged pull request of a session that is not on screen", async () => {
      await workspace.refresh();
      workspace.select(sessionName);
      appFollows[0]?.emit(prMerged("9", "other", 1));
      expect(toastKeys()).toEqual(["pullRequestMerged:other:9"]);
    });

    it("leaves the toast to the app-wide feed, whatever the session feed replays", async () => {
      await workspace.refresh();
      workspace.select(sessionName);
      follows[0]?.emit(prMerged("9", sessionName, 1));
      follows[0]?.emit({ t: "caught_up", value: "idle", seq: 2 });
      follows[0]?.emit(prMerged("10", sessionName, 3));
      expect(workspace.toast).toBeNull();
      appFollows[0]?.emit(prMerged("10", sessionName, 3));
      expect(toastKeys()).toEqual([`pullRequestMerged:${sessionName}:10`]);
    });

    it("toasts a session-less fleet notice and keeps it in the list", async () => {
      await workspace.refresh();
      appFollows[0]?.emit({
        t: "notice",
        notice: { code: 125, args: [{ name: "Host", kind: 1, value: "mac" }] },
        seq: 4,
        session: "",
      });
      expect(workspace.notifications.map((item) => item.kind)).toEqual(["alert"]);
      expect(workspace.unreadNotifications).toBe(1);
      expect(toastKeys()).toEqual(["fleet:4:125:mac"]);
    });

    it("shows a checks-red notice sent without a session, named by its arguments and dated by its frame", async () => {
      const at = 1_800_000_000_000;
      await workspace.refresh();
      appFollows[0]?.emit({
        t: "notice",
        notice: {
          code: 128,
          args: [
            { name: "Name", kind: 1, value: sessionName },
            { name: "Number", kind: 1, value: "716" },
          ],
        },
        seq: 5,
        session: "",
        at_ms: at,
      });
      expect(workspace.notifications).toMatchObject([
        {
          kind: "checksRed",
          session: sessionName,
          at,
          number: "716",
        },
      ]);
      expect(toastKeys()).toEqual(["fleet:5:128:fix-auth|716"]);
    });

    it("dates a fleet notice from the clock when its frame carries no time", async () => {
      const received = new Date(2026, 11, 18, 9, 30).getTime();
      vi.setSystemTime(received);
      await workspace.refresh();
      appFollows[0]?.emit({
        t: "notice",
        notice: { code: 125, args: [{ name: "Host", kind: 1, value: "mac" }] },
        seq: 6,
        session: "",
      });
      expect(workspace.notifications[0]).toMatchObject({ at: received });
    });

    it("opens the session a checks-red notice names and marks the notice read", async () => {
      await workspace.refresh();
      appFollows[0]?.emit({
        t: "notice",
        notice: {
          code: 128,
          args: [
            { name: "Name", kind: 1, value: sessionName },
            { name: "Number", kind: 1, value: "716" },
          ],
        },
        seq: 7,
        session: "",
      });
      const item = workspace.notifications[0];
      if (item?.kind !== "checksRed") {
        throw new Error("no checks-red notice with a session");
      }
      workspace.openNotification({ key: item.key, session: item.session });
      expect(workspace.selectedName).toBe(sessionName);
      expect(workspace.readKeys.has(item.key)).toBe(true);
    });

    it("keeps a checks-red notice unread and opens nothing while the daemon is away", async () => {
      await workspace.refresh();
      appFollows[0]?.emit({
        t: "notice",
        notice: {
          code: 128,
          args: [
            { name: "Name", kind: 1, value: sessionName },
            { name: "Number", kind: 1, value: "716" },
          ],
        },
        seq: 8,
        session: "",
      });
      const item = workspace.notifications[0];
      if (item?.kind !== "checksRed") {
        throw new Error("no checks-red notice with a session");
      }
      up = false;
      await workspace.refresh();
      expect(workspace.online).toBe(false);
      workspace.openNotification({ key: item.key, session: item.session });
      expect(workspace.selectedName).toBeNull();
      expect(workspace.readKeys.has(item.key)).toBe(false);
      up = true;
      await workspace.refresh();
      expect(workspace.online).toBe(true);
      workspace.openNotification({ key: item.key, session: item.session });
      expect(workspace.selectedName).toBe(sessionName);
      expect(workspace.readKeys.has(item.key)).toBe(true);
    });

    it("does not toast a dismissed notice again when the app-wide feed replays it", async () => {
      await workspace.refresh();
      appFollows[0]?.emit(turnDone("other", 4));
      expect(toastKeys()).toEqual(["turnFinished:other:4"]);
      workspace.dismissToast("turnFinished:other:4");
      appFollows[0]?.emit(turnDone("other", 4));
      expect(toastKeys()).toEqual([]);
    });

    it("toasts a merged pull request of the session on screen once, though both feeds carry it", async () => {
      await workspace.refresh();
      workspace.select(sessionName);
      follows[0]?.emit({ t: "caught_up", value: "idle", seq: 1 });
      const merged = prMerged("9", sessionName, 2);
      follows[0]?.emit(merged);
      appFollows[0]?.emit(merged);
      expect(toastKeys()).toEqual([`pullRequestMerged:${sessionName}:9`]);
    });

    it("keeps a merged pull request out of the toasts when its category is muted", async () => {
      workspace.mutedNotices = ["pullRequest"];
      await workspace.refresh();
      appFollows[0]?.emit(prMerged("9", "other", 1));
      expect(workspace.toast).toBeNull();
    });

    const vendorDown = (seq: number) => ({
      t: "notice",
      notice: {
        code: 106,
        args: [
          { name: "Vendor", kind: 1, value: "claude" },
          { name: "Model", kind: 1, value: "haiku" },
        ],
      },
      seq,
      session: sessionName,
    });

    const fallbackDown = (seq: number) => ({
      t: "notice",
      notice: {
        code: 107,
        args: [
          { name: "Vendor", kind: 1, value: "claude" },
          { name: "FallbackVendor", kind: 1, value: "openai" },
        ],
      },
      seq,
      session: sessionName,
    });

    it("toasts the vendor-down and fallback-down notices of a session", async () => {
      await workspace.refresh();
      appFollows[0]?.emit(vendorDown(1));
      appFollows[0]?.emit(fallbackDown(2));
      expect(toastKeys()).toEqual([
        `sessionNotice:${sessionName}:1`,
        `sessionNotice:${sessionName}:2`,
      ]);
    });

    it("keeps a provider outage out of the toasts during quiet hours", async () => {
      scriptedReplies["approve quiet"] = quietReply(true);
      await workspace.refresh();
      appFollows[0]?.emit(vendorDown(1));
      appFollows[0]?.emit(fallbackDown(2));
      expect(toastKeys()).toEqual([]);
    });

    it("keeps a provider outage out of the toasts when its category is muted", async () => {
      workspace.mutedNotices = ["quota"];
      await workspace.refresh();
      appFollows[0]?.emit(vendorDown(1));
      appFollows[0]?.emit(fallbackDown(2));
      expect(toastKeys()).toEqual([]);
    });

    it("toasts a finished turn of a session that is not on screen", async () => {
      await workspace.refresh();
      workspace.select(sessionName);
      appFollows[0]?.emit(turnDone("other", 4));
      expect(toastKeys()).toEqual(["turnFinished:other:4"]);
    });

    it("does not toast a turn replayed before the session feed caught up", async () => {
      await workspace.refresh();
      workspace.select(sessionName);
      follows[0]?.emit(turnDone(sessionName, 1));
      expect(workspace.toast).toBeNull();
    });

    it("does not toast a turn the user interrupted", async () => {
      await workspace.refresh();
      appFollows[0]?.emit(turnDone("other", 4, "interrupted"));
      expect(workspace.toast).toBeNull();
    });

    it("keeps a finished turn out of the toasts when its category is muted", async () => {
      workspace.mutedNotices = ["turn"];
      await workspace.refresh();
      appFollows[0]?.emit(turnDone("other", 4));
      expect(workspace.toast).toBeNull();
    });

    it("keeps a finished turn out of the toasts during quiet hours", async () => {
      scriptedReplies["approve quiet"] = quietReply(true);
      await workspace.refresh();
      appFollows[0]?.emit(turnDone("other", 4));
      expect(workspace.toast).toBeNull();
    });

    it("always toasts a finished turn of a followed thread, muted category and open screen included", async () => {
      workspace.mutedNotices = ["turn"];
      workspace.toggleFollowedThread(sessionName);
      await workspace.refresh();
      workspace.select(sessionName);
      appFollows[0]?.emit(turnDone(sessionName, 4));
      expect(toastKeys()).toEqual([`turnFinished:${sessionName}:4`]);
      workspace.toggleFollowedThread(sessionName);
      appFollows[0]?.emit(turnDone(sessionName, 5));
      expect(toastKeys()).toEqual([`turnFinished:${sessionName}:4`]);
    });

    it("keeps a followed thread quiet too while the daemon says do not disturb", async () => {
      scriptedReplies["approve quiet"] = quietReply(true);
      workspace.toggleFollowedThread("other");
      await workspace.refresh();
      appFollows[0]?.emit(turnDone("other", 4));
      expect(workspace.toast).toBeNull();
      expect(workspace.notifications.map((item) => item.key)).toEqual(["turnFinished:other:4"]);
    });

    it("toasts a finished turn when the quiet window is set but not running", async () => {
      scriptedReplies["approve quiet"] = quietReply(false);
      await workspace.refresh();
      appFollows[0]?.emit(turnDone("other", 4));
      expect(toastKeys()).toEqual(["turnFinished:other:4"]);
    });

    it("keeps a muted event in the list without a toast nor a sound", async () => {
      workspace.mutedNotices = ["quota"];
      await workspace.refresh();
      appFollows[0]?.emit(vendorDown(1));
      expect(workspace.toast).toBeNull();
      expect(sound.playNoticeSound).not.toHaveBeenCalled();
      expect(workspace.notifications).toHaveLength(1);
    });

    it("lists a provider outage of the session on screen without a toast", async () => {
      await workspace.refresh();
      workspace.select(sessionName);
      workspace.windowFocused = true;
      appFollows[0]?.emit(vendorDown(1));
      expect(workspace.toast).toBeNull();
      expect(workspace.notifications).toHaveLength(1);
    });

    it("stays silent for a muted failure, though it is listed", async () => {
      workspace.mutedNotices = ["failure"];
      await workspace.refresh();
      appFollows[0]?.emit(turnDone("other", 5, "failed"));
      expect(workspace.notifications).toHaveLength(1);
      expect(sound.playNoticeSound).not.toHaveBeenCalled();
    });

    it("rings for a failure and stays silent for a finished turn", async () => {
      workspace.noticeSound = "clear";
      await workspace.refresh();
      appFollows[0]?.emit(turnDone("other", 4));
      expect(sound.playNoticeSound).not.toHaveBeenCalled();
      appFollows[0]?.emit(turnDone("other", 5, "failed"));
      expect(sound.playNoticeSound).toHaveBeenCalledExactlyOnceWith("clear");
    });

    it("shows the test notice whatever is muted, and leaves no trace of it in the list", () => {
      workspace.mutedNotices = ["approval"];
      workspace.sendTestNotice();
      expect(workspace.toast?.item).toMatchObject({ kind: "alert", title: "notices.test.title" });
      expect(sound.playNoticeSound).toHaveBeenCalledOnce();
      expect(workspace.notifications).toEqual([]);
    });

    it("follows the app-wide feed once, and again after the daemon comes back", async () => {
      await workspace.refresh();
      await workspace.refresh();
      expect(appFollows).toHaveLength(1);
      up = false;
      await workspace.refresh();
      up = true;
      await workspace.reconnect();
      expect(appFollows).toHaveLength(2);
    });

    it("relaunches the app-wide feed after a failure, once the first backoff has passed", async () => {
      await workspace.refresh();
      appFollows[0]?.end({ kind: "failed", code: "stream_ended", detail: "" });
      await vi.advanceTimersByTimeAsync(1999);
      expect(appFollows).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(appFollows).toHaveLength(2);
    });

    const failLastFlow = async () => {
      appFollows[appFollows.length - 1]?.end({ kind: "failed", code: "stream_ended", detail: "" });
      await vi.advanceTimersByTimeAsync(0);
    };

    it("doubles the wait after each flow that drops after a line, and never falls back to two seconds", async () => {
      await workspace.refresh();
      const waits = [2000, 4000, 8000, 16000, 32000, 60000, 60000, 60000];
      for (const wait of waits) {
        appFollows[appFollows.length - 1]?.emit({
          t: "chunk",
          session: "other",
          seq: 1,
          text: "Bonjour",
        });
        await failLastFlow();
        const opened = appFollows.length;
        await vi.advanceTimersByTimeAsync(wait - 1);
        expect(appFollows).toHaveLength(opened);
        await vi.advanceTimersByTimeAsync(1);
        expect(appFollows).toHaveLength(opened + 1);
      }
    });

    it("reports the failure after three flows in a row and keeps relaunching at the cap", async () => {
      await workspace.refresh();
      await failLastFlow();
      await vi.advanceTimersByTimeAsync(2000);
      await failLastFlow();
      await vi.advanceTimersByTimeAsync(4000);
      expect(workspace.appFollowLost).toBe(false);
      await failLastFlow();
      expect(workspace.appFollowLost).toBe(true);
      await vi.advanceTimersByTimeAsync(8000);
      expect(appFollows).toHaveLength(4);
      for (const wait of [16000, 32000, ...Array.from({ length: 10 }, () => 60000)]) {
        await failLastFlow();
        expect(workspace.appFollowLost).toBe(true);
        await vi.advanceTimersByTimeAsync(wait);
      }
      expect(appFollows).toHaveLength(16);
    });

    it("starts the wait over at two seconds once a flow has held thirty seconds", async () => {
      await workspace.refresh();
      await failLastFlow();
      await vi.advanceTimersByTimeAsync(2000);
      await failLastFlow();
      await vi.advanceTimersByTimeAsync(4000);
      await failLastFlow();
      await vi.advanceTimersByTimeAsync(8000);
      expect(workspace.appFollowLost).toBe(true);
      await vi.advanceTimersByTimeAsync(30_000);
      expect(workspace.appFollowLost).toBe(false);
      await failLastFlow();
      await vi.advanceTimersByTimeAsync(1999);
      expect(appFollows).toHaveLength(4);
      await vi.advanceTimersByTimeAsync(1);
      expect(appFollows).toHaveLength(5);
    });

    it("keeps a session failure shown when the app-wide feed holds thirty seconds, and a send relaunches the session feed", async () => {
      await workspace.refresh();
      workspace.select(sessionName);
      follows[0]?.end({ kind: "failed", code: "stream_ended", detail: "" });
      await vi.advanceTimersByTimeAsync(0);
      expect(workspace.followFailure).toEqual({ code: "stream_ended", detail: "" });
      await vi.advanceTimersByTimeAsync(30_000);
      expect(workspace.followFailure).toEqual({ code: "stream_ended", detail: "" });
      expect(workspace.appFollowLost).toBe(false);
      await workspace.send("bonjour");
      expect(follows).toHaveLength(2);
      expect(workspace.followFailure).toBeNull();
    });

    it("shows the app-wide loss without touching the session failure", async () => {
      await workspace.refresh();
      workspace.select(sessionName);
      follows[0]?.end({ kind: "failed", code: "stream_ended", detail: "" });
      await failLastFlow();
      await vi.advanceTimersByTimeAsync(2000);
      await failLastFlow();
      await vi.advanceTimersByTimeAsync(4000);
      await failLastFlow();
      expect(workspace.appFollowLost).toBe(true);
      expect(workspace.followFailure).toEqual({ code: "stream_ended", detail: "" });
    });

    it("leaves the session feed alone while the app-wide feed is lost and recovered", async () => {
      await workspace.refresh();
      workspace.select(sessionName);
      follows[0]?.end({ kind: "failed", code: "stream_ended", detail: "" });
      await failLastFlow();
      await vi.advanceTimersByTimeAsync(2000);
      await failLastFlow();
      await vi.advanceTimersByTimeAsync(4000);
      await failLastFlow();
      expect(workspace.appFollowLost).toBe(true);
      await vi.advanceTimersByTimeAsync(38_000);
      expect(workspace.appFollowLost).toBe(false);
      expect(workspace.followFailure).toEqual({ code: "stream_ended", detail: "" });
      expect(follows).toHaveLength(1);
    });

    it("relaunches after two seconds when the held flow ends just before its steady timer fires", async () => {
      await workspace.refresh();
      await failLastFlow();
      await vi.advanceTimersByTimeAsync(2000);
      expect(appFollows).toHaveLength(2);
      vi.setSystemTime(Date.now() + 30_000);
      await failLastFlow();
      await vi.advanceTimersByTimeAsync(1999);
      expect(appFollows).toHaveLength(2);
      await vi.advanceTimersByTimeAsync(1);
      expect(appFollows).toHaveLength(3);
    });

    it("ignores a gap from a feed already stopped by dispose, and opens nothing", async () => {
      await workspace.refresh();
      workspace.dispose();
      appFollows[0]?.emit({ t: "gap", value: "dropped", seq: 5 });
      await vi.advanceTimersByTimeAsync(60_000);
      expect(appFollows).toHaveLength(1);
    });

    it("ignores a gap from a feed stopped by going offline, and opens no feed while offline", async () => {
      await workspace.refresh();
      up = false;
      await workspace.refresh();
      appFollows[0]?.emit({ t: "gap", value: "dropped", seq: 5 });
      await vi.advanceTimersByTimeAsync(60_000);
      expect(appFollows).toHaveLength(1);
    });

    it("keeps the current feed when a gap arrives from an older feed", async () => {
      await workspace.refresh();
      up = false;
      await workspace.refresh();
      up = true;
      await workspace.reconnect();
      expect(appFollows).toHaveLength(2);
      appFollows[0]?.emit({ t: "gap", value: "dropped", seq: 5 });
      await vi.advanceTimersByTimeAsync(60_000);
      expect(appFollows).toHaveLength(2);
    });

    it("ignores the end of a replaced app-wide feed and keeps the new feed running", async () => {
      let endFirst: (end: FollowEnd) => void = () => {};
      const firstEnded = new Promise<FollowEnd>((resolve) => {
        endFirst = resolve;
      });
      daemon.followEvents.mockImplementationOnce(
        (cursor: EventCursor, onEvent: (line: string) => void) => {
          appFollows.push({
            cursor,
            emit: (event) => onEvent(JSON.stringify(event)),
            end: endFirst,
          });
          return { ended: firstEnded, stop: async () => true };
        },
      );
      await workspace.refresh();
      up = false;
      await workspace.refresh();
      up = true;
      await workspace.reconnect();
      expect(appFollows).toHaveLength(2);
      appFollows[0]?.end({ kind: "failed", code: "stream_ended", detail: "" });
      await vi.advanceTimersByTimeAsync(60_000);
      expect(appFollows).toHaveLength(2);
      appFollows[1]?.emit(turnDone("other", 4));
      expect(toastKeys()).toEqual(["turnFinished:other:4"]);
    });

    it("opens no feed on focus while the daemon is away", async () => {
      await workspace.refresh();
      up = false;
      await workspace.refresh();
      workspace.resumeAppFollow();
      await vi.advanceTimersByTimeAsync(0);
      expect(appFollows).toHaveLength(1);
    });

    it("opens no feed on focus after dispose", async () => {
      await workspace.refresh();
      workspace.dispose();
      workspace.resumeAppFollow();
      expect(appFollows).toHaveLength(1);
    });

    it("reconnects at once when the network comes back while the daemon is away", async () => {
      up = false;
      await workspace.refresh();
      up = true;
      const before = listCalls();
      await workspace.networkBack();
      expect(workspace.connection.state).toBe("online");
      expect(listCalls()).toBe(before + 1);
    });

    it("does not double a reconnection already running when the network comes back", async () => {
      up = false;
      await workspace.refresh();
      up = true;
      const before = listCalls();
      const first = workspace.networkBack();
      await workspace.networkBack();
      await first;
      expect(listCalls()).toBe(before + 1);
    });

    it("shortens each wait by at most a fifth, from the injected random source", async () => {
      workspace = new Workspace("fr", () => 0.999);
      await workspace.refresh();
      await failLastFlow();
      await vi.advanceTimersByTimeAsync(1599);
      expect(appFollows).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(appFollows).toHaveLength(2);
    });

    it("relaunches at once on focus or network without opening a second feed, and keeps the wait", async () => {
      await workspace.refresh();
      await failLastFlow();
      workspace.resumeAppFollow();
      expect(appFollows).toHaveLength(2);
      workspace.resumeAppFollow();
      await vi.advanceTimersByTimeAsync(2000);
      expect(appFollows).toHaveLength(2);
      await failLastFlow();
      await vi.advanceTimersByTimeAsync(3999);
      expect(appFollows).toHaveLength(2);
      await vi.advanceTimersByTimeAsync(1);
      expect(appFollows).toHaveLength(3);
    });

    it("opens no feed during a wait when a routine refresh lands", async () => {
      await workspace.refresh();
      await failLastFlow();
      await workspace.refresh();
      expect(appFollows).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(2000);
      expect(appFollows).toHaveLength(2);
    });

    it("relaunches the app-wide feed after a gap, which the daemon writes without closing the stream", async () => {
      await workspace.refresh();
      appFollows[0]?.emit({ t: "gap", value: "dropped", seq: 5 });
      expect(appFollows).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(2000);
      expect(appFollows).toHaveLength(2);
    });

    it("keeps a turn of the session on screen out of the toasts while the window has focus", async () => {
      await workspace.refresh();
      workspace.select(sessionName);
      workspace.windowFocused = true;
      appFollows[0]?.emit(turnDone(sessionName, 4));
      expect(workspace.toast).toBeNull();
    });

    it("still toasts a turn of another session while the window has focus", async () => {
      await workspace.refresh();
      workspace.select(sessionName);
      workspace.windowFocused = true;
      appFollows[0]?.emit(turnDone("other", 4));
      expect(toastKeys()).toEqual(["turnFinished:other:4"]);
    });

    it("toasts a turn of the session on screen when the window has no focus", async () => {
      await workspace.refresh();
      workspace.select(sessionName);
      appFollows[0]?.emit(turnDone(sessionName, 4));
      expect(toastKeys()).toEqual([`turnFinished:${sessionName}:4`]);
    });

    it("toasts a turn of the session on screen when the setting is off", async () => {
      await workspace.refresh();
      workspace.select(sessionName);
      workspace.windowFocused = true;
      workspace.turnsOnlyWhenAway = false;
      appFollows[0]?.emit(turnDone(sessionName, 4));
      expect(toastKeys()).toEqual([`turnFinished:${sessionName}:4`]);
    });
  });
});

describe("Workspace signals", () => {
  it("refreshes approvals on every poll while online, so the approval state follows the daemon", async () => {
    scriptedReplies.approve = replyWith("[]");
    await workspace.refresh();
    expect(workspace.awaitingApproval(sessionName)).toBe(false);
    scriptedReplies.approve = replyWith(approvalJson);
    await vi.advanceTimersByTimeAsync(5000);
    expect(workspace.awaitingApproval(sessionName)).toBe(true);
    scriptedReplies.approve = replyWith("[]");
    await vi.advanceTimersByTimeAsync(5000);
    expect(workspace.awaitingApproval(sessionName)).toBe(false);
  });

  it("counts an approval only for the session it names", async () => {
    scriptedReplies.approve = replyWith(
      JSON.stringify([{ id: "b1", session: "autre", tool: "Bash", subject: "ls" }]),
    );
    await workspace.refresh();
    expect(workspace.awaitingApproval(sessionName)).toBe(false);
    expect(workspace.awaitingApproval("autre")).toBe(true);
  });

  it("refreshes the overview on every poll", async () => {
    scriptedReplies.overview = replyWith(
      JSON.stringify([{ name: sessionName, state: "idle", cost: 0, last_ts: null }]),
    );
    await workspace.refresh();
    expect(workspace.overviewOf(sessionName)?.state).toBe("idle");
    scriptedReplies.overview = replyWith(
      JSON.stringify([{ name: sessionName, state: "working", cost: 0, last_ts: null }]),
    );
    await vi.advanceTimersByTimeAsync(5000);
    expect(workspace.overviewOf(sessionName)?.state).toBe("working");
  });

  it("stops polling the signals while the daemon is away, then retries at 2, 4, 8, 16 and 30 s", async () => {
    await workspace.refresh();
    up = false;
    await workspace.refresh();
    const seen = { count: listCalls() };
    const firedAt: number[] = [];
    for (let second = 1; second <= 60; second += 1) {
      await advanceTo(second * 1000);
      while (listCalls() > seen.count) {
        seen.count += 1;
        firedAt.push(second * 1000);
      }
    }
    expect(firedAt).toEqual([2000, 6000, 14000, 30000, 60000]);
  });

  it("stops every poll when the workspace is disposed", async () => {
    await workspace.refresh();
    workspace.watchPullRequests(sessionName, true);
    workspace.dispose();
    const callsBefore = daemon.runCommand.mock.calls.length;
    await vi.advanceTimersByTimeAsync(60000);
    expect(daemon.runCommand).toHaveBeenCalledTimes(callsBefore);
  });

  it("starts no poll when a refresh in flight lands after dispose", async () => {
    await workspace.refresh();
    let release!: (outcome: CommandOutcome) => void;
    scriptedReplies.list = new Promise<CommandOutcome>((resolve) => {
      release = resolve;
    });
    const pending = workspace.refresh();
    workspace.dispose();
    release(replyWith(JSON.stringify(listed)));
    await pending;
    delete scriptedReplies.list;
    const callsBefore = daemon.runCommand.mock.calls.length;
    await vi.advanceTimersByTimeAsync(60000);
    expect(daemon.runCommand).toHaveBeenCalledTimes(callsBefore);
  });

  it("skips a signal poll while the previous refresh is still in flight", async () => {
    await workspace.refresh();
    let release!: (outcome: CommandOutcome) => void;
    scriptedReplies.list = new Promise<CommandOutcome>((resolve) => {
      release = resolve;
    });
    const pending = workspace.refresh();
    expect(listCalls()).toBe(2);
    await vi.advanceTimersByTimeAsync(5000);
    expect(listCalls()).toBe(2);
    release(replyWith(JSON.stringify(listed)));
    await pending;
    delete scriptedReplies.list;
    await vi.advanceTimersByTimeAsync(5000);
    expect(listCalls()).toBe(3);
  });

  it("reads the session info of each session", async () => {
    scriptedReplies.info = replyWith(
      JSON.stringify([
        {
          Name: sessionName,
          Model: "opus",
          Effort: "high",
          Project: "p",
          Dir: "/d",
          ContextTokens: 10,
          ContextWindow: 100,
        },
      ]),
    );
    await workspace.refresh();
    expect(workspace.infoOf(sessionName)).toMatchObject({ model: "opus", contextTokens: 10 });
  });

  it("has no session info when the info reply is refused, so the panel can say it is missing", async () => {
    scriptedReplies.info = refusedWith("pas d'info");
    await workspace.refresh();
    expect(workspace.infoOf(sessionName)).toBeNull();
  });

  it("reads the 24 hour spend from the usage command", async () => {
    scriptedReplies.usage = replyWith(usageJson(12.5));
    await workspace.refresh();
    expect(workspace.spend24h).toBe(12.5);
    expect(callsTo("usage")[0]?.[0]).toEqual(["usage", "--range=24h", "--json"]);
  });

  it("keeps counting today's spend of a session archived since", async () => {
    const now = Date.now();
    listed = [{ ...row, status: "archived" }];
    scriptedReplies.usage = replyWith(
      JSON.stringify({
        at: "x",
        range: "24h",
        spend: { cost: 4, buckets: [{ start: new Date(now).toISOString(), cost: 4 }] },
        limits: {},
      }),
    );
    await workspace.refresh();
    workspace.now = now;
    workspace.daemonClock.observe(now, now, true);
    expect(workspace.sessions.map((session) => session.status)).toEqual(["archived"]);
    expect(workspace.spendToday).toBe(4);
  });

  it("keeps a failed signal visible and clears it at the next readable reply", async () => {
    scriptedReplies.usage = unreachable;
    await workspace.refresh();
    expect(workspace.signalFaults.usage).toEqual({
      kind: "failed",
      failure: { code: "daemon_unreachable", detail: "" },
    });
    expect(workspace.spend24h).toBeNull();
    scriptedReplies.usage = replyWith(usageJson(3.5));
    await vi.advanceTimersByTimeAsync(5000);
    expect(workspace.signalFaults.usage).toBeUndefined();
    expect(workspace.spend24h).toBe(3.5);
  });

  it("titles a session from its overview when the session info has no title", async () => {
    scriptedReplies.overview = replyWith(
      JSON.stringify([
        { name: sessionName, state: "idle", cost: 0, last_ts: null, title: "Vue seule" },
      ]),
    );
    await workspace.refresh();
    expect(workspace.sessions[0]?.title).toBe("Vue seule");
  });

  it("glues a title that arrives after the session list was loaded", async () => {
    let releaseOverview!: (outcome: CommandOutcome) => void;
    scriptedReplies.overview = new Promise<CommandOutcome>((resolve) => {
      releaseOverview = resolve;
    });
    const pending = workspace.refresh();
    await settle();
    expect(workspace.sessions[0]?.title).toBe("");
    releaseOverview(
      replyWith(
        JSON.stringify([
          { name: sessionName, state: "idle", cost: 0, last_ts: null, title: "Titre tardif" },
        ]),
      ),
    );
    await pending;
    expect(workspace.sessions[0]?.title).toBe("Titre tardif");
  });

  it("keeps a known title when a refresh's session list lands before its signals", async () => {
    const titledOverview = JSON.stringify([
      { name: sessionName, state: "idle", cost: 0, last_ts: null, title: "Titre gardé" },
    ]);
    scriptedReplies.overview = replyWith(titledOverview);
    await workspace.refresh();
    expect(workspace.sessions[0]?.title).toBe("Titre gardé");
    let releaseOverview!: (outcome: CommandOutcome) => void;
    scriptedReplies.overview = new Promise<CommandOutcome>((resolve) => {
      releaseOverview = resolve;
    });
    const pending = workspace.refresh();
    await settle();
    expect(workspace.sessions[0]?.title).toBe("Titre gardé");
    releaseOverview(replyWith(titledOverview));
    await pending;
  });

  it("reports a refused signal with the daemon's reason", async () => {
    scriptedReplies.overview = refusedWith("pas de session");
    await workspace.refresh();
    expect(workspace.signalFaults.overview).toEqual({ kind: "refused", reason: "pas de session" });
  });

  it("discards a signal reply that arrives after a newer refresh has answered", async () => {
    await workspace.refresh();
    let releaseOld!: (outcome: CommandOutcome) => void;
    scriptedReplies.approve = new Promise<CommandOutcome>((resolve) => {
      releaseOld = resolve;
    });
    const older = workspace.refresh();
    await settle();
    scriptedReplies.approve = replyWith(approvalJson);
    await workspace.refresh();
    expect(workspace.awaitingApproval(sessionName)).toBe(true);
    releaseOld(replyWith("[]"));
    await older;
    expect(workspace.awaitingApproval(sessionName)).toBe(true);
  });

  it("reloads the pull request on each poll", async () => {
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr status"] = replyWith(pullRequestStatusJson);
    scriptedReplies["pr checks"] = replyWith(checksJson("success"));
    await workspace.refresh();
    workspace.select(sessionName);
    workspace.watchPullRequests(sessionName, true);
    await settle();
    expect(workspace.pullRequests[sessionName]).toMatchObject({
      kind: "loaded",
      pr: { checks: "passed", merge: "clean" },
      checks: { kind: "loaded", checks: [{ conclusion: "success" }] },
    });
    scriptedReplies["pr show"] = replyWith(pullRequestWith({ checks: "failed" }));
    scriptedReplies["pr checks"] = replyWith(checksJson("failure"));
    await vi.advanceTimersByTimeAsync(30000);
    expect(workspace.pullRequests[sessionName]).toMatchObject({
      kind: "loaded",
      pr: { checks: "failed" },
      checks: { kind: "loaded", checks: [{ conclusion: "failure" }] },
    });
  });

  it("loads the title, the branches and each check with its link", async () => {
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr status"] = replyWith(pullRequestStatusJson);
    scriptedReplies["pr checks"] = replyWith(checksJson("success"));
    await workspace.refresh();
    workspace.select(sessionName);
    await workspace.loadPullRequest(sessionName);
    expect(workspace.pullRequests[sessionName]).toEqual({
      kind: "loaded",
      pr: expect.objectContaining({ number: 9, checks: "passed" }),
      details: {
        kind: "loaded",
        details: { title: "Titre", head: "feat/x", base: "master" },
      },
      checks: {
        kind: "loaded",
        checks: [
          {
            name: "build",
            status: "completed",
            conclusion: "success",
            url: "https://ci/1",
            durationSeconds: null,
          },
        ],
      },
    });
  });

  it("asks the status once per pull request number, and again when the number changes", async () => {
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr status"] = replyWith(pullRequestStatusJson);
    scriptedReplies["pr checks"] = replyWith(checksJson("success"));
    await workspace.refresh();
    workspace.select(sessionName);
    workspace.watchPullRequests(sessionName, true);
    await vi.advanceTimersByTimeAsync(90000);
    expect(pullRequestCalls("show")).toBe(4);
    expect(pullRequestCalls("checks")).toBe(4);
    expect(pullRequestCalls("status")).toBe(1);
    scriptedReplies["pr show"] = replyWith(pullRequestWith({ number: 10 }));
    await vi.advanceTimersByTimeAsync(30000);
    expect(pullRequestCalls("status")).toBe(2);
    expect(workspace.pullRequests[sessionName]).toMatchObject({
      kind: "loaded",
      pr: { number: 10 },
      details: { kind: "loaded" },
    });
  });

  it("asks the status again after a refusal, until it answers", async () => {
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr status"] = refusedWith("statut indisponible");
    scriptedReplies["pr checks"] = replyWith(checksJson("success"));
    await workspace.refresh();
    workspace.select(sessionName);
    await workspace.loadPullRequest(sessionName);
    scriptedReplies["pr status"] = replyWith(pullRequestStatusJson);
    await workspace.loadPullRequest(sessionName);
    expect(pullRequestCalls("status")).toBe(2);
    expect(workspace.pullRequests[sessionName]).toMatchObject({
      kind: "loaded",
      details: { kind: "loaded", details: { title: "Titre" } },
    });
  });

  it("polls the pull request only while the git tab watches it", async () => {
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr status"] = replyWith(pullRequestStatusJson);
    scriptedReplies["pr checks"] = replyWith(checksJson("success"));
    await workspace.refresh();
    await vi.advanceTimersByTimeAsync(30000);
    expect(pullRequestCalls("show")).toBe(0);
    workspace.watchPullRequests(sessionName, true);
    expect(pullRequestCalls("show")).toBe(1);
    await vi.advanceTimersByTimeAsync(30000);
    expect(pullRequestCalls("show")).toBe(2);
    workspace.watchPullRequests(null, false);
    await vi.advanceTimersByTimeAsync(60000);
    expect(pullRequestCalls("show")).toBe(2);
  });

  it("reads a session without a pull request once, and starts no poll for it", async () => {
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr status"] = replyWith(pullRequestStatusJson);
    scriptedReplies["pr checks"] = replyWith(checksJson("success"));
    await workspace.refresh();
    workspace.select(sessionName);
    workspace.watchPullRequests(sessionName, false);
    expect(pullRequestCalls("show")).toBe(1);
    await vi.advanceTimersByTimeAsync(90000);
    expect(pullRequestCalls("show")).toBe(1);
    await settle();
    expect(workspace.pullRequests[sessionName]).toMatchObject({ kind: "loaded" });
  });

  it("starts the poll and reads again once the session's pull request appears", async () => {
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr status"] = replyWith(pullRequestStatusJson);
    scriptedReplies["pr checks"] = replyWith(checksJson("success"));
    await workspace.refresh();
    workspace.select(sessionName);
    workspace.watchPullRequests(sessionName, false);
    workspace.watchPullRequests(sessionName, true);
    expect(pullRequestCalls("show")).toBe(2);
    await vi.advanceTimersByTimeAsync(30000);
    expect(pullRequestCalls("show")).toBe(3);
  });

  it("stops the poll when the session loses its pull request", async () => {
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr status"] = replyWith(pullRequestStatusJson);
    scriptedReplies["pr checks"] = replyWith(checksJson("success"));
    await workspace.refresh();
    workspace.select(sessionName);
    workspace.watchPullRequests(sessionName, true);
    workspace.watchPullRequests(sessionName, false);
    const before = pullRequestCalls("show");
    await vi.advanceTimersByTimeAsync(90000);
    expect(pullRequestCalls("show")).toBe(before);
  });

  it("loads the watched pull request again when the daemon comes back", async () => {
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr status"] = replyWith(pullRequestStatusJson);
    scriptedReplies["pr checks"] = replyWith(checksJson("success"));
    await workspace.refresh();
    workspace.watchPullRequests(sessionName, true);
    up = false;
    await workspace.refresh();
    up = true;
    const before = pullRequestCalls("show");
    await workspace.reconnect();
    expect(pullRequestCalls("show")).toBe(before + 1);
  });

  it("reports a refused pull request with the daemon's reason, and a transport failure without one", async () => {
    scriptedReplies["pr show"] = refusedWith("aucune PR");
    await workspace.refresh();
    workspace.select(sessionName);
    await workspace.loadPullRequest(sessionName);
    expect(workspace.pullRequests[sessionName]).toEqual({
      kind: "unavailable",
      reason: "aucune PR",
    });
    scriptedReplies["pr show"] = unreachable;
    await workspace.loadPullRequest(sessionName);
    expect(workspace.pullRequests[sessionName]).toEqual({ kind: "unavailable", reason: null });
  });

  it("gives the fallback text when a refused pull request has no reason", async () => {
    scriptedReplies["pr show"] = refusedWith("");
    await workspace.refresh();
    workspace.select(sessionName);
    await workspace.loadPullRequest(sessionName);
    expect(workspace.pullRequests[sessionName]).toEqual({
      kind: "unavailable",
      reason: translator("fr")("daemon.noDetail"),
    });
  });

  it("keeps the recorded state and the checks when the status is refused, with the reason", async () => {
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr status"] = refusedWith("statut indisponible");
    scriptedReplies["pr checks"] = replyWith(checksJson("success"));
    await workspace.refresh();
    workspace.select(sessionName);
    await workspace.loadPullRequest(sessionName);
    expect(workspace.pullRequests[sessionName]).toEqual({
      kind: "loaded",
      pr: expect.objectContaining({ number: 9, checks: "passed" }),
      details: { kind: "unavailable", reason: "statut indisponible" },
      checks: {
        kind: "loaded",
        checks: [
          {
            name: "build",
            status: "completed",
            conclusion: "success",
            url: "https://ci/1",
            durationSeconds: null,
          },
        ],
      },
    });
    expect(pullRequestCalls("checks")).toBe(1);
  });

  it("keeps the title and the branches when the checks are refused", async () => {
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr status"] = replyWith(pullRequestStatusJson);
    scriptedReplies["pr checks"] = refusedWith("checks indisponibles");
    await workspace.refresh();
    workspace.select(sessionName);
    await workspace.loadPullRequest(sessionName);
    expect(workspace.pullRequests[sessionName]).toMatchObject({
      kind: "loaded",
      pr: { number: 9, checks: "passed" },
      details: { kind: "loaded", details: { title: "Titre", head: "feat/x", base: "master" } },
      checks: { kind: "unavailable", reason: "checks indisponibles" },
    });
  });

  it("reports refused checks with the daemon's reason, and checks that cannot be read without one", async () => {
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr status"] = replyWith(pullRequestStatusJson);
    scriptedReplies["pr checks"] = refusedWith("checks indisponibles");
    await workspace.refresh();
    workspace.select(sessionName);
    await workspace.loadPullRequest(sessionName);
    expect(workspace.pullRequests[sessionName]).toMatchObject({
      kind: "loaded",
      checks: { kind: "unavailable", reason: "checks indisponibles" },
    });
    scriptedReplies["pr checks"] = unreachable;
    await workspace.loadPullRequest(sessionName);
    expect(workspace.pullRequests[sessionName]).toMatchObject({
      kind: "loaded",
      checks: { kind: "unavailable", reason: null },
    });
    scriptedReplies["pr checks"] = replyWith("not json");
    await workspace.loadPullRequest(sessionName);
    expect(workspace.pullRequests[sessionName]).toMatchObject({
      kind: "loaded",
      checks: { kind: "unavailable", reason: null },
    });
  });

  it("reports a session with no recorded pull request as unrecorded, and asks neither status nor checks", async () => {
    scriptedReplies["pr show"] = replyWith('{"recorded":false}');
    await workspace.refresh();
    workspace.select(sessionName);
    await workspace.loadPullRequest(sessionName);
    expect(workspace.pullRequests[sessionName]).toEqual({ kind: "unrecorded" });
    expect(pullRequestCalls("status")).toBe(0);
    expect(pullRequestCalls("checks")).toBe(0);
    scriptedReplies["pr show"] = replyWith("not json");
    await workspace.loadPullRequest(sessionName);
    expect(workspace.pullRequests[sessionName]).toEqual({ kind: "unavailable", reason: null });
  });

  it("keeps each session's title and branches when two sessions share a pull request number", async () => {
    listed = [row, otherRow];
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr checks"] = replyWith(checksJson("success"));
    scriptedReplies["pr status@fix-auth"] = replyWith(statusJson("Foo", "a", "main"));
    scriptedReplies["pr status@other"] = replyWith(statusJson("Bar", "b", "dev"));
    await workspace.refresh();
    await workspace.loadPullRequest(sessionName);
    await workspace.loadPullRequest("other");
    expect(workspace.pullRequests[sessionName]).toMatchObject({
      kind: "loaded",
      details: { kind: "loaded", details: { title: "Foo", head: "a", base: "main" } },
    });
    expect(workspace.pullRequests.other).toMatchObject({
      kind: "loaded",
      details: { kind: "loaded", details: { title: "Bar", head: "b", base: "dev" } },
    });
    await workspace.loadPullRequest(sessionName);
    expect(workspace.pullRequests[sessionName]).toMatchObject({
      details: { kind: "loaded", details: { title: "Foo" } },
    });
    expect(pullRequestCalls("status")).toBe(2);
  });

  it("counts the session rows the list drops and clears the count once they are valid", async () => {
    listed = [row, { name: "broken" }];
    await workspace.refresh();
    expect(workspace.sessions.map((session) => session.name)).toEqual([row.name]);
    expect(workspace.sessionsSkipped).toBe(1);
    listed = [row];
    await workspace.refresh();
    expect(workspace.sessionsSkipped).toBe(0);
  });

  it("asks the status again when a session is deleted and recreated under the same name", async () => {
    listed = [row];
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr checks"] = replyWith(checksJson("success"));
    scriptedReplies["pr status@fix-auth"] = replyWith(statusJson("Foo", "a", "main"));
    await workspace.refresh();
    await workspace.loadPullRequest(sessionName);
    listed = [];
    await workspace.refresh();
    listed = [{ ...row, project: "autre-depot" }];
    scriptedReplies["pr status@fix-auth"] = replyWith(statusJson("Bar", "b", "dev"));
    await workspace.refresh();
    await workspace.loadPullRequest(sessionName);
    expect(workspace.pullRequests[sessionName]).toMatchObject({
      details: { kind: "loaded", details: { title: "Bar" } },
    });
    expect(pullRequestCalls("status")).toBe(2);
  });

  it("keeps no status answer that arrives after its session was deleted", async () => {
    listed = [row];
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr checks"] = replyWith(checksJson("success"));
    await workspace.refresh();
    let release!: (outcome: CommandOutcome) => void;
    scriptedReplies["pr status@fix-auth"] = new Promise<CommandOutcome>((resolve) => {
      release = resolve;
    });
    const loading = workspace.loadPullRequest(sessionName);
    await settle();
    listed = [];
    await workspace.refresh();
    release(replyWith(statusJson("Foo", "a", "main")));
    await loading;
    listed = [{ ...row, project: "autre-depot" }];
    await workspace.refresh();
    scriptedReplies["pr status@fix-auth"] = replyWith(statusJson("Bar", "b", "dev"));
    await workspace.loadPullRequest(sessionName);
    expect(workspace.pullRequests[sessionName]).toMatchObject({
      details: { kind: "loaded", details: { title: "Bar" } },
    });
  });

  it("forgets the status answers when the workspace is disposed", async () => {
    listed = [row];
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr checks"] = replyWith(checksJson("success"));
    scriptedReplies["pr status@fix-auth"] = replyWith(statusJson("Foo", "a", "main"));
    await workspace.refresh();
    await workspace.loadPullRequest(sessionName);
    workspace.dispose();
    await workspace.loadPullRequest(sessionName);
    expect(pullRequestCalls("status")).toBe(2);
  });

  it("keeps the newest pull request answer when an older one arrives late", async () => {
    await workspace.refresh();
    workspace.select(sessionName);
    let releaseOld!: (outcome: CommandOutcome) => void;
    scriptedReplies["pr show"] = new Promise<CommandOutcome>((resolve) => {
      releaseOld = resolve;
    });
    const older = workspace.loadPullRequest(sessionName);
    await settle();
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr status"] = replyWith(pullRequestStatusJson);
    scriptedReplies["pr checks"] = replyWith(checksJson("success"));
    await workspace.loadPullRequest(sessionName);
    releaseOld(refusedWith("aucune PR"));
    await older;
    expect(workspace.pullRequests[sessionName]).toMatchObject({ kind: "loaded" });
  });

  it("ignores an event that names another session and keeps one that names none", async () => {
    await workspace.refresh();
    workspace.select(sessionName);
    follows[0]?.emit({ t: "human", who: "alice", text: "autre", seq: 1, session: "autre" });
    follows[0]?.emit({ t: "human", who: "alice", text: "sans nom", seq: 2 });
    expect(workspace.transcript.entries).toHaveLength(1);
  });
});

describe("Workspace events from the daemon", () => {
  async function selectFollowed() {
    await workspace.refresh();
    workspace.select(sessionName);
  }

  it("refreshes the approvals as soon as an approval frame arrives, not on the next poll", async () => {
    await selectFollowed();
    const before = callsTo("approve", "list").length;
    scriptedReplies.approve = replyWith(approvalJson);
    follows[0]?.emit({ t: "approval", value: "a1", seq: 1 });
    await settle();
    expect(callsTo("approve", "list").length).toBe(before + 1);
    expect(workspace.awaitingApproval(sessionName)).toBe(true);
  });

  it("refreshes the approvals when an answer arrives", async () => {
    scriptedReplies.approve = replyWith(approvalJson);
    await selectFollowed();
    expect(workspace.awaitingApproval(sessionName)).toBe(true);
    const before = callsTo("approve", "list").length;
    follows[0]?.emit({ t: "approval_answered", value: "a1", text: "allow", seq: 1 });
    scriptedReplies.approve = replyWith("[]");
    await settle();
    expect(callsTo("approve", "list").length).toBe(before + 1);
    expect(workspace.awaitingApproval(sessionName)).toBe(false);
  });

  it("answers an approval for the session with the matching verb, then refreshes the list", async () => {
    scriptedReplies.approve = replyWith(approvalJson);
    await selectFollowed();
    const approval = workspace.approvalFor(sessionName);
    if (approval === null) {
      throw new Error("the approval is not listed");
    }
    scriptedReplies.approve = replyWith("[]");
    await workspace.answerApproval(approval, "session");
    expect(commandCalls("allow").map(([argv]) => argv)).toEqual([
      ["approve", "allow", "--id=a1", "--session"],
    ]);
    expect(workspace.awaitingApproval(sessionName)).toBe(false);
  });

  it("keeps the approval and shows the daemon's refusal when the answer is refused", async () => {
    scriptedReplies.approve = replyWith(approvalJson);
    await selectFollowed();
    const approval = workspace.approvalFor(sessionName);
    if (approval === null) {
      throw new Error("the approval is not listed");
    }
    scriptedReplies.approve = refusedWith("approval a1 is no longer waiting");
    await workspace.answerApproval(approval, "deny", "trop large");
    expect(commandCalls("deny").map(([argv]) => argv)).toEqual([
      ["approve", "deny", "--id=a1", "--reason=trop large"],
    ]);
    expect(workspace.approvalNotice).toEqual({
      id: "a1",
      notice: { session: sessionName, kind: "refused", reason: "approval a1 is no longer waiting" },
    });
    expect(workspace.approvalFor(sessionName)).not.toBeNull();
  });

  it("shows that an answer was not sent when the daemon is away", async () => {
    scriptedReplies.approve = replyWith(approvalJson);
    await selectFollowed();
    const approval = workspace.approvalFor(sessionName);
    if (approval === null) {
      throw new Error("the approval is not listed");
    }
    up = false;
    await workspace.refresh();
    await workspace.answerApproval(approval, "once");
    expect(commandCalls("allow")).toHaveLength(0);
    expect(workspace.approvalNotice).toEqual({
      id: "a1",
      notice: {
        session: sessionName,
        kind: "failed",
        failure: { code: "daemon_unreachable", detail: "" },
      },
    });
  });

  it("sends one answer while an answer is in flight", async () => {
    scriptedReplies.approve = replyWith(approvalJson);
    await selectFollowed();
    const approval = workspace.approvalFor(sessionName);
    if (approval === null) {
      throw new Error("the approval is not listed");
    }
    let release: (outcome: CommandOutcome) => void = () => {};
    scriptedReplies.approve = new Promise<CommandOutcome>((resolve) => {
      release = resolve;
    });
    const first = workspace.answerApproval(approval, "once");
    const second = workspace.answerApproval(approval, "deny");
    scriptedReplies.approve = replyWith("[]");
    release(replyWith(""));
    await Promise.all([first, second]);
    expect(commandCalls("allow")).toHaveLength(1);
    expect(commandCalls("deny")).toHaveLength(0);
  });

  it("ignores an approval frame that names another session", async () => {
    await selectFollowed();
    const before = callsTo("approve", "list").length;
    follows[0]?.emit({ t: "approval", value: "a2", seq: 1, session: "autre" });
    follows[0]?.emit({
      t: "approval_answered",
      value: "a2",
      text: "allow",
      seq: 2,
      session: "autre",
    });
    await settle();
    expect(callsTo("approve", "list").length).toBe(before);
  });

  it("drops the follow-up refresh requested before dispose", async () => {
    await selectFollowed();
    let release!: (outcome: CommandOutcome) => void;
    scriptedReplies.list = new Promise<CommandOutcome>((resolve) => {
      release = resolve;
    });
    follows[0]?.emit({ t: "approval", value: "a1", seq: 1 });
    follows[0]?.emit({ t: "approval", value: "a2", seq: 2 });
    workspace.dispose();
    const listsBefore = listCalls();
    release(replyWith(JSON.stringify(listed)));
    delete scriptedReplies.list;
    await settle();
    await vi.advanceTimersByTimeAsync(60000);
    expect(listCalls()).toBe(listsBefore);
  });

  it("coalesces a burst of approval frames into at most two refreshes", async () => {
    await selectFollowed();
    scriptedReplies.approve = replyWith(approvalJson);
    const approvesBefore = callsTo("approve", "list").length;
    const listsBefore = listCalls();
    for (let seq = 1; seq <= 20; seq += 1) {
      follows[0]?.emit({ t: "approval", value: `a${seq}`, seq });
    }
    await settle();
    expect(callsTo("approve", "list").length - approvesBefore).toBeGreaterThanOrEqual(1);
    expect(callsTo("approve", "list").length - approvesBefore).toBeLessThanOrEqual(2);
    expect(listCalls() - listsBefore).toBeLessThanOrEqual(2);
  });

  it("coalesces a burst of finished replies into at most two refreshes", async () => {
    await selectFollowed();
    const listsBefore = listCalls();
    for (let seq = 1; seq <= 20; seq += 1) {
      follows[0]?.emit({ t: "reply", text: "ok", done: true, seq });
    }
    await settle();
    expect(listCalls() - listsBefore).toBeGreaterThanOrEqual(1);
    expect(listCalls() - listsBefore).toBeLessThanOrEqual(2);
  });

  it("reads the approvals once more for a frame that arrives during a refresh", async () => {
    await selectFollowed();
    let release!: (outcome: CommandOutcome) => void;
    scriptedReplies.approve = new Promise<CommandOutcome>((resolve) => {
      release = resolve;
    });
    const before = callsTo("approve", "list").length;
    follows[0]?.emit({ t: "approval", value: "a1", seq: 1 });
    await settle();
    follows[0]?.emit({ t: "approval", value: "a1", seq: 2 });
    follows[0]?.emit({ t: "reply", text: "ok", done: true, seq: 3 });
    scriptedReplies.approve = replyWith("[]");
    release(replyWith(approvalJson));
    await settle();
    expect(callsTo("approve", "list").length - before).toBe(2);
    expect(workspace.awaitingApproval(sessionName)).toBe(false);
  });

  it("does not refresh the approvals for a frame that is not about approval", async () => {
    await selectFollowed();
    const before = callsTo("approve", "list").length;
    follows[0]?.emit({ t: "chunk", text: "Hi", seq: 1 });
    await settle();
    expect(callsTo("approve", "list").length).toBe(before);
  });

  it("does not refresh the approvals again for a replayed approval", async () => {
    await selectFollowed();
    follows[0]?.emit({ t: "approval", value: "a1", seq: 1 });
    await settle();
    const before = callsTo("approve", "list").length;
    follows[0]?.emit({ t: "approval", value: "a1", seq: 1 });
    await settle();
    expect(callsTo("approve", "list").length).toBe(before);
  });

  it("lists each unknown event type once and keeps folding the frames after it", async () => {
    await selectFollowed();
    follows[0]?.emit({ t: "future_event", seq: 1 });
    follows[0]?.emit({ t: "future_event", seq: 2 });
    follows[0]?.emit({ t: "human", who: "alice", text: "suite", seq: 3 });
    expect(workspace.unknownEventTypes).toEqual(["future_event"]);
    expect(workspace.transcript.entries).toHaveLength(1);
  });

  it("flags a line that cannot be read and keeps folding the frames after it", async () => {
    await selectFollowed();
    expect(workspace.malformedEvent).toBe(false);
    follows[0]?.emit([]);
    follows[0]?.emit({ t: "" });
    expect(workspace.malformedEvent).toBe(true);
    expect(workspace.transcript.entries).toHaveLength(0);
  });

  it("flags a frame whose field has the wrong type and drops the frame", async () => {
    await selectFollowed();
    follows[0]?.emit({ t: "human", who: "alice", text: "x", attachments: ["ok", 3], seq: 1 });
    expect(workspace.malformedEvent).toBe(true);
    expect(workspace.transcript.entries).toHaveLength(0);
  });

  it("keeps at most sixteen unknown event types and keeps folding the frames after them", async () => {
    await selectFollowed();
    for (let index = 0; index < 20; index += 1) {
      follows[0]?.emit({ t: `future_${index}`, seq: index + 1 });
    }
    follows[0]?.emit({ t: "human", who: "alice", text: "suite", seq: 21 });
    expect(workspace.unknownEventTypes).toHaveLength(16);
    expect(workspace.unknownEventTypes).toContain("future_0");
    expect(workspace.unknownEventTypes).not.toContain("future_16");
    expect(workspace.transcript.entries).toHaveLength(1);
  });

  it("does not flag a frame with a wrong field that names another session", async () => {
    await selectFollowed();
    follows[0]?.emit({ t: "human", session: "autre", text: 5, seq: 1 });
    expect(workspace.malformedEvent).toBe(false);
  });

  it("does not count an unknown type that names another session", async () => {
    await selectFollowed();
    follows[0]?.emit({ t: "future_event", seq: 1, session: "autre" });
    expect(workspace.unknownEventTypes).toEqual([]);
  });

  it("does not count a line of the stream of a session that is no longer selected", async () => {
    await selectFollowed();
    workspace.select("autre");
    follows[0]?.emit({ t: "future_event", seq: 1 });
    follows[0]?.emit([]);
    expect(workspace.unknownEventTypes).toEqual([]);
    expect(workspace.malformedEvent).toBe(false);
  });

  it("forgets the unknown types and the malformed flag when another session is opened", async () => {
    await selectFollowed();
    follows[0]?.emit({ t: "future_event", seq: 1 });
    follows[0]?.emit([]);
    expect(workspace.unknownEventTypes).toEqual(["future_event"]);
    expect(workspace.malformedEvent).toBe(true);
    workspace.select("autre");
    expect(workspace.unknownEventTypes).toEqual([]);
    expect(workspace.malformedEvent).toBe(false);
  });
});

describe("Workspace approval details and answers", () => {
  const deadlineText = "2026-12-07T10:05:00Z";

  async function listingApproval(json: string) {
    scriptedReplies.approve = replyWith(json);
    await workspace.refresh();
    workspace.select(sessionName);
    const approval = workspace.approvalFor(sessionName);
    if (approval === null) {
      throw new Error("the approval is not listed");
    }
    return approval;
  }

  it("takes the deadline and the risk an approval announces in its frames", async () => {
    const approval = await listingApproval(approvalJson);
    follows[0]?.emit({ t: "approval", value: "a1", text: deadlineText, seq: 1 });
    follows[0]?.emit({ t: "approval_risk", value: "a1", text: "high", seq: 2 });
    await settle();
    workspace.now = 1_000_000;
    workspace.daemonClock.observe(1_000_000, Date.parse(deadlineText) - 90_000, true);
    expect(workspace.approvalRemaining(approval)).toBe(90_000);
    expect(workspace.approvalRisk(approval)).toBe("high");
  });

  it("counts the wait from the moment the list was read, using the age the daemon gives", async () => {
    vi.setSystemTime(1_000_000);
    const aged = JSON.stringify([
      { id: "a1", session: sessionName, tool: "Bash", subject: "rm", age: 60_000_000_000 },
    ]);
    const approval = await listingApproval(aged);
    workspace.now = 1_000_000;
    expect(workspace.approvalRemaining(approval)).toBe(240_000);
  });

  it("reports a failed answer and keeps the approval listed", async () => {
    const approval = await listingApproval(approvalJson);
    scriptedReplies.approve = { ok: false, failure: { code: "daemon_unreachable", detail: "" } };
    await workspace.answerApproval(approval, "once");
    expect(workspace.approvalNotice).toEqual({
      id: "a1",
      notice: {
        session: sessionName,
        kind: "failed",
        failure: { code: "daemon_unreachable", detail: "" },
      },
    });
    expect(workspace.approvalFor(sessionName)).not.toBeNull();
  });

  it("resolves an answer even when the list read after it cannot be parsed", async () => {
    const approval = await listingApproval(approvalJson);
    scriptedReplies.approve = replyWith("pas du json");
    await expect(workspace.answerApproval(approval, "once")).resolves.toBeUndefined();
    expect(workspace.answeringApproval).toBeNull();
  });

  it("frees the answers when sending one throws", async () => {
    const approval = await listingApproval(approvalJson);
    daemon.runCommand.mockRejectedValueOnce(new Error("pont coupé"));
    await workspace.answerApproval(approval, "once").catch(() => undefined);
    expect(workspace.answeringApproval).toBeNull();
  });

  it("forgets the details of an approval the list no longer shows", async () => {
    await listingApproval(approvalJson);
    follows[0]?.emit({ t: "approval_risk", value: "a1", text: "low", seq: 1 });
    scriptedReplies.approve = replyWith("[]");
    await workspace.refresh();
    expect(workspace.approvalDetails).toEqual({});
  });

  it("drops the details of an answered approval, without an unknown type", async () => {
    const approval = await listingApproval(approvalJson);
    follows[0]?.emit({ t: "approval_risk", value: "a1", text: "high", seq: 1 });
    scriptedReplies.approve = replyWith("[]");
    follows[0]?.emit({ t: "approval_answered", value: "a1", text: "allow", seq: 2 });
    await settle();
    expect(workspace.approvalRisk(approval)).toBeNull();
    expect(workspace.unknownEventTypes).toEqual([]);
  });
});

describe("Workspace granted approvals today", () => {
  const grantedCalls = () => callsTo("approve", "granted").length;

  function holdGrantedRead(): (outcome: CommandOutcome) => void {
    let release!: (outcome: CommandOutcome) => void;
    scriptedReplies["approve granted"] = new Promise<CommandOutcome>((resolve) => {
      release = resolve;
    });
    return release;
  }

  async function untilGrantedCalls(count: number) {
    for (let step = 0; step < 50 && grantedCalls() < count; step += 1) {
      await settle();
    }
    expect(grantedCalls()).toBe(count);
  }

  it("reads the number of approvals granted today", async () => {
    scriptedReplies["approve granted"] = replyWith('{"granted":14}');
    await workspace.refresh();
    expect(workspace.grantedToday?.total).toBe(14);
  });

  it("keeps the count unknown when the daemon refuses the read", async () => {
    scriptedReplies["approve granted"] = refusedWith("refusé");
    await workspace.refresh();
    expect(workspace.grantedToday).toBeNull();
  });

  it("keeps the count unknown when the read fails", async () => {
    scriptedReplies["approve granted"] = unreachable;
    await workspace.refresh();
    expect(workspace.grantedToday).toBeNull();
  });

  it("reads the count at most once a minute and keeps it between reads", async () => {
    scriptedReplies["approve granted"] = replyWith('{"granted":2}');
    await workspace.refresh();
    await vi.advanceTimersByTimeAsync(5000);
    expect(grantedCalls()).toBe(1);
    expect(workspace.grantedToday?.total).toBe(2);
    await vi.advanceTimersByTimeAsync(55000);
    expect(grantedCalls()).toBe(2);
  });

  it("keeps the newest count when an older read answers last", async () => {
    const releaseOlder = holdGrantedRead();
    const older = workspace.refresh();
    await untilGrantedCalls(1);
    const releaseNewer = holdGrantedRead();
    const newer = workspace.refresh();
    await untilGrantedCalls(2);
    releaseNewer(replyWith('{"granted":2}'));
    await newer;
    releaseOlder(replyWith('{"granted":1}'));
    await older;
    expect(workspace.grantedToday?.total).toBe(2);
  });

  it("reads the count again right after an answer", async () => {
    scriptedReplies.approve = replyWith(approvalJson);
    scriptedReplies["approve granted"] = replyWith('{"granted":1}');
    await workspace.refresh();
    const approval = workspace.approvalFor(sessionName);
    if (approval === null) {
      throw new Error("the approval is not listed");
    }
    scriptedReplies.approve = replyWith("[]");
    scriptedReplies["approve granted"] = replyWith('{"granted":2}');
    await workspace.answerApproval(approval, "session");
    expect(workspace.grantedToday?.total).toBe(2);
  });
});

describe("Workspace settings of a running session", () => {
  beforeEach(async () => {
    await workspace.refresh();
    daemon.runCommand.mockClear();
  });

  it("shows the mode the daemon holds after a change, not the one asked for", async () => {
    outcomes["set-mode"] = refusedWith("mode refusé");
    outcomes["get-mode"] = replyWith("ask\n");
    await workspace.setSessionMode(sessionName, "bypass");
    expect(commandCalls("set-mode")).toHaveLength(1);
    expect(workspace.sessionModes).toEqual({ [sessionName]: "ask" });
    expect(workspace.sendNotices[sessionName]).toMatchObject({
      kind: "refused",
      reason: "mode refusé",
    });
  });

  it("lists the sessions again only once the follow is accepted", async () => {
    const telegram = {
      name: "telegram",
      title: "Telegram",
      ready: true,
      bound: true,
      follow: null,
    };
    outcomes.follow = refusedWith("passerelle éteinte");
    await workspace.follow(sessionName, telegram, "transfer");
    expect(commandCalls("follow")[0]?.[0]).toEqual(
      expect.arrayContaining([
        `--name=${sessionName}`,
        "--gateway=telegram",
        "--mode=transfer",
        "--level=all",
      ]),
    );
    expect(listCalls()).toBe(0);
    expect(workspace.sendNotices[sessionName]).toMatchObject({ reason: "passerelle éteinte" });
    outcomes.follow = accepted;
    await workspace.follow(sessionName, telegram, "transfer");
    expect(listCalls()).toBe(1);
  });
});

describe("Workspace after dispose", () => {
  function held(key: string): (outcome: CommandOutcome) => void {
    let release!: (outcome: CommandOutcome) => void;
    scriptedReplies[key] = new Promise<CommandOutcome>((resolve) => {
      release = resolve;
    });
    return release;
  }

  async function expectSilentAfter(callsBefore: number) {
    await settle();
    await vi.advanceTimersByTimeAsync(60000);
    expect(daemon.runCommand).toHaveBeenCalledTimes(callsBefore);
  }

  it("asks no checks when the status answers after dispose", async () => {
    await workspace.refresh();
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr checks"] = replyWith(checksJson("success"));
    const release = held("pr status");
    const loading = workspace.loadPullRequest(sessionName);
    await settle();
    workspace.dispose();
    release(replyWith(pullRequestStatusJson));
    await loading;
    expect(pullRequestCalls("checks")).toBe(0);
    expect(workspace.pullRequests[sessionName]).toEqual({ kind: "loading" });
  });

  it("keeps no pull request whose checks answer after dispose", async () => {
    await workspace.refresh();
    scriptedReplies["pr show"] = replyWith(pullRequestJson);
    scriptedReplies["pr status"] = replyWith(pullRequestStatusJson);
    const release = held("pr checks");
    const loading = workspace.loadPullRequest(sessionName);
    await settle();
    workspace.dispose();
    release(replyWith(checksJson("success")));
    await loading;
    expect(workspace.pullRequests[sessionName]).toEqual({ kind: "loading" });
  });

  it("keeps no pull request answered after dispose", async () => {
    await workspace.refresh();
    const release = held("pr show");
    const loading = workspace.loadPullRequest(sessionName);
    workspace.dispose();
    const callsBefore = daemon.runCommand.mock.calls.length;
    release(replyWith(pullRequestJson));
    await loading;
    expect(workspace.pullRequests[sessionName]).toEqual({ kind: "loading" });
    await expectSilentAfter(callsBefore);
  });

  it("stops polling for the daemon when dispose lands between start polls", async () => {
    up = false;
    await workspace.refresh();
    const starting = workspace.start();
    await settle();
    const listsBefore = listCalls();
    workspace.dispose();
    await vi.advanceTimersByTimeAsync(60000);
    await starting;
    expect(listCalls()).toBe(listsBefore);
  });

  it("keeps the spend read before dispose when a signal answers after it", async () => {
    scriptedReplies.usage = replyWith(usageJson(3.5));
    await workspace.refresh();
    const release = held("usage");
    const refreshing = workspace.refresh();
    await settle();
    workspace.dispose();
    release(replyWith(usageJson(7)));
    await refreshing;
    expect(workspace.spend24h).toBe(3.5);
  });

  it("does not refresh after an archive that lands after dispose", async () => {
    listed = [pausedOnCost];
    await workspace.refresh();
    workspace.select(sessionName);
    const release = held("archive");
    const stopping = workspace.stopHere();
    workspace.dispose();
    const callsBefore = daemon.runCommand.mock.calls.length;
    release(accepted);
    await stopping;
    await expectSilentAfter(callsBefore);
  });

  it("does not refresh after an approval answer that lands after dispose", async () => {
    scriptedReplies.approve = replyWith(approvalJson);
    await workspace.refresh();
    workspace.select(sessionName);
    const approval = workspace.approvalFor(sessionName);
    if (approval === null) {
      throw new Error("the approval is not listed");
    }
    const release = held("approve");
    const answering = workspace.answerApproval(approval, "once");
    workspace.dispose();
    const callsBefore = daemon.runCommand.mock.calls.length;
    release(accepted);
    await answering;
    await expectSilentAfter(callsBefore);
  });

  it("does not refresh after a raised cap that lands after dispose", async () => {
    listed = [pausedOnCost];
    await workspace.refresh();
    workspace.select(sessionName);
    const release = held("set-budget");
    const raising = workspace.raiseCostCap();
    workspace.dispose();
    const callsBefore = daemon.runCommand.mock.calls.length;
    release(accepted);
    await raising;
    await expectSilentAfter(callsBefore);
  });

  it("sends the prompt but does not refresh after a creation that lands after dispose", async () => {
    await workspace.refresh();
    const release = held("create");
    const creating = workspace.createSession({
      prompt: "fix login",
      project: "herrscher",
      base: "",
      branch: null,
      acceptsBranchName: null,
      agent: "",
      model: null,
      account: "",
      approvals: "ask",
      costCap: "",
      shared: false,
      host: "",
      worktree: "",
      gateways: [],
    });
    workspace.dispose();
    const callsBefore = daemon.runCommand.mock.calls.length;
    release(accepted);
    expect(await creating).toEqual({ kind: "created", name: "fix-login" });
    expect(sentTexts()).toEqual(["--text=fix login"]);
    await expectSilentAfter(callsBefore + 1);
    expect(workspace.selectedName).toBeNull();
  });

  it("schedules no retry when a start fails after dispose", async () => {
    up = false;
    await workspace.refresh();
    let fail!: (outcome: StartOutcome) => void;
    daemon.startDaemon.mockReturnValueOnce(
      new Promise<StartOutcome>((resolve) => {
        fail = resolve;
      }),
    );
    const starting = workspace.start();
    workspace.dispose();
    const callsBefore = daemon.runCommand.mock.calls.length;
    fail({ ok: false, failure: { code: "daemon_unreachable", detail: "" } });
    await starting;
    await expectSilentAfter(callsBefore);
  });
});

describe("Workspace when the session list cannot be read", () => {
  it("reports a session list the daemon refused as a command it could not run, with its reason", async () => {
    scriptedReplies.list = refusedWith("unknown verb");
    await workspace.refresh();
    expect(workspace.connection).toMatchObject({
      state: "offline",
      failure: { code: "command_refused", detail: "unknown verb" },
    });
  });

  it("keeps retrying a refused session list and comes back once the daemon accepts it", async () => {
    scriptedReplies.list = refusedWith("unknown verb");
    await workspace.refresh();
    await advanceTo(2000);
    expect(listCalls()).toBe(2);
    expect(workspace.connection.state).toBe("offline");
    delete scriptedReplies.list;
    await advanceTo(6000);
    expect(workspace.connection.state).toBe("online");
  });

  it("keeps a session list whose reply cannot be parsed as unreadable", async () => {
    scriptedReplies.list = replyWith("not json");
    await workspace.refresh();
    expect(workspace.connection).toMatchObject({
      state: "offline",
      failure: { code: "reply_unreadable", detail: "session list" },
    });
  });

  it("keeps a session list the daemon cannot be reached for as unreachable", async () => {
    up = false;
    await workspace.refresh();
    expect(workspace.connection).toMatchObject({
      state: "offline",
      failure: { code: "daemon_unreachable" },
    });
  });
});

describe("Workspace follow identity", () => {
  it("ignores a frame from a follow of the session on screen that has been replaced", async () => {
    await workspace.refresh();
    workspace.select(sessionName);
    const replaced = follows.at(-1);
    workspace.select("other");
    workspace.select(sessionName);
    replaced?.emit({ t: "human", who: "alice", text: "perime", seq: 1 });
    expect(JSON.stringify(workspace.transcript.entries)).not.toContain("perime");
  });

  it("ignores a frame from the follow of a session that is no longer on screen", async () => {
    await workspace.refresh();
    workspace.select(sessionName);
    const left = follows.at(-1);
    workspace.select("other");
    left?.emit({ t: "human", who: "alice", text: "perime", seq: 1 });
    expect(JSON.stringify(workspace.transcript.entries)).not.toContain("perime");
  });
});

describe("Workspace daemon health", () => {
  const healthReply = JSON.stringify({
    pid: 4242,
    version: "0.22.0",
    socket: "/run/herrscher.sock",
    checks: [
      {
        group: "gateways",
        name: "discord",
        display_name: "Discord",
        state: "ok",
        account: "",
        detail: "",
        remedy: "",
      },
      {
        group: "backends",
        name: "claude",
        display_name: "Claude",
        state: "ok",
        account: "perso",
        default: true,
        detail: "",
        remedy: "",
      },
    ],
  });

  it("keeps the snapshot, the version and the gateway checks from one health reply", async () => {
    scriptedReplies.health = replyWith(healthReply);
    await workspace.refresh();
    expect(workspace.version).toBe("0.22.0");
    expect(workspace.health.snapshot?.daemon.version).toBe("0.22.0");
    expect(workspace.health.snapshot?.checks).toHaveLength(2);
    expect(workspace.gatewayChecks).toEqual([
      { name: "discord", displayName: "Discord", state: "ok", account: "", detail: null },
    ]);
    expect(daemon.runCommand.mock.calls.filter(([argv]) => argv[0] === "health")).toHaveLength(1);
  });

  it("stores no snapshot and reports the health signal as unreadable when the version is missing", async () => {
    scriptedReplies.health = replyWith(
      JSON.stringify({
        pid: 4242,
        version: "",
        checks: [{ group: "gateways", name: "discord", display_name: "Discord", state: "ok" }],
      }),
    );
    await workspace.refresh();
    expect(workspace.health.snapshot).toBeNull();
    expect(workspace.gatewayChecks).toEqual([]);
    expect(workspace.version).toBe("");
    expect(workspace.signalFaults.health).toEqual({
      kind: "failed",
      failure: { code: "reply_unreadable", detail: "health" },
    });
  });

  it("raises the health fault when a screen's read fails, and clears it on the next good read", async () => {
    scriptedReplies.health = unreachable;
    const failed = await workspace.health.readSnapshot("fr");
    expect(failed.ok).toBe(false);
    expect(workspace.signalFaults.health).toEqual({
      kind: "failed",
      failure: { code: "daemon_unreachable", detail: "" },
    });

    scriptedReplies.health = replyWith(healthReply);
    await workspace.health.readSnapshot("fr");
    expect(workspace.signalFaults.health).toBeUndefined();
  });
});
