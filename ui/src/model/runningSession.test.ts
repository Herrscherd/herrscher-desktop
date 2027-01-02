import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { Workspace } from "./workspace.svelte";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn(), followEvents: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const session = "hr-286";
const row = {
  id: session,
  incarnation: "i1",
  name: session,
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

const subject = "Bash(go test ./...)";
const rule = { rule: `allow ${subject}`, origin: "session", date: "2026-12-16T14:08:00Z" };

function verb(path: string[], ...params: string[]) {
  return {
    path,
    help: "",
    params: params.map((Name) => ({ Name, Help: "", Required: false, ValueRequired: true })),
  };
}

const verbs = [
  verb(["session", "send"], "name", "text", "now"),
  verb(["queue", "now"], "name", "id"),
];

let replies: Record<string, unknown>;
let refusedCommands: string[];
let emit: (event: object) => void;
let workspace: Workspace;

function answerTo(argv: string[]): CommandOutcome {
  const command = argv.slice(0, 2).join(" ");
  if (refusedCommands.includes(command)) {
    return { ok: true, reply: { kind: "refused", reason: "déjà partie", notice: null } };
  }
  const reply = replies[command];
  const text = reply === undefined ? "" : JSON.stringify(reply);
  return { ok: true, reply: { kind: "done", text, notice: null, output: null } };
}

function sent(...command: string[]): string[][] {
  return daemon.runCommand.mock.calls
    .map(([argv]) => argv as string[])
    .filter((argv) => command.every((word, index) => argv[index] === word));
}

async function settle() {
  await vi.advanceTimersByTimeAsync(0);
}

async function openRunningSession() {
  await workspace.refresh();
  workspace.select(session);
  emit({ t: "human", who: "alice", text: "vas-y", seq: 1 });
  await settle();
}

function onlyLine() {
  const [line] = workspace.waitingLines;
  if (line === undefined) {
    throw new Error("no waiting line");
  }
  return line;
}

beforeEach(() => {
  vi.useFakeTimers({ now: 0 });
  refusedCommands = [];
  replies = {
    "session list": [row],
    "queue list": [{ id: "q1", preview: "ajoute un test", text: "ajoute un test", attachments: 0 }],
    "approve rules": [rule],
    "approve list": [],
    "commands --json": verbs,
  };
  daemon.runCommand.mockReset().mockImplementation(async (argv: string[]) => answerTo(argv));
  daemon.followEvents
    .mockReset()
    .mockImplementation((cursor: object | null, onEvent: (line: string) => void) => {
      if (cursor !== null) {
        emit = (event) => onEvent(JSON.stringify(event));
      }
      return { ended: new Promise(() => undefined), stop: async () => true };
    });
  workspace = new Workspace("fr", () => 0);
});

afterEach(() => {
  workspace.dispose();
  vi.useRealTimers();
});

describe("a message waiting behind the running turn", () => {
  it("returns to the composer above the draft already written, once the daemon let it go", async () => {
    await openRunningSession();
    workspace.draft = "mon brouillon";
    replies["queue list"] = [];
    await workspace.editWaiting(onlyLine());
    expect(sent("queue", "drop")).toEqual([["queue", "drop", `--name=${session}`, "--id=q1"]]);
    expect(workspace.draft).toBe("ajoute un test\nmon brouillon");
    expect(workspace.waitingLines).toEqual([]);
  });

  it("stays in the queue and out of the composer when the daemon refuses to let it go", async () => {
    refusedCommands = ["queue drop"];
    await openRunningSession();
    await workspace.editWaiting(onlyLine());
    expect(workspace.draft).toBe("");
    expect(workspace.waitingLines).toHaveLength(1);
    expect(workspace.sendNoticeFor(session)).toMatchObject({
      about: "editWaiting",
      reason: "déjà partie",
    });
  });

  it("goes right away on request, and a refusal leaves it waiting", async () => {
    await openRunningSession();
    refusedCommands = ["queue now"];
    await workspace.sendWaitingNow(onlyLine());
    expect(workspace.waitingLines).toHaveLength(1);
    expect(workspace.sendNoticeFor(session)?.about).toBe("sendWaitingNow");
    refusedCommands = [];
    replies["queue list"] = [];
    await workspace.sendWaitingNow(onlyLine());
    expect(sent("queue", "now").at(-1)).toEqual(["queue", "now", `--name=${session}`, "--id=q1"]);
    expect(workspace.waitingLines).toEqual([]);
    expect(workspace.sendNoticeFor(session)).toBeNull();
  });

  it("is left alone while the daemon is away", async () => {
    await openRunningSession();
    const line = onlyLine();
    daemon.runCommand.mockResolvedValue({
      ok: false,
      failure: { code: "daemon_unreachable", detail: "" },
    });
    await workspace.refresh();
    expect(workspace.online).toBe(false);
    await workspace.editWaiting(line);
    await workspace.sendWaitingNow(line);
    await workspace.revokeGrant(subject);
    expect(sent("queue", "drop")).toEqual([]);
    expect(sent("queue", "now")).toEqual([]);
    expect(sent("approve", "rule")).toEqual([]);
  });

  it("follows the queue the daemon announces", async () => {
    await openRunningSession();
    replies["queue list"] = [];
    emit({ t: "queue", value: "q1", queue: { op: "taken" }, seq: 2 });
    await settle();
    expect(workspace.waitingLines).toEqual([]);
  });
});

describe("a message sent before the waiting ones", () => {
  it("carries the daemon option while a turn runs, and does not without one", async () => {
    await openRunningSession();
    await workspace.sendNow("tout de suite");
    expect(sent("session", "send").at(-1)).toContain("--now=true");
    emit({ t: "reply", done: true, seq: 2 });
    await workspace.sendNow("normal");
    expect(sent("session", "send").at(-1)).not.toContain("--now=true");
  });
});

describe("an authorization granted for the session", () => {
  function answers(answer: string) {
    emit({ t: "approval_subject", value: "a1", text: subject, seq: 2 });
    emit({ t: "approval_answered", value: "a1", text: answer, seq: 3 });
  }

  it("is revoked by removing its rule, then is no longer revocable", async () => {
    await openRunningSession();
    answers("always");
    await settle();
    expect(workspace.grants.isRevocable(subject)).toBe(true);
    replies["approve rules"] = [];
    await workspace.revokeGrant(subject);
    expect(sent("approve", "rule")).toEqual([
      ["approve", "rule", `--rm=allow ${subject}`, `--session=${session}`],
    ]);
    expect(workspace.grants.isRevocable(subject)).toBe(false);
  });

  it("stays revocable, and says why, when the daemon refuses", async () => {
    refusedCommands = ["approve rule"];
    await openRunningSession();
    await workspace.revokeGrant(subject);
    expect(workspace.grants.isRevocable(subject)).toBe(true);
    expect(workspace.sendNoticeFor(session)?.about).toBe("revoke");
  });

  it("is not revocable when the rule is not one of the session", async () => {
    replies["approve rules"] = [{ ...rule, origin: "config" }];
    await openRunningSession();
    await workspace.revokeGrant(subject);
    expect(workspace.grants.isRevocable(subject)).toBe(false);
    expect(sent("approve", "rule")).toEqual([]);
  });
});
