import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { argvOf } from "../verbs/argv";
import {
  accountFallbackKey,
  accountFallbackReadVerb,
  accountFallbackWriteVerb,
} from "./accountFallback";
import {
  addRemoteArgv,
  addStdioArgv,
  agentUseArgv,
  connectArgv,
  defaultUseArgv,
  importArgv,
  importServers,
  refusalNoticeOf,
  ruleArgv,
  toggleArgv,
} from "./mcpActions";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));
const registry = vi.hoisted(() => ({ loadMCPRegistry: vi.fn() }));

vi.mock("../daemon", async (original) => ({
  ...(await original<typeof import("../daemon")>()),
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

const everywhere = { agent: "", defaults: false };

describe("MCP action argv", () => {
  it("builds the stdio add with the command and its arguments", () => {
    expect(addStdioArgv({ name: "fs", command: "npx", args: '["-y","fs"]' })).toEqual([
      "mcp",
      "add",
      "--name=fs",
      "--command=npx",
      '--args=["-y","fs"]',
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

  it("builds the remote add from its url", () => {
    expect(addRemoteArgv({ name: "docs", url: "https://docs.example/mcp" })).toEqual([
      "mcp",
      "add",
      "--name=docs",
      "--url=https://docs.example/mcp",
    ]);
  });

  it("builds the import from the chosen file without trusting a tracked file", () => {
    expect(importArgv("/home/shan/.mcp.json", false)).toEqual([
      "mcp",
      "import",
      "--from=/home/shan/.mcp.json",
    ]);
  });

  it("adds the trust flag when the user confirms a tracked file", () => {
    expect(importArgv("/home/shan/.mcp.json", true)).toEqual([
      "mcp",
      "import",
      "--from=/home/shan/.mcp.json",
      "--trust-tracked",
    ]);
  });

  it("reads the account fallback key", () => {
    expect(argvOf(accountFallbackReadVerb, { key: accountFallbackKey })).toEqual([
      "config",
      "get",
      "--key=accounts.fallback",
    ]);
  });

  it("turns the account fallback on or off with config set", () => {
    expect(argvOf(accountFallbackWriteVerb, { key: accountFallbackKey, value: "true" })).toEqual([
      "config",
      "set",
      "--key=accounts.fallback",
      "--value=true",
    ]);
    expect(argvOf(accountFallbackWriteVerb, { key: accountFallbackKey, value: "false" })).toEqual([
      "config",
      "set",
      "--key=accounts.fallback",
      "--value=false",
    ]);
  });

  it("builds the connect of a remote server", () => {
    expect(connectArgv("docs")).toEqual(["mcp", "connect", "--name=docs"]);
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

  it("enables a server for one agent alone", () => {
    expect(toggleArgv("fs", false, { agent: "claude", defaults: false })).toEqual([
      "mcp",
      "enable",
      "--name=fs",
      "--agent=claude",
    ]);
  });

  it("enables a server for the sessions without an agent with the default flag alone", () => {
    expect(toggleArgv("fs", false, { agent: "", defaults: true })).toEqual([
      "mcp",
      "enable",
      "--name=fs",
      "--default",
    ]);
  });

  it("sends the agent alone when an agent and the default set are both chosen", () => {
    expect(toggleArgv("fs", true, { agent: "claude", defaults: true })).toEqual([
      "mcp",
      "disable",
      "--name=fs",
      "--agent=claude",
    ]);
  });
});

describe("agentUseArgv", () => {
  it("enables a server for an agent when its switch goes on", () => {
    expect(agentUseArgv("fs", true, "claude")).toEqual([
      "mcp",
      "enable",
      "--name=fs",
      "--agent=claude",
    ]);
  });

  it("disables a server for an agent when its switch goes off", () => {
    expect(agentUseArgv("fs", false, "claude")).toEqual([
      "mcp",
      "disable",
      "--name=fs",
      "--agent=claude",
    ]);
  });
});

describe("defaultUseArgv", () => {
  it("enables a server for sessions without agent when its switch goes on", () => {
    expect(defaultUseArgv("fs", true)).toEqual(["mcp", "enable", "--name=fs", "--default"]);
  });

  it("disables a server for sessions without agent when its switch goes off", () => {
    expect(defaultUseArgv("fs", false)).toEqual(["mcp", "disable", "--name=fs", "--default"]);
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
    expect(daemon.runCommand).toHaveBeenCalledWith(
      ["mcp", "import", "--from=/home/shan/.mcp.json"],
      "fr",
    );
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
