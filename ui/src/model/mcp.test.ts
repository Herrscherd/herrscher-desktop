import { describe, expect, it } from "vitest";
import {
  formatCount,
  parseMCPRegistry,
  parseMCPServers,
  parseSelfToolsCheck,
  serverNote,
} from "./mcp";

const selfToolsCheck =
  '{"group":"core","name":"self-tools","state":"ok","self_tools":{"enabled":true,"exposure":"core","tools":12,"schema_bytes":14200}}';

function health(...checks: string[]): string {
  return `{"pid":1128,"checks":[${checks.join(",")}]}`;
}

describe("parseSelfToolsCheck", () => {
  it("reads the built-in server of the core group", () => {
    expect(parseSelfToolsCheck(health(selfToolsCheck))).toEqual({
      kind: "present",
      facts: { enabled: true, exposure: "core", tools: 12, schemaBytes: 14200 },
    });
  });

  it("reports the server absent when the daemon sends no self-tools check", () => {
    expect(parseSelfToolsCheck(health('{"group":"core","name":"daemon","state":"ok"}'))).toEqual({
      kind: "absent",
    });
  });

  it("reports the server absent when the check carries no self_tools facts", () => {
    expect(
      parseSelfToolsCheck(health('{"group":"core","name":"self-tools","state":"ok"}')),
    ).toEqual({
      kind: "absent",
    });
  });

  it("ignores a self-tools check outside the core group", () => {
    const elsewhere = selfToolsCheck.replace('"group":"core"', '"group":"memory"');
    expect(parseSelfToolsCheck(health(elsewhere))).toEqual({ kind: "absent" });
  });

  it("refuses a reply that is not a health snapshot", () => {
    expect(parseSelfToolsCheck("not json")).toBeNull();
    expect(parseSelfToolsCheck('{"pid":1}')).toBeNull();
  });

  it("refuses facts whose counts are not numbers", () => {
    const broken =
      '{"group":"core","name":"self-tools","self_tools":{"enabled":true,"exposure":"core","tools":"12","schema_bytes":1}}';
    expect(parseSelfToolsCheck(health(broken))).toBeNull();
  });

  it("refuses facts whose enabled flag is not a boolean", () => {
    const broken =
      '{"group":"core","name":"self-tools","self_tools":{"enabled":"yes","exposure":"core","tools":12,"schema_bytes":14200}}';
    expect(parseSelfToolsCheck(health(broken))).toBeNull();
  });

  it("refuses facts that carry no exposure", () => {
    const broken =
      '{"group":"core","name":"self-tools","self_tools":{"enabled":true,"tools":12,"schema_bytes":14200}}';
    expect(parseSelfToolsCheck(health(broken))).toBeNull();
  });
});

describe("parseMCPServers", () => {
  it("keeps the name and transport of each server in the order the daemon sends them", () => {
    const servers = parseMCPServers(
      '[{"name":"github","transport":"stdio","measured":false,"tools":0,"bytes":0,"tokens":0,"cause":"not_started"},{"name":"linear","transport":"http","measured":false,"tools":0,"bytes":0,"tokens":0,"cause":"not_stdio"}]',
    );
    expect(servers).toEqual([
      { name: "github", transport: "stdio", cause: "not_started" },
      { name: "linear", transport: "http", cause: "not_stdio" },
    ]);
  });

  it("reads an agent with no server as an empty list", () => {
    expect(parseMCPServers("[]")).toEqual([]);
  });

  it("refuses a reply that is not a list", () => {
    expect(parseMCPServers('{"name":"github"}')).toBeNull();
    expect(parseMCPServers("null")).toBeNull();
  });

  it("refuses a server without a name", () => {
    expect(parseMCPServers('[{"transport":"stdio","cause":"not_started"}]')).toBeNull();
  });
});

describe("serverNote", () => {
  it("says a stdio server is not started, so not measured", () => {
    expect(serverNote({ name: "github", transport: "stdio", cause: "not_started" })).toBe(
      "mcp.server.notStarted",
    );
  });

  it("says a remote server is not read here", () => {
    expect(serverNote({ name: "linear", transport: "http", cause: "not_stdio" })).toBe(
      "mcp.server.notStdio",
    );
  });

  it("never claims a weight for a server without a known cause", () => {
    expect(serverNote({ name: "x", transport: "stdio", cause: "" })).toBe("mcp.server.unmeasured");
  });
});

describe("formatCount", () => {
  it("groups the digits of a count in the chosen language", () => {
    expect(formatCount("en", 14200)).toBe("14,200");
    expect(formatCount("fr", 14200)).toBe("14 200");
  });
});

describe("parseMCPRegistry", () => {
  it("reads the name, transport, status and origin of each registered server", () => {
    const json = JSON.stringify([
      { name: "neublox", transport: "stdio", status: "connected", origin: "config", command: "x" },
      { name: "remote", transport: "http", status: "failed", cause: "not_started" },
    ]);
    expect(parseMCPRegistry(json)).toEqual([
      { name: "neublox", transport: "stdio", status: "connected", origin: "config" },
      { name: "remote", transport: "http", status: "failed", origin: "" },
    ]);
  });

  it("reads the null reply of an empty registry as an empty list", () => {
    expect(parseMCPRegistry("null\n")).toEqual([]);
  });

  it("rejects a server without a name", () => {
    expect(parseMCPRegistry(JSON.stringify([{ transport: "stdio" }]))).toBeNull();
    expect(parseMCPRegistry("{}")).toBeNull();
  });
});
