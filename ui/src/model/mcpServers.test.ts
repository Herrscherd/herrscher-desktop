import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import type { MCPRegistryRow, MCPServerRow, SelfToolsCheck } from "./mcp";
import {
  type AgentUses,
  agentHas,
  compactCount,
  conditionOf,
  failureTrace,
  listedServers,
  offersConnection,
  selfKey,
  selfListed,
  serverAccess,
  serverFigures,
  serverTokens,
  serverToolList,
  shownServer,
  turnWeight,
} from "./mcpServers";

const weight = { tools: 2, tokens: 400, toolNames: ["read", "write"] };
const remote = { transport: "http", command: "", url: "https://mcp.example.com/v1" };

function server(name: string, facts: Partial<MCPRegistryRow> = {}): MCPRegistryRow {
  return {
    name,
    transport: "stdio",
    command: "npx",
    args: [],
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
    display: null,
    loading: null,
    tools: [],
    calls: [],
    ...facts,
  };
}

function use(name: string, facts: Partial<MCPServerRow> = {}): MCPServerRow {
  return { name, transport: "stdio", measured: true, tools: 1, tokens: 100, cause: "", ...facts };
}

function usesOf(agent: string, rows: MCPServerRow[]): AgentUses {
  return new Map([[agent, { ok: true, value: rows }]]);
}

function selfTools(enabled: boolean, agents: string[]): SelfToolsCheck {
  return {
    kind: "present",
    facts: {
      enabled,
      exposure: "core",
      tools: 12,
      schemaBytes: 1,
      tokens: 3000,
      agents,
      defaultUse: true,
    },
  };
}

const absent: SelfToolsCheck = { kind: "absent" };

describe("conditionOf", () => {
  it.each<[string, Partial<MCPRegistryRow>, string]>([
    ["a cut server, even remote", { ...remote, status: "disabled", weight }, "disabled"],
    ["a server that did not start", { status: "failed", weight }, "failed"],
    ["a remote server waiting for its login", { ...remote, status: "pending", weight }, "connect"],
    ["a local server not started yet", { status: "pending" }, "pending"],
    ["tools loaded on demand", { loading: "on_demand", weight }, "onDemand"],
    ["a weighed server", { weight }, "ready"],
    ["a connected server nobody weighed", {}, "connected"],
  ])("names the state of %s", (_, facts, condition) => {
    expect(conditionOf(server("a", facts))).toBe(condition);
  });
});

describe("offersConnection", () => {
  it("offers to connect a remote server that waits or failed, never a local one", () => {
    expect(offersConnection(server("a", { ...remote, status: "pending" }))).toBe(true);
    expect(offersConnection(server("a", { ...remote, status: "failed" }))).toBe(true);
    expect(offersConnection(server("a", remote))).toBe(false);
    expect(offersConnection(server("a", { status: "failed" }))).toBe(false);
  });
});

describe("serverAccess", () => {
  it("says the access of the daemon, then the login, then the address", () => {
    const display = { name: "", icon: null, access: "clé restreinte", catalog: false };
    expect(serverAccess(server("a", { ...remote, display, oauth: true }), "OAuth")).toBe(
      "clé restreinte",
    );
    expect(serverAccess(server("a", { ...remote, oauth: true }), "OAuth")).toBe("OAuth");
    expect(serverAccess(server("a", remote), "OAuth")).toBe("mcp.example.com");
  });

  it("hides a secret passed to the command", () => {
    expect(serverAccess(server("a", { args: ["--token", "abc"] }), "OAuth")).toBe(
      "npx --token ••••",
    );
  });
});

describe("failureTrace", () => {
  it("shows the journal without its secrets, or the cause when there is none", () => {
    expect(failureTrace(server("a", { journal: "--token=abc", cause: "initialize" }))).toBe(
      "--token=••••",
    );
    expect(failureTrace(server("a", { cause: "initialize" }))).toBe("initialize");
  });
});

describe("serverToolList", () => {
  it("lists once every tool described, weighed or ruled", () => {
    const read = { name: "read", description: "Lire", icon: null };
    const tools = serverToolList(
      server("a", { tools: [read], weight, toolRules: { write: "ask", remove: "never" } }),
    );
    expect(tools.map((tool) => tool.name)).toEqual(["read", "write", "remove"]);
    expect(tools[0]).toEqual(read);
  });
});

describe("agentHas", () => {
  it("does not count a server withheld from the agent, nor an unreadable agent", () => {
    expect(agentHas(usesOf("Rin", [use("a")]), "Rin", "a")).toBe(true);
    expect(agentHas(usesOf("Rin", [use("a", { cause: "unused" })]), "Rin", "a")).toBe(false);
    const failed: AgentUses = new Map([
      ["Rin", { ok: false, failure: { code: "reply_unreadable", detail: "" } }],
    ]);
    expect(agentHas(failed, "Rin", "a")).toBe(false);
  });
});

describe("serverTokens", () => {
  it("takes the weight of the registry, then the one an agent measured, else says nothing", () => {
    const uses = usesOf("Rin", [use("a", { tokens: 90 }), use("b", { measured: false })]);
    expect(serverTokens(server("a", { weight }), uses)).toBe(400);
    expect(serverTokens(server("a"), uses)).toBe(90);
    expect(serverTokens(server("b"), uses)).toBeNull();
  });
});

describe("serverFigures", () => {
  it("counts the built-in server, and leaves cut and failed ones out of the active ones", () => {
    const registry = [
      server("a"),
      server("b", { ...remote, status: "pending" }),
      server("c", { status: "failed" }),
      server("d", { status: "disabled" }),
    ];
    expect(serverFigures(registry, selfTools(true, []))).toEqual({
      servers: 5,
      active: 3,
      toConnect: 1,
      failed: 1,
    });
    expect(serverFigures(registry, selfTools(false, []))).toMatchObject({ servers: 5, active: 2 });
    expect(serverFigures(registry, absent)).toMatchObject({ servers: 4, active: 2 });
  });
});

describe("turnWeight", () => {
  const registry = [server("a", { weight })];
  const uses = usesOf("Rin", [
    use("own", { tokens: 50 }),
    use("a", { measured: false }),
    use("cut", { tokens: 999, cause: "disabled" }),
  ]);

  it("adds what the agent loads, its own servers and the built-in tools it receives", () => {
    expect(turnWeight("Rin", registry, uses, selfTools(true, ["Rin"]))).toBe(3450);
  });

  it("leaves out built-in tools that are off or not given to the agent", () => {
    expect(turnWeight("Rin", registry, uses, selfTools(false, ["Rin"]))).toBe(450);
    expect(turnWeight("Rin", registry, uses, selfTools(true, []))).toBe(450);
  });

  it("says nothing of an agent it could not read", () => {
    expect(turnWeight("Pixel", registry, uses, absent)).toBeNull();
  });
});

describe("listedServers", () => {
  const display = { name: "Google Agenda", icon: null, access: "", catalog: true };
  const registry = [
    server("calendar", { ...remote, status: "pending", display }),
    server("fs"),
    server("broken", { status: "failed" }),
  ];
  const names = (query: string, mode: "all" | "attention") =>
    listedServers(registry, query, mode).map((each) => each.name);

  it("finds a server by its shown name, its identifier or its address", () => {
    expect(names(" AGENDA ", "all")).toEqual(["calendar"]);
    expect(names("calendar", "all")).toEqual(["calendar"]);
    expect(names("example.com", "all")).toEqual(["calendar"]);
  });

  it("keeps only the servers to settle, never the built-in one", () => {
    expect(names("", "attention")).toEqual(["calendar", "broken"]);
    expect(selfListed("", "attention")).toBe(false);
    expect(selfListed("herr", "all")).toBe(true);
    expect(selfListed("fs", "all")).toBe(false);
  });
});

describe("shownServer", () => {
  const registry = [server("fs"), server("broken", { status: "failed" })];

  it("opens on the first server to settle, then on the built-in one, then on the first", () => {
    expect(shownServer(null, registry, true)).toBe("broken");
    expect(shownServer(null, [server("fs")], true)).toBe(selfKey);
    expect(shownServer(null, [server("fs")], false)).toBe("fs");
  });

  it("keeps the chosen server as long as it exists", () => {
    expect(shownServer("fs", registry, true)).toBe("fs");
    expect(shownServer(selfKey, registry, true)).toBe(selfKey);
    expect(shownServer("gone", registry, true)).toBe("broken");
  });
});

describe("compactCount", () => {
  it("writes small counts in full and the others in thousands, in the chosen language", () => {
    expect(compactCount("fr", 99, translator("fr"))).toBe("99");
    expect(compactCount("fr", 300, translator("fr"))).toBe("0,3 k");
    expect(compactCount("en", 9800, translator("en"))).toContain("9.8");
  });
});
