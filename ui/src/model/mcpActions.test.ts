import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { argvOf } from "../verbs/argv";
import { argvOfCall } from "../verbs/call";
import {
  addRemoteCall,
  addRemoteServer,
  addStdioCall,
  addStdioServer,
  agentUseCall,
  connectCall,
  connectServer,
  defaultUseCall,
  importCall,
  importServers,
  type MCPScope,
  refusalNoticeOf,
  restartServer,
  ruleCall,
  setAgentUse,
  setDefaultUse,
  setSessionUse,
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
    () => importServers("/srv/mcp/servers.json", false, "fr"),
    ["mcp", "import", "--from=/srv/mcp/servers.json"],
  ],
  [
    "imports a tracked file with the trust flag once the user confirms it",
    () => importServers("/srv/mcp/servers.json", true, "fr"),
    ["mcp", "import", "--from=/srv/mcp/servers.json", "--trust-tracked"],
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
  [
    "restarts a server by its name alone",
    () => restartServer("fs", "fr"),
    ["mcp", "restart", "--name=fs"],
  ],
  [
    "cuts a server for one session when its switch goes off",
    () => setSessionUse("fs", "hr-286", false, "fr"),
    ["mcp", "disable", "--name=fs", "--session=hr-286"],
  ],
  [
    "gives a server back to one session when its switch goes on",
    () => setSessionUse("fs", "hr-286", true, "fr"),
    ["mcp", "enable", "--name=fs", "--session=hr-286"],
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
      { kind: "everywhere" },
      ["mcp", "disable", "--name=fs"],
    ],
    [
      "enables for one agent alone",
      false,
      { kind: "agent", agent: "claude" },
      ["mcp", "enable", "--name=fs", "--agent=claude"],
    ],
    [
      "enables for the sessions without agent with the default flag alone",
      false,
      { kind: "defaults" },
      ["mcp", "enable", "--name=fs", "--default"],
    ],
  ] satisfies [string, boolean, MCPScope, string[]][])(
    "%s",
    (_label, disabled, scope, expected) => {
      const call = toggleCall("fs", disabled, scope);
      expect(argvOf(call.verb, call.input)).toEqual(expected);
    },
  );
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
    await expect(importServers("/srv/mcp/servers.json", false, "fr")).resolves.toEqual({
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
    await expect(importServers("/srv/mcp/servers.json", false, "fr")).resolves.toEqual({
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
    await expect(importServers("/srv/mcp/servers.json", false, "fr")).resolves.toEqual({
      failure: null,
      notice: null,
      count: null,
    });
  });
});

describe("argv", () => {
  const everywhere = { kind: "everywhere" } as const;
  const addStdioArgv = (...args: Parameters<typeof addStdioCall>) =>
    argvOfCall(addStdioCall(...args));
  const addRemoteArgv = (...args: Parameters<typeof addRemoteCall>) =>
    argvOfCall(addRemoteCall(...args));
  const importArgv = (...args: Parameters<typeof importCall>) => argvOfCall(importCall(...args));
  const connectArgv = (...args: Parameters<typeof connectCall>) => argvOfCall(connectCall(...args));
  const ruleArgv = (...args: Parameters<typeof ruleCall>) => argvOfCall(ruleCall(...args));
  const toggleArgv = (...args: Parameters<typeof toggleCall>) => argvOfCall(toggleCall(...args));
  const agentUseArgv = (...args: Parameters<typeof agentUseCall>) =>
    argvOfCall(agentUseCall(...args));
  const defaultUseArgv = (...args: Parameters<typeof defaultUseCall>) =>
    argvOfCall(defaultUseCall(...args));

  it("adds the trust flag when the user confirms a tracked file", () => {
    expect(importArgv("/srv/mcp/servers.json", true)).toEqual([
      "mcp",
      "import",
      "--from=/srv/mcp/servers.json",
      "--trust-tracked",
    ]);
  });

  it("builds the connect of a remote server", () => {
    expect(connectArgv("docs")).toEqual(["mcp", "connect", "--name=docs"]);
  });

  it("builds the import from the chosen file without trusting a tracked file", () => {
    expect(importArgv("/srv/mcp/servers.json", false)).toEqual([
      "mcp",
      "import",
      "--from=/srv/mcp/servers.json",
    ]);
  });

  it("builds the remote add from its url", () => {
    expect(addRemoteArgv({ name: "docs", url: "https://docs.example/mcp" })).toEqual([
      "mcp",
      "add",
      "--name=docs",
      "--url=https://docs.example/mcp",
    ]);
  });

  it("builds the stdio add with the command and its arguments", () => {
    expect(addStdioArgv({ name: "fs", command: "npx", args: '["-y","fs"]' })).toEqual([
      "mcp",
      "add",
      "--name=fs",
      "--command=npx",
      '--args=["-y","fs"]',
    ]);
  });

  it("builds the tool rule with its three words", () => {
    expect(ruleArgv("fs", "write", "ask")).toEqual([
      "mcp",
      "rule",
      "--name=fs",
      "--tool=write",
      "--rule=ask",
    ]);
  });

  it("disables a server everywhere when no scope is chosen", () => {
    expect(toggleArgv("fs", true, everywhere)).toEqual(["mcp", "disable", "--name=fs"]);
  });

  it("disables a server for an agent when its switch goes off", () => {
    expect(agentUseArgv("fs", false, "claude")).toEqual([
      "mcp",
      "disable",
      "--name=fs",
      "--agent=claude",
    ]);
  });

  it("disables a server for sessions without agent when its switch goes off", () => {
    expect(defaultUseArgv("fs", false)).toEqual(["mcp", "disable", "--name=fs", "--default"]);
  });

  it("enables a server for an agent when its switch goes on", () => {
    expect(agentUseArgv("fs", true, "claude")).toEqual([
      "mcp",
      "enable",
      "--name=fs",
      "--agent=claude",
    ]);
  });

  it("enables a server for one agent alone", () => {
    expect(toggleArgv("fs", false, { kind: "agent", agent: "claude" })).toEqual([
      "mcp",
      "enable",
      "--name=fs",
      "--agent=claude",
    ]);
  });

  it("enables a server for sessions without agent when its switch goes on", () => {
    expect(defaultUseArgv("fs", true)).toEqual(["mcp", "enable", "--name=fs", "--default"]);
  });

  it("enables a server for the sessions without an agent with the default flag alone", () => {
    expect(toggleArgv("fs", false, { kind: "defaults" })).toEqual([
      "mcp",
      "enable",
      "--name=fs",
      "--default",
    ]);
  });

  it("leaves the arguments out when none are typed", () => {
    expect(addStdioArgv({ name: "fs", command: "npx", args: "  " })).toEqual([
      "mcp",
      "add",
      "--name=fs",
      "--command=npx",
    ]);
  });
});
