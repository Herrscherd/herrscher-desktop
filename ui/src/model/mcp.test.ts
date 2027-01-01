import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { parseHealth } from "./health";
import {
  exposureKey,
  formatCount,
  isKnownReading,
  isTrackedImportNotice,
  isWithheldCause,
  type MCPRegistryRow,
  originOf,
  originText,
  parseMCPRegistry,
  parseMCPServers,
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
      facts: {
        enabled: true,
        exposure: "core",
        tools: 12,
        schemaBytes: 14200,
        tokens: null,
        agents: [],
        defaultUse: false,
      },
    });
  });

  it("reads the weight of the built-in server and who receives it", () => {
    const told = selfToolsCheck.replace(
      '"schema_bytes":14200',
      '"schema_bytes":14200,"tokens":3100,"agents":["Rin"],"default_use":true',
    );
    expect(parseSelfToolsCheck(health(told))).toMatchObject({
      facts: { tokens: 3100, agents: ["Rin"], defaultUse: true },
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
        args: [],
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
        display: null,
        loading: null,
        tools: [],
        calls: [],
      },
    ]);
  });

  it("reads how a server shows, when it loads, its tools and its calls", () => {
    const icon =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0"/></svg>';
    const row = {
      ...JSON.parse(registryRow),
      args: ["-y", "pkg"],
      display: { name: "Fichiers", icon, access: "local", source: "catalog" },
      loading: "on_demand",
      tools: [{ name: "read", description: "Lire", icon }, { description: "sans nom" }],
      calls: [{ agent: "Rin", week: 2, total: 9, top_tool: "read" }, { agent: "Pixel" }],
    };
    expect(parseMCPRegistry(JSON.stringify([row]))?.[0]).toMatchObject({
      args: ["-y", "pkg"],
      display: { name: "Fichiers", icon, access: "local", catalog: true },
      loading: "on_demand",
      tools: [{ name: "read", description: "Lire", icon }],
      calls: [{ agent: "Rin", week: 2, total: 9, topTool: "read" }],
    });
  });

  it("drops an icon that carries a script", () => {
    const icon = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>';
    const row = { ...JSON.parse(registryRow), display: { name: "Fichiers", icon } };
    expect(parseMCPRegistry(JSON.stringify([row]))?.[0]?.display).toMatchObject({
      name: "Fichiers",
      icon: null,
    });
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
    args: [],
    url: "",
    status: "connected",
    cause: "",
    journal: "",
    owner: "core",
    origin: "",
    display: null,
    loading: null,
    tools: [],
    calls: [],
    oauth: false,
    toolRules: {},
    weight: null,
    defaultUse: false,
    ...overrides,
  };
}

describe("exposureKey", () => {
  it("maps the two exposures the daemon reports", () => {
    expect(exposureKey("core")).toBe("mcp.self.exposure.core");
    expect(exposureKey("all")).toBe("mcp.self.exposure.all");
  });

  it("maps an unknown exposure to no key instead of its raw value", () => {
    expect(exposureKey("sesame")).toBeNull();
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
