import { describe, expect, it } from "vitest";
import {
  exposureKey,
  filterMCPRows,
  formatCount,
  isAttention,
  type MCPRegistryRow,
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

  it("refuses facts whose schema size is not a number", () => {
    const broken =
      '{"group":"core","name":"self-tools","self_tools":{"enabled":true,"exposure":"core","tools":12,"schema_bytes":"14200"}}';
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
  it("keeps the measured weight of each server", () => {
    expect(
      parseMCPServers(
        '[{"name":"github","transport":"stdio","measured":true,"tools":41,"bytes":9000,"tokens":9800,"cause":""}]',
      ),
    ).toEqual([
      { name: "github", transport: "stdio", measured: true, tools: 41, tokens: 9800, cause: "" },
    ]);
  });

  it("keeps the name and transport of each server in the order the daemon sends them", () => {
    const servers = parseMCPServers(
      '[{"name":"github","transport":"stdio","measured":false,"tools":0,"bytes":0,"tokens":0,"cause":"not_started"},{"name":"linear","transport":"http","measured":false,"tools":0,"bytes":0,"tokens":0,"cause":"not_stdio"}]',
    );
    expect(servers).toEqual([
      {
        name: "github",
        transport: "stdio",
        measured: false,
        tools: 0,
        tokens: 0,
        cause: "not_started",
      },
      {
        name: "linear",
        transport: "http",
        measured: false,
        tools: 0,
        tokens: 0,
        cause: "not_stdio",
      },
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
    expect(
      serverNote({
        name: "github",
        transport: "stdio",
        measured: false,
        tools: 0,
        tokens: 0,
        cause: "not_started",
      }),
    ).toBe("mcp.server.notStarted");
  });

  it("says a remote server is not read here", () => {
    expect(
      serverNote({
        name: "linear",
        transport: "http",
        measured: false,
        tools: 0,
        tokens: 0,
        cause: "not_stdio",
      }),
    ).toBe("mcp.server.notStdio");
  });

  it("never claims a weight for a server without a known cause", () => {
    expect(
      serverNote({
        name: "x",
        transport: "stdio",
        measured: false,
        tools: 0,
        tokens: 0,
        cause: "",
      }),
    ).toBe("mcp.server.unmeasured");
  });
});

describe("formatCount", () => {
  it("groups the digits of a count in the chosen language", () => {
    expect(formatCount("en", 14200)).toBe("14,200");
    expect(formatCount("fr", 14200)).toBe("14 200");
  });
});

const weightRow =
  '{"name":"fs","transport":"stdio","measured":true,"tools":3,"tokens":420,"cause":""}';

describe("parseMCPServers rows", () => {
  it("reads measured servers of the weight listing", () => {
    expect(parseMCPServers(`[${weightRow}]`)).toEqual([
      { name: "fs", transport: "stdio", measured: true, tools: 3, tokens: 420, cause: "" },
    ]);
  });

  it("refuses a row whose measured flag is not a boolean", () => {
    expect(
      parseMCPServers(`[${weightRow.replace('"measured":true', '"measured":"yes"')}]`),
    ).toBeNull();
  });

  it("refuses a row whose tools count is not a number", () => {
    expect(parseMCPServers(`[${weightRow.replace('"tools":3', '"tools":"3"')}]`)).toBeNull();
  });

  it("refuses a row whose tokens count is not a number", () => {
    expect(parseMCPServers(`[${weightRow.replace('"tokens":420', '"tokens":null')}]`)).toBeNull();
  });

  it("refuses a listing that is not an array", () => {
    expect(parseMCPServers(`{"name":"fs"}`)).toBeNull();
  });
});

const registryRow =
  '{"name":"fs","transport":"stdio","command":"npx","status":"connected","journal":"","owner":"core","origin":"config","tool_rules":{"read":"auto","write":"ask"},"weight":{"tools":3,"bytes":900,"tokens":420,"tool_names":["read","write","list"]}}';

describe("parseMCPRegistry", () => {
  it("reads the registry rows of mcp list --json", () => {
    expect(parseMCPRegistry(`[${registryRow}]`)).toEqual([
      {
        name: "fs",
        transport: "stdio",
        command: "npx",
        url: "",
        status: "connected",
        cause: "",
        journal: "",
        owner: "core",
        origin: "config",
        oauth: false,
        toolRules: { read: "auto", write: "ask" },
        weight: { tools: 3, tokens: 420, toolNames: ["read", "write", "list"] },
      },
    ]);
  });

  it("reads the null reply of an empty registry as an empty list", () => {
    expect(parseMCPRegistry("null\n")).toEqual([]);
  });

  it("reads an omitted origin as empty", () => {
    expect(
      parseMCPRegistry(`[${registryRow.replace(',"origin":"config"', "")}]`)?.[0]?.origin,
    ).toBe("");
  });

  it("reads a server without weight as unmeasured", () => {
    const row = registryRow.replace(/,"weight":\{[^}]*\}/, "");
    expect(parseMCPRegistry(`[${row}]`)?.[0]?.weight).toBeNull();
  });

  it("refuses an unknown status", () => {
    expect(parseMCPRegistry(`[${registryRow.replace('"connected"', '"up"')}]`)).toBeNull();
  });

  it("refuses an unknown tool rule word", () => {
    expect(parseMCPRegistry(`[${registryRow.replace('"ask"', '"maybe"')}]`)).toBeNull();
  });

  it("refuses a row without transport", () => {
    expect(parseMCPRegistry(`[${registryRow.replace('"transport":"stdio",', "")}]`)).toBeNull();
  });

  it("refuses a row without name", () => {
    expect(parseMCPRegistry(`[${registryRow.replace('"name":"fs"', '"name":""')}]`)).toBeNull();
  });

  it("refuses a weight whose tokens are not a number", () => {
    expect(
      parseMCPRegistry(`[${registryRow.replace('"tokens":420', '"tokens":"420"')}]`),
    ).toBeNull();
  });

  it("refuses a listing that is not an array", () => {
    expect(parseMCPRegistry("{}")).toBeNull();
  });
});

function registered(overrides: Partial<MCPRegistryRow>): MCPRegistryRow {
  return {
    name: "fs",
    transport: "stdio",
    command: "npx",
    url: "",
    status: "connected",
    cause: "",
    journal: "",
    owner: "core",
    origin: "",
    oauth: false,
    toolRules: {},
    weight: null,
    ...overrides,
  };
}

describe("filterMCPRows", () => {
  const rows = [
    registered({ name: "github", transport: "stdio" }),
    registered({ name: "docs", transport: "http", status: "failed" }),
    registered({ name: "mail", transport: "stdio", status: "disabled" }),
  ];

  it("keeps every server when the query is empty and the mode is all", () => {
    expect(filterMCPRows(rows, "  ", "all")).toHaveLength(3);
  });

  it("matches the name and the transport without case", () => {
    expect(filterMCPRows(rows, "GIT", "all").map((row) => row.name)).toEqual(["github"]);
    expect(filterMCPRows(rows, "HTTP", "all").map((row) => row.name)).toEqual(["docs"]);
  });

  it("keeps only the servers needing attention in attention mode", () => {
    expect(filterMCPRows(rows, "", "attention").map((row) => row.name)).toEqual(["docs"]);
  });

  it("flags only failed servers as needing attention", () => {
    expect(isAttention(registered({ status: "failed" }))).toBe(true);
    expect(isAttention(registered({ status: "pending" }))).toBe(false);
  });
});

describe("exposureKey", () => {
  it("maps the two exposures the daemon reports", () => {
    expect(exposureKey("core")).toBe("mcp.self.exposure.core");
    expect(exposureKey("all")).toBe("mcp.self.exposure.all");
  });

  it("maps an unknown exposure to no key instead of its raw value", () => {
    expect(exposureKey("sesame")).toBeNull();
  });
});
