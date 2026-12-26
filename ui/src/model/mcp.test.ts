import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { parseHealth } from "./health";
import {
  agentServerState,
  availabilityTally,
  exposureKey,
  filterMCPRows,
  formatCount,
  isAttention,
  isKnownReading,
  isTrackedImportNotice,
  isWithheldCause,
  type MCPRegistryRow,
  type MCPServerRow,
  needsConnection,
  originOf,
  originText,
  parseMCPRegistry,
  parseMCPServers,
  resolveSelection,
  serverHost,
  serverNote,
  serverRowOf,
  serverTools,
  statusLook,
} from "./mcp";

function parseSelfToolsCheck(json: string) {
  return parseHealth(json)?.selfTools ?? null;
}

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

  it("says a switched off server is not measured", () => {
    expect(
      serverNote({
        name: "fs",
        transport: "stdio",
        measured: false,
        tools: 0,
        tokens: 0,
        cause: "disabled",
      }),
    ).toBe("mcp.server.disabled");
  });

  it("says a server the agent does not select is not measured", () => {
    expect(
      serverNote({
        name: "fs",
        transport: "stdio",
        measured: false,
        tools: 0,
        tokens: 0,
        cause: "unused",
      }),
    ).toBe("mcp.server.unused");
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
  it("reads what a server is for when the daemon says it", () => {
    const row = JSON.stringify({ ...JSON.parse(registryRow), description: "lire les fichiers" });
    expect(parseMCPRegistry(`[${row}]`)?.[0]?.description).toBe("lire les fichiers");
  });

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
        defaultUse: false,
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

  it("reads the default session use of each server", () => {
    const [server] =
      parseMCPRegistry(
        `[${registryRow.replace('"status":"connected"', '"status":"connected","default_use":true')}]`,
      ) ?? [];
    expect(server?.defaultUse).toBe(true);
  });

  it("reads a server without a default use as not used by default", () => {
    expect(parseMCPRegistry(`[${registryRow}]`)?.[0]?.defaultUse).toBe(false);
  });

  it("refuses a default use that is not a boolean", () => {
    expect(
      parseMCPRegistry(
        `[${registryRow.replace('"status":"connected"', '"status":"connected","default_use":"yes"')}]`,
      ),
    ).toBeNull();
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
    defaultUse: false,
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

const registryServer: MCPRegistryRow = {
  name: "filesystem",
  transport: "stdio",
  command: "npx",
  url: "",
  status: "connected",
  cause: "",
  journal: "",
  owner: "",
  origin: "",
  oauth: false,
  toolRules: {},
  weight: null,
  defaultUse: false,
};

const measuredOnClaude: MCPServerRow = {
  name: "filesystem",
  transport: "stdio",
  measured: true,
  tools: 4,
  tokens: 900,
  cause: "",
};

describe("agentServerState", () => {
  it("says the state is loading while the agent weights are not read yet", () => {
    expect(agentServerState(registryServer, "claude", undefined, "en")).toEqual({
      tone: "idle",
      label: "mcp.state.loading",
      params: {},
    });
  });

  it("says the state is unreadable when the agent weights cannot be read", () => {
    const read = {
      ok: false as const,
      failure: { code: "reply_unreadable" as const, detail: "mcp" },
    };
    expect(agentServerState(registryServer, "claude", read, "en")).toEqual({
      tone: "idle",
      label: "mcp.state.unreadable",
      params: {},
    });
  });

  it("says the server is unused by the agent when the agent weights do not list it", () => {
    expect(agentServerState(registryServer, "claude", { ok: true, value: [] }, "en")).toEqual({
      tone: "idle",
      label: "mcp.state.unused",
      params: { agent: "claude" },
    });
  });

  it.each([
    ["not listed for the agent", { ok: true as const, value: [] }],
    ["not read yet for the agent", undefined],
  ])("says a server that failed to start has failed even when it is %s", (_, read) => {
    const failed = { ...registryServer, status: "failed" as const };
    expect(agentServerState(failed, "claude", read, "en")).toEqual({
      tone: "err",
      label: "mcp.state.failed",
      params: {},
    });
  });

  it("reads the state of a server the agent uses from its measured weight", () => {
    expect(
      agentServerState(registryServer, "claude", { ok: true, value: [measuredOnClaude] }, "en"),
    ).toEqual({
      tone: "ok",
      label: "mcp.state.measured",
      params: { count: "4" },
    });
  });

  it("says a server the agent withholds as unused is unused by it", () => {
    const withheld = { ...measuredOnClaude, measured: false, tools: 0, tokens: 0, cause: "unused" };
    expect(
      agentServerState(registryServer, "claude", { ok: true, value: [withheld] }, "en"),
    ).toEqual({
      tone: "idle",
      label: "mcp.state.unused",
      params: { agent: "claude" },
    });
  });

  it("says a server the agent withholds as disabled is disabled", () => {
    const withheld = {
      ...measuredOnClaude,
      measured: false,
      tools: 0,
      tokens: 0,
      cause: "disabled",
    };
    expect(
      agentServerState(registryServer, "claude", { ok: true, value: [withheld] }, "en"),
    ).toEqual({
      tone: "idle",
      label: "mcp.state.disabled",
      params: {},
    });
  });

  it("says a server switched off in the registry is disabled with no agent picked", () => {
    expect(
      agentServerState({ ...registryServer, status: "disabled" }, "", undefined, "en"),
    ).toEqual({
      tone: "idle",
      label: "mcp.state.disabled",
      params: {},
    });
  });

  it("reads the state from the registry alone when no agent is picked", () => {
    expect(agentServerState(registryServer, "", undefined, "en")).toEqual({
      tone: "warn",
      label: "mcp.state.unmeasured",
      params: {},
    });
  });
});

describe("serverRowOf", () => {
  it("takes the withheld cause of the agent weight over the registry cause", () => {
    const withheld = {
      ...measuredOnClaude,
      measured: false,
      tools: 0,
      tokens: 0,
      cause: "disabled",
    };
    expect(serverRowOf(registryServer, withheld)).toEqual(withheld);
  });

  it("reads a registry switch-off as the disabled cause when no weight is known", () => {
    expect(serverRowOf({ ...registryServer, status: "disabled" }, undefined).cause).toBe(
      "disabled",
    );
  });

  it("keeps the measured figures of the weight, or zero when no weight is known", () => {
    expect(serverRowOf(registryServer, measuredOnClaude)).toEqual(measuredOnClaude);
    expect(serverRowOf(registryServer, undefined)).toEqual({
      name: "filesystem",
      transport: "stdio",
      measured: false,
      tools: 0,
      tokens: 0,
      cause: "",
    });
  });
});

describe("isKnownReading", () => {
  it("knows an agent only once its weights were read", () => {
    expect(isKnownReading({ ok: true, value: [] })).toBe(true);
    expect(isKnownReading({ ok: false, failure: { code: "command_refused", detail: "no" } })).toBe(
      false,
    );
    expect(isKnownReading(undefined)).toBe(false);
  });
});

describe("isTrackedImportNotice", () => {
  it("recognises the notice 129 that names a file git tracks", () => {
    expect(
      isTrackedImportNotice({ code: 129, args: [{ name: "From", value: "/srv/mcp.json" }] }),
    ).toBe(true);
  });

  it("does not offer the trust prompt for another notice of the import", () => {
    expect(isTrackedImportNotice({ code: 128, args: [] })).toBe(false);
  });

  it("does not offer the trust prompt when no notice came back", () => {
    expect(isTrackedImportNotice(null)).toBe(false);
  });
});

describe("isWithheldCause", () => {
  it("names the two causes that withhold a server from an agent", () => {
    expect(isWithheldCause("disabled")).toBe(true);
    expect(isWithheldCause("unused")).toBe(true);
  });

  it("does not take a measurement cause for a withheld one", () => {
    expect(isWithheldCause("")).toBe(false);
    expect(isWithheldCause("start")).toBe(false);
  });
});

describe("resolveSelection", () => {
  const rows = [registered({ name: "fs" }), registered({ name: "github" })];

  it("selects the built-in server first when the daemon reports it", () => {
    expect(resolveSelection("", rows, true)).toBe("");
  });

  it("selects the first registered server when the built-in one is absent", () => {
    expect(resolveSelection("", rows, false)).toBe("fs");
  });

  it("keeps the chosen server while it is still registered", () => {
    expect(resolveSelection("github", rows, true)).toBe("github");
  });

  it("falls back when the chosen server has been removed", () => {
    expect(resolveSelection("gone", rows, true)).toBe("");
    expect(resolveSelection("gone", rows, false)).toBe("fs");
  });

  it("selects nothing when there is no server at all", () => {
    expect(resolveSelection("", [], false)).toBe("");
    expect(resolveSelection("gone", [], false)).toBe("");
  });

  it("does not keep the built-in choice when the daemon no longer reports it", () => {
    expect(resolveSelection("", rows, false)).toBe("fs");
  });
});

describe("serverHost", () => {
  it("shows the host of a remote server", () => {
    expect(
      serverHost(registered({ transport: "http", url: "https://calendarmcp.googleapis.com/mcp" })),
    ).toBe("calendarmcp.googleapis.com");
  });

  it("shows the command of a local server", () => {
    expect(serverHost(registered({ command: "npx" }))).toBe("npx");
  });

  it("keeps an address that is not a URL as it is", () => {
    expect(serverHost(registered({ transport: "http", url: "not a url" }))).toBe("not a url");
  });
});

describe("originOf", () => {
  it("reads a server added by hand", () => {
    expect(originOf(registered({ origin: "" }))).toEqual({ kind: "added" });
  });

  it("reads a server imported from a file", () => {
    expect(originOf(registered({ origin: "/work/.mcp.json" }))).toEqual({
      kind: "imported",
      from: "/work/.mcp.json",
    });
  });
});

describe("originText", () => {
  it("says where a server comes from in the interface language", () => {
    const french = translator("fr");
    expect(originText(registered({ origin: "" }), french)).toBe("ajouté à la main");
    expect(originText(registered({ origin: "/work/.mcp.json" }), french)).toBe(
      "importé depuis /work/.mcp.json",
    );
  });
});

describe("statusLook", () => {
  it.each([
    ["pending", "idle", "En attente"],
    ["connected", "ok", "Connecté"],
    ["failed", "err", "En échec"],
    ["disabled", "idle", "Désactivé"],
  ] as const)("shows %s with its tone and its own words", (status, tone, words) => {
    const look = statusLook(status);
    expect(look.tone).toBe(tone);
    expect(translator("fr")(look.label)).toBe(words);
  });
});

describe("serverTools", () => {
  it("lists the tools of the weight and the rules, once each, in order", () => {
    const server = registered({
      weight: { tools: 2, tokens: 10, toolNames: ["write", "read"] },
      toolRules: { read: "auto", delete: "never" },
    });
    expect(serverTools(server)).toEqual(["delete", "read", "write"]);
  });

  it("lists nothing for a server with no known tool", () => {
    expect(serverTools(registered({}))).toEqual([]);
  });
});

describe("availabilityTally", () => {
  const agents = ["claude", "codex", "cursor", "gemini"];

  it("counts the sessions without an agent as one target when the server is their default", () => {
    const tally = availabilityTally(agents, (agent) => agent === "claude", true);
    expect(tally).toEqual({ available: 2, total: 5 });
  });

  it("leaves the sessions without an agent out of the numerator when the server is not their default", () => {
    const tally = availabilityTally(agents, (agent) => agent === "claude", false);
    expect(tally).toEqual({ available: 1, total: 5 });
  });

  it("never counts more targets than it lists when every target has the server", () => {
    const tally = availabilityTally(agents, () => true, true);
    expect(tally).toEqual({ available: 5, total: 5 });
  });

  it("keeps the sessions without an agent as the only target when no agent is installed", () => {
    expect(availabilityTally([], () => false, true)).toEqual({ available: 1, total: 1 });
    expect(availabilityTally([], () => false, false)).toEqual({ available: 0, total: 1 });
  });
});

describe("needsConnection", () => {
  it("asks for a sign-in while a remote server is not connected", () => {
    expect(needsConnection(registered({ url: "https://x.test", status: "pending" }))).toBe(true);
  });

  it("does not ask for a sign-in once the server is connected", () => {
    expect(needsConnection(registered({ url: "https://x.test", status: "connected" }))).toBe(false);
  });

  it("does not ask for a sign-in for a local server", () => {
    expect(needsConnection(registered({ url: "", status: "pending" }))).toBe(false);
  });
});
