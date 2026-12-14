import { describe, expect, it } from "vitest";
import { fallbackReadArgv, fallbackWriteArgv } from "./accountFallback";
import {
  addRemoteArgv,
  addStdioArgv,
  connectArgv,
  importArgv,
  ruleArgv,
  toggleArgv,
} from "./mcpActions";

const everywhere = { agent: "", session: "", defaults: false };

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
    expect(fallbackReadArgv()).toEqual(["config", "get", "--key=accounts.fallback"]);
  });

  it("turns the account fallback on or off with config set", () => {
    expect(fallbackWriteArgv(true)).toEqual([
      "config",
      "set",
      "--key=accounts.fallback",
      "--value=true",
    ]);
    expect(fallbackWriteArgv(false)).toEqual([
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

  it("enables a server for one agent and one session with the default flag", () => {
    expect(toggleArgv("fs", false, { agent: "claude", session: "s1", defaults: true })).toEqual([
      "mcp",
      "enable",
      "--name=fs",
      "--agent=claude",
      "--session=s1",
      "--default",
    ]);
  });
});
