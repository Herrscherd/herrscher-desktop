import { describe, expect, it } from "vitest";
import { agentlessRegistry, mcpRegistry } from "../fixture/mcp";
import { type MCPServerRow, parseMCPRegistry, type SelfToolsCheck } from "./mcp";
import { failedSentence } from "./mcpServers";
import {
  askedServer,
  type SessionToolFacts,
  serverControl,
  sessionMCPOf,
  sessionTokens,
  sessionToolSet,
  type ToolOwner,
  toolCounts,
  toolOwner,
} from "./sessionMcp";
import { parseSessionListing, type Session } from "./sessions";

const none: ReadonlySet<string> = new Set();
const self: SelfToolsCheck = {
  kind: "present",
  facts: {
    enabled: true,
    exposure: "core",
    tools: 12,
    schemaBytes: 12_400,
    tokens: 3100,
    agents: ["Companion"],
    defaultUse: true,
  },
};
const registry = parseMCPRegistry(JSON.stringify(agentlessRegistry)) ?? [];
const agentless = { agent: "", inheritedCuts: [] };
const companion = { agent: "Companion", inheritedCuts: [] };

function facts(more: Partial<SessionToolFacts> = {}): SessionToolFacts {
  return { self, registry, agents: [], given: null, ...more };
}

function session(name: string, agent: string, mcp?: object): Session {
  const row = {
    id: name,
    incarnation: "i1",
    name,
    agent,
    project: "herrscher",
    repo: "herrscher",
    status: "running",
    worktree: "/w",
    gateways: [],
    host: "",
    branch: "",
    account: "",
    resumable: true,
    usage: { cost: 0 },
    ...(mcp ? { mcp } : {}),
  };
  const [read] = parseSessionListing(JSON.stringify([row]))?.sessions ?? [];
  if (read === undefined) {
    throw new Error(`session ${name} did not parse`);
  }
  return read;
}

function given(...names: string[]): MCPServerRow[] {
  return names.map((name) => ({
    name,
    transport: "http",
    measured: true,
    tools: 1,
    tokens: 700,
    cause: "",
  }));
}

function setOf(more: Partial<SessionToolFacts> = {}, owner: ToolOwner = agentless, mcp?: object) {
  const set = sessionToolSet(session("s", owner.agent, mcp), owner, facts(more));
  if (set === null) {
    throw new Error("the set is unknown");
  }
  return set;
}

function namesOf(set: ReturnType<typeof setOf>): string[] {
  return set.servers.map(({ name }) => name);
}

function serverNamed(name: string) {
  const server = registry.find((row) => row.name === name);
  if (server === undefined) {
    throw new Error(`no server ${name}`);
  }
  return server;
}

describe("sessionMCPOf", () => {
  it("keeps what the daemon does not announce apart from an empty list", () => {
    expect(sessionMCPOf({})).toBeNull();
    expect(sessionMCPOf({ mcp: { off: [] } })).toEqual({ servers: null, off: [], wanted: null });
  });

  it("reaches the session the list announces it for", () => {
    expect(session("s", "claude", { off: ["github"] }).mcp?.off).toEqual(["github"]);
  });

  it("masks a secret in the action the agent wanted", () => {
    const read = sessionMCPOf({
      mcp: { wanted: { server: "docs", action: "ouvrir https://a.example/?token=s3cr3t-value" } },
    });
    expect(read?.wanted?.action).toContain("https://a.example/");
    expect(read?.wanted?.action).not.toContain("s3cr3t-value");
  });
});

describe("toolOwner", () => {
  const agents = [{ name: "Companion" }, { name: "Rin" }];

  it("takes a session whose name is only a vendor as one without an agent", () => {
    expect(toolOwner(session("s", "claude"), [], agents).agent).toBe("");
  });

  it("gives a child without an agent the nearest parent's agent and its cuts", () => {
    const root = session("root", "Rin", { off: ["stripe"] });
    const parent = session("parent", "Companion", { off: ["github"] });
    expect(toolOwner(session("child", "claude"), [root, parent], agents)).toEqual({
      agent: "Companion",
      inheritedCuts: ["github"],
    });
  });

  it("leaves the parent's cuts out for a child with its own agent", () => {
    const parent = session("parent", "Companion", { off: ["github"] });
    expect(toolOwner(session("child", "Rin"), [parent], agents)).toEqual({
      agent: "Rin",
      inheritedCuts: [],
    });
  });
});

describe("sessionToolSet", () => {
  it("takes the default servers for a session without an agent", () => {
    expect(namesOf(setOf())).toEqual(["github", "google-calendar", "playwright", "roblox-studio"]);
  });

  it("takes the agent's servers, and waits for them rather than guessing", () => {
    expect(sessionToolSet(session("s", "Companion"), companion, facts())).toBeNull();
    expect(namesOf(setOf({ given: given("google-drive") }, companion))).toEqual(["google-drive"]);
  });

  it("follows the list the daemon announces for the session", () => {
    expect(namesOf(setOf({}, companion, { servers: ["google-drive"] }))).toEqual(["google-drive"]);
  });

  it("leaves out a disabled server and those the parent session cut", () => {
    const everywhere = mcpRegistry.map((row) => ({ ...row, default_use: true }));
    const all = parseMCPRegistry(JSON.stringify(everywhere)) ?? [];
    const names = namesOf(setOf({ registry: all }, { agent: "", inheritedCuts: ["github"] }));
    expect(names).toContain("google-drive");
    expect(names).not.toContain("stripe");
    expect(names).not.toContain("github");
  });

  it("shows the built-in tools only to an agent that receives them", () => {
    expect(setOf({ given: [] }, companion).self?.tools).toBe(12);
    expect(setOf({ given: [] }, { agent: "Veille", inheritedCuts: [] }).self).toBeNull();
  });
});

describe("the figures of the session", () => {
  it("counts the built-in server, and drops a cut server from both counts", () => {
    expect(toolCounts(setOf(), none)).toEqual({ servers: 5, toConnect: 1 });
    expect(toolCounts(setOf(), new Set(["google-calendar"]))).toEqual({
      servers: 4,
      toConnect: 0,
    });
  });

  it("weighs neither a failed server, nor one loaded on demand, nor a cut one", () => {
    expect(sessionTokens(setOf(), none, null)).toBe(3100 + 9800 + 1900);
    expect(sessionTokens(setOf(), new Set(["github"]), null)).toBe(3100 + 1900);
  });
});

describe("the control at the end of a row", () => {
  const wanted = { server: "google-calendar", action: "" };

  it("asks for the server the agent wanted only while it can be connected", () => {
    expect(askedServer(wanted, setOf(), none)?.name).toBe("google-calendar");
    expect(askedServer(wanted, setOf(), new Set(["google-calendar"]))).toBeNull();
    expect(askedServer({ server: "github", action: "" }, setOf(), none)).toBeNull();
    expect(askedServer(null, setOf(), none)).toBeNull();
  });

  it.each([
    ["github", none, "switch"],
    ["google-calendar", none, "connect"],
    ["playwright", none, "restart"],
    ["playwright", new Set(["playwright"]), "switch"],
    ["google-calendar", new Set(["google-calendar"]), "switch"],
  ] as const)("gives %s with %o cut a %s", (name, off, control) => {
    expect(serverControl(serverNamed(name), off, null)).toBe(control);
  });

  it("does not repeat the button of the banner on the row", () => {
    const server = serverNamed("google-calendar");
    expect(serverControl(server, none, server)).toBe("asked");
  });
});

describe("failedSentence", () => {
  it.each([
    ["playwright", "initialize", "mcp.session.stoppedAtStart"],
    ["github", "initialize", "mcp.session.unanswered"],
    ["github", "oauth_expired", "mcp.session.signInExpired"],
    ["playwright", "list_tools", "mcp.session.unanswered"],
  ])("says for %s and %s: %s", (name, cause, sentence) => {
    expect(failedSentence({ ...serverNamed(name), cause })).toBe(sentence);
  });
});
