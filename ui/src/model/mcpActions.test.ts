import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { importServers, refusalNoticeOf, setAgentUse, setDefaultUse } from "./mcpActions";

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

describe("setAgentUse and setDefaultUse", () => {
  it("enables a server for an agent when its switch goes on", async () => {
    daemon.runCommand.mockResolvedValue(imported);
    await setAgentUse("fs", "claude", true, "fr");
    expect(daemon.runCommand).toHaveBeenCalledWith(
      ["mcp", "enable", "--name=fs", "--agent=claude"],
      "fr",
    );
  });

  it("disables a server for sessions without agent when its switch goes off", async () => {
    daemon.runCommand.mockResolvedValue(imported);
    await setDefaultUse("fs", false, "fr");
    expect(daemon.runCommand).toHaveBeenCalledWith(
      ["mcp", "disable", "--name=fs", "--default"],
      "fr",
    );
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
