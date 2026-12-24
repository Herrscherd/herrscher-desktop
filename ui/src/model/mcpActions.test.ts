import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { argvOf } from "../verbs/argv";
import {
  addRemoteServer,
  addStdioServer,
  connectServer,
  importServers,
  refusalNoticeOf,
  setAgentUse,
  setDefaultUse,
  setToolRule,
  toggleCall,
} from "./mcpActions";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));
const registry = vi.hoisted(() => ({ loadMCPRegistry: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));
vi.mock("./mcp", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./mcp")>()),
  ...registry,
}));

const imported: CommandOutcome = {
  ok: true,
  reply: { kind: "done", text: "2 serveurs MCP importés", notice: null, output: null },
};

beforeEach(() => {
  daemon.runCommand.mockReset();
  registry.loadMCPRegistry.mockReset();
});

type Send = () => Promise<unknown>;

const sends: [string, Send, string[]][] = [
  [
    "adds a stdio server with its command and arguments",
    () => addStdioServer({ name: "fs", command: "npx", args: '["-y","fs"]' }, "fr"),
    ["mcp", "add", "--name=fs", "--command=npx", '--args=["-y","fs"]'],
  ],
  [
    "leaves --args out when none are typed",
    () => addStdioServer({ name: "fs", command: "npx", args: "  " }, "fr"),
    ["mcp", "add", "--name=fs", "--command=npx"],
  ],
  [
    "adds a remote server from its url",
    () => addRemoteServer({ name: "docs", url: "https://docs.example/mcp" }, "fr"),
    ["mcp", "add", "--name=docs", "--url=https://docs.example/mcp"],
  ],
  [
    "imports a file without trusting it when it is tracked",
    () => importServers("/home/shan/.mcp.json", false, "fr"),
    ["mcp", "import", "--from=/home/shan/.mcp.json"],
  ],
  [
    "imports a tracked file with the trust flag once the user confirms it",
    () => importServers("/home/shan/.mcp.json", true, "fr"),
    ["mcp", "import", "--from=/home/shan/.mcp.json", "--trust-tracked"],
  ],
  [
    "connects a remote server",
    () => connectServer("docs", "fr"),
    ["mcp", "connect", "--name=docs"],
  ],
  [
    "sets a tool rule with its three words",
    () => setToolRule("fs", "write", "ask", "fr"),
    ["mcp", "rule", "--name=fs", "--tool=write", "--rule=ask"],
  ],
  [
    "enables a server for an agent when its switch goes on",
    () => setAgentUse("fs", "claude", true, "fr"),
    ["mcp", "enable", "--name=fs", "--agent=claude"],
  ],
  [
    "disables a server for an agent when its switch goes off",
    () => setAgentUse("fs", "claude", false, "fr"),
    ["mcp", "disable", "--name=fs", "--agent=claude"],
  ],
  [
    "enables a server for sessions without agent with the default flag",
    () => setDefaultUse("fs", true, "fr"),
    ["mcp", "enable", "--name=fs", "--default"],
  ],
  [
    "disables a server for sessions without agent with the default flag",
    () => setDefaultUse("fs", false, "fr"),
    ["mcp", "disable", "--name=fs", "--default"],
  ],
];

describe("argv émis par les appels MCP du modèle", () => {
  beforeEach(() => {
    daemon.runCommand.mockResolvedValue(imported);
    registry.loadMCPRegistry.mockResolvedValue({ ok: true, items: [] });
  });

  it.each(sends)("%s", async (_label, send, expected) => {
    await send();
    expect(daemon.runCommand).toHaveBeenCalledWith(expected, "fr");
  });
});

describe("argv de la portée d'un serveur MCP", () => {
  it.each([
    [
      "disables everywhere when no scope is chosen",
      true,
      { agent: "", defaults: false },
      ["mcp", "disable", "--name=fs"],
    ],
    [
      "enables for one agent alone",
      false,
      { agent: "claude", defaults: false },
      ["mcp", "enable", "--name=fs", "--agent=claude"],
    ],
    [
      "enables for the sessions without agent with the default flag alone",
      false,
      { agent: "", defaults: true },
      ["mcp", "enable", "--name=fs", "--default"],
    ],
    [
      "sends the agent alone when an agent and the default set are both chosen",
      true,
      { agent: "claude", defaults: true },
      ["mcp", "disable", "--name=fs", "--agent=claude"],
    ],
  ])("%s", (_label, disabled, scope, expected) => {
    const call = toggleCall("fs", disabled, scope);
    expect(argvOf(call.verb, call.input)).toEqual(expected);
  });
});

describe("refusalNoticeOf", () => {
  it("reads the notice of a refused reply", () => {
    const outcome: CommandOutcome = {
      ok: true,
      reply: {
        kind: "refused",
        reason: "tracked",
        notice: '{"code":129,"args":[{"kind":1,"name":"From","value":"x"}]}',
      },
    };
    expect(refusalNoticeOf(outcome)?.code).toBe(129);
  });

  it("gives no notice for a refused reply without one", () => {
    expect(
      refusalNoticeOf({ ok: true, reply: { kind: "refused", reason: "x", notice: null } }),
    ).toBeNull();
  });

  it("gives no notice for a done reply", () => {
    expect(refusalNoticeOf(imported)).toBeNull();
  });

  it("gives no notice when the command never reached the daemon", () => {
    expect(
      refusalNoticeOf({ ok: false, failure: { code: "daemon_unreachable", detail: "" } }),
    ).toBeNull();
  });
});

describe("importServers", () => {
  it("returns how many servers the registry gained", async () => {
    registry.loadMCPRegistry
      .mockResolvedValueOnce({ ok: true, items: ["filesystem"] })
      .mockResolvedValueOnce({ ok: true, items: ["filesystem", "linear", "sentry"] });
    daemon.runCommand.mockResolvedValue(imported);
    await expect(importServers("/home/shan/.mcp.json", false, "fr")).resolves.toEqual({
      failure: null,
      notice: null,
      count: 2,
    });
  });

  it("gives the failure and no count when the import is refused", async () => {
    registry.loadMCPRegistry.mockResolvedValue({ ok: true, items: [] });
    daemon.runCommand.mockResolvedValue({
      ok: true,
      reply: { kind: "refused", reason: "fichier suivi", notice: null },
    });
    await expect(importServers("/repo/.mcp.json", false, "fr")).resolves.toEqual({
      failure: { code: "command_refused", detail: "fichier suivi" },
      notice: null,
      count: null,
    });
  });

  it("carries the notice of a tracked file refusal with its failure", async () => {
    registry.loadMCPRegistry.mockResolvedValue({ ok: true, items: [] });
    const notice = '{"code":129,"args":[{"kind":1,"name":"From","value":"/repo/.mcp.json"}]}';
    daemon.runCommand.mockResolvedValue({
      ok: true,
      reply: { kind: "refused", reason: "tracked", notice },
    });
    await expect(importServers("/repo/.mcp.json", false, "fr")).resolves.toEqual({
      failure: { code: "command_refused", detail: "tracked" },
      notice: {
        code: 129,
        args: [{ name: "From", value: "/repo/.mcp.json" }],
      },
      count: null,
    });
  });

  it("returns zero when the import adds no server to the registry", async () => {
    registry.loadMCPRegistry
      .mockResolvedValueOnce({ ok: true, items: ["filesystem"] })
      .mockResolvedValueOnce({ ok: true, items: ["filesystem"] });
    daemon.runCommand.mockResolvedValue(imported);
    await expect(importServers("/home/shan/.mcp.json", false, "fr")).resolves.toEqual({
      failure: null,
      notice: null,
      count: 0,
    });
  });

  it("gives no count when the registry cannot be read after the import", async () => {
    registry.loadMCPRegistry
      .mockResolvedValueOnce({ ok: true, items: [] })
      .mockResolvedValueOnce({ ok: false, failure: { code: "daemon_unreachable", detail: "" } });
    daemon.runCommand.mockResolvedValue(imported);
    await expect(importServers("/home/shan/.mcp.json", false, "fr")).resolves.toEqual({
      failure: null,
      notice: null,
      count: null,
    });
  });
});
