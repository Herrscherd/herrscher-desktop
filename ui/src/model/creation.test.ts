import { beforeEach, describe, expect, it, vi } from "vitest";
import { agentOption } from "../../test/agents";
import type { CommandOutcome } from "../daemon";
import { loadAgents, loadConnectionJournal, loadModels, loadScopedApprovalRules } from "./creation";
import { modelOption } from "./modelOption.testing";
import { journalReadWidth } from "./privacy";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const done = (text: string): CommandOutcome => ({
  ok: true,
  reply: { kind: "done", text, notice: null, output: null },
});

beforeEach(() => {
  daemon.runCommand.mockReset();
});

describe("loadModels", () => {
  it("asks the daemon for the model list as JSON", async () => {
    daemon.runCommand.mockResolvedValue(
      done(JSON.stringify({ models: [{ id: "opus", vendor: "anthropic" }] })),
    );
    const listing = await loadModels("fr");
    expect(daemon.runCommand).toHaveBeenCalledWith(["models", "list", "--json"], "fr");
    expect(listing).toEqual({
      ok: true,
      items: [modelOption({ id: "opus", vendor: "anthropic" })],
    });
  });

  it("reports a refused reply as a command the daemon refused", async () => {
    daemon.runCommand.mockResolvedValue({
      ok: true,
      reply: { kind: "refused", reason: "no models", notice: null },
    });
    expect(await loadModels("en")).toEqual({
      ok: false,
      failure: { code: "command_refused", detail: "no models" },
    });
  });

  it("reports an unreadable reply with the source named", async () => {
    daemon.runCommand.mockResolvedValue(done("oops"));
    expect(await loadModels("en")).toEqual({
      ok: false,
      failure: { code: "reply_unreadable", detail: "models list" },
    });
  });

  it("passes a transport failure through", async () => {
    const failure = { code: "daemon_unreachable", detail: "" } as const;
    daemon.runCommand.mockResolvedValue({ ok: false, failure });
    expect(await loadModels("en")).toEqual({ ok: false, failure });
  });
});

describe("loadAgents", () => {
  it("asks the daemon for the agent list as JSON", async () => {
    daemon.runCommand.mockResolvedValue(done(JSON.stringify([{ name: "reviewer" }])));
    const listing = await loadAgents("en");
    expect(daemon.runCommand).toHaveBeenCalledWith(["agent", "list", "--json"], "en");
    expect(listing).toEqual({
      ok: true,
      items: [agentOption()],
    });
  });

  it("reports an unreadable reply with the source named", async () => {
    daemon.runCommand.mockResolvedValue(done("{}"));
    expect(await loadAgents("en")).toEqual({
      ok: false,
      failure: { code: "reply_unreadable", detail: "agent list" },
    });
  });
});

describe("loadConnectionJournal", () => {
  const refused = {
    ok: true,
    reply: { kind: "refused", reason: "le droit de gérer manque", notice: null },
  } as const;
  const connections = done(JSON.stringify([{ id: "claude-perso" }, { id: "codex-travail" }]));

  it("keeps the calls of the connections the operator can read and counts the others", async () => {
    daemon.runCommand.mockImplementation(async (argv: string[]) => {
      if (argv[0] === "connection" && argv[1] === "list") {
        return connections;
      }
      if (argv.includes("--ref=claude-perso")) {
        return done(
          JSON.stringify([
            {
              time: "2026-12-13T14:02:00Z",
              connection: "claude-perso",
              person: "alex",
              session: "protocol-schema",
            },
          ]),
        );
      }
      return refused;
    });
    expect(await loadConnectionJournal("fr")).toEqual({
      ok: true,
      value: {
        calls: [
          {
            time: Date.parse("2026-12-13T14:02:00Z"),
            connection: "claude-perso",
            person: "alex",
            session: "protocol-schema",
          },
        ],
        denied: 1,
        unreadable: 0,
      },
    });
  });

  it("counts a connection whose log cannot be read for another reason as unreadable, not denied", async () => {
    const unreadableReply = {
      ok: false,
      failure: { code: "reply_unreadable", detail: "connection log" },
    } as const;
    const unreachable = { ok: false, failure: { code: "daemon_unreachable", detail: "" } } as const;
    daemon.runCommand.mockImplementation(async (argv: string[]) => {
      if (argv[0] === "connection" && argv[1] === "list") {
        return connections;
      }
      return argv[2] === "claude-perso" ? unreadableReply : unreachable;
    });
    expect(await loadConnectionJournal("en")).toEqual({
      ok: true,
      value: { calls: [], denied: 0, unreadable: 2 },
    });
  });

  it("reads the connections with a bounded number of calls in flight", async () => {
    const ids = Array.from({ length: 10 }, (_, index) => ({ id: `connection-${index}` }));
    let inFlight = 0;
    let peak = 0;
    daemon.runCommand.mockImplementation(async (argv: string[]) => {
      if (argv[1] === "list") {
        return done(JSON.stringify(ids));
      }
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 0));
      inFlight -= 1;
      return done("[]");
    });
    expect(await loadConnectionJournal("en")).toEqual({
      ok: true,
      value: { calls: [], denied: 0, unreadable: 0 },
    });
    expect(peak).toBe(journalReadWidth);
  });

  it("reports the connection list failure as the whole journal failure", async () => {
    const failure = { code: "daemon_unreachable", detail: "" } as const;
    daemon.runCommand.mockResolvedValue({ ok: false, failure });
    expect(await loadConnectionJournal("en")).toEqual({ ok: false, failure });
  });
});

const sessionRow = (name: string) => ({
  id: name,
  incarnation: "i1",
  name,
  agent: "claude",
  project: "herrscher",
  repo: "herrscher",
  status: "running",
  worktree: "",
  gateways: [],
  host: "",
  branch: "",
  account: "",
  resumable: true,
});

describe("loadScopedApprovalRules", () => {
  it("trie les règles chargées par décision : autorisées, demandées, refusées, à ordre reçu égal", async () => {
    const record = (rule: string) => ({ rule, origin: "manual", date: "2026-11-20" });
    const globalRules = [
      record("deny Bash(git push --force origin master)"),
      record("ask Bash(git push *)"),
      record("allow Bash(go test ./...)"),
      record("deny Bash(rm -rf ~ /)"),
      record("allow Bash(scripts/check.sh)"),
    ];
    daemon.runCommand.mockImplementation(async (argv: string[]) =>
      done(JSON.stringify(argv[0] === "approve" ? globalRules : [])),
    );
    const loaded = await loadScopedApprovalRules("fr");
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) {
      return;
    }
    expect(loaded.value.rules.map((entry) => entry.rule.pattern)).toEqual([
      "go test ./...",
      "scripts/check.sh",
      "git push *",
      "git push --force origin master",
      "rm -rf ~ /",
    ]);
  });
  it("reports each session row the list drops as an unreadable entry", async () => {
    const rows = [sessionRow("kept"), { name: "broken" }, { name: "also broken" }];
    daemon.runCommand.mockImplementation(async (argv: string[]) => {
      if (argv[0] === "session") {
        return done(JSON.stringify(rows));
      }
      return done(JSON.stringify([]));
    });
    const reading = await loadScopedApprovalRules("en");
    expect(reading.ok).toBe(true);
    if (!reading.ok) {
      return;
    }
    expect(reading.value.unreadable.map((entry) => entry.failure.code)).toEqual([
      "session_row_dropped",
      "session_row_dropped",
    ]);
  });
  it("reports no unreadable entry when every session row is valid", async () => {
    daemon.runCommand.mockImplementation(async (argv: string[]) =>
      done(JSON.stringify(argv[0] === "session" ? [sessionRow("kept")] : [])),
    );
    const reading = await loadScopedApprovalRules("en");
    expect(reading.ok && reading.value.unreadable).toEqual([]);
  });
  it("reads the rules of open sessions four at a time", async () => {
    const sessions = Array.from({ length: 9 }, (_, index) => ({
      id: `s${index}`,
      incarnation: "i1",
      name: `s${index}`,
      agent: "claude",
      project: "herrscher",
      repo: "herrscher",
      status: "running",
      worktree: "",
      gateways: [],
      host: "",
      branch: "",
      account: "",
      resumable: true,
    }));
    let inFlight = 0;
    let peak = 0;
    daemon.runCommand.mockImplementation(async (argv: string[]) => {
      if (argv[0] === "session") {
        return done(JSON.stringify(sessions));
      }
      if (argv[0] === "approve" && argv[2]?.startsWith("--session=")) {
        inFlight += 1;
        peak = Math.max(peak, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 5));
        inFlight -= 1;
        return done(JSON.stringify([]));
      }
      return done(JSON.stringify([]));
    });
    const reading = await loadScopedApprovalRules("en");
    expect(reading.ok).toBe(true);
    expect(peak).toBe(4);
    expect(daemon.runCommand).toHaveBeenCalledTimes(2 + sessions.length);
  });
});
