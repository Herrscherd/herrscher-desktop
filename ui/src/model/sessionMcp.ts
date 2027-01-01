import type { AgentOption } from "./agents";
import { maskedText } from "./maskedSecret";
import type { MCPRegistryRow, MCPServerRow, SelfToolsCheck } from "./mcp";
import { agentHas, conditionOf, offersConnection, serverTokens } from "./mcpServers";
import type { Session } from "./sessions";
import { isRow, type Row, text, textList } from "./wire";

export interface WantedServer {
  server: string;
  action: string;
}

export interface SessionMCP {
  servers: string[] | null;
  off: string[] | null;
  wanted: WantedServer | null;
}

export interface ToolOwner {
  agent: string;
  inheritedCuts: string[];
}

export interface SessionToolFacts {
  self: SelfToolsCheck;
  registry: MCPRegistryRow[];
  agents: AgentOption[];
  given: MCPServerRow[] | null;
}

export interface SessionToolSet {
  self: Extract<SelfToolsCheck, { kind: "present" }>["facts"] | null;
  servers: MCPRegistryRow[];
}

export interface SessionToolCounts {
  servers: number;
  toConnect: number;
}

export type ServerControl = "switch" | "connect" | "asked" | "restart";

function namesOrNull(row: Row, key: string): string[] | null {
  return Array.isArray(row[key]) ? textList(row, key) : null;
}

function wantedOf(value: unknown): WantedServer | null {
  const server = isRow(value) ? text(value, "server") : "";
  return !isRow(value) || server === ""
    ? null
    : { server, action: maskedText(text(value, "action")) };
}

export function sessionMCPOf(row: Row): SessionMCP | null {
  const { mcp } = row;
  return isRow(mcp)
    ? {
        servers: namesOrNull(mcp, "servers"),
        off: namesOrNull(mcp, "off"),
        wanted: wantedOf(mcp.wanted),
      }
    : null;
}

export function toolOwner(
  session: Session,
  ancestors: readonly Session[],
  agents: readonly Pick<AgentOption, "name">[],
): ToolOwner {
  const lineage = [session, ...ancestors.toReversed()];
  const owner = lineage.findIndex(({ agent }) => agents.some(({ name }) => name === agent));
  const inherited = lineage.slice(1, owner === -1 ? undefined : owner + 1);
  return {
    agent: lineage[owner]?.agent ?? "",
    inheritedCuts: inherited.flatMap(({ mcp }) => mcp?.off ?? []),
  };
}

export function sessionToolSet(
  session: Pick<Session, "mcp">,
  owner: ToolOwner,
  { self, registry, given }: SessionToolFacts,
): SessionToolSet | null {
  const announced = session.mcp?.servers ?? null;
  const facts = self.kind === "present" && self.facts.enabled ? self.facts : null;
  const receivesSelf = owner.agent === "" ? facts?.defaultUse : facts?.agents.includes(owner.agent);
  const ownSelf = receivesSelf ? facts : null;
  const usable = registry.filter((server) => conditionOf(server) !== "disabled");
  if (announced !== null) {
    return { self: ownSelf, servers: usable.filter(({ name }) => announced.includes(name)) };
  }
  const reachable = usable.filter(({ name }) => !owner.inheritedCuts.includes(name));
  if (owner.agent === "") {
    return { self: ownSelf, servers: reachable.filter((server) => server.defaultUse) };
  }
  if (given === null) {
    return null;
  }
  const uses = new Map([[owner.agent, { ok: true as const, value: given }]]);
  return {
    self: ownSelf,
    servers: reachable.filter(({ name }) => agentHas(uses, owner.agent, name)),
  };
}

export function toolCounts(set: SessionToolSet, off: ReadonlySet<string>): SessionToolCounts {
  const kept = set.servers.filter(({ name }) => !off.has(name));
  return {
    servers: kept.length + (set.self === null ? 0 : 1),
    toConnect: kept.filter((server) => conditionOf(server) === "connect").length,
  };
}

function weighsEachTurn(server: MCPRegistryRow): boolean {
  const condition = conditionOf(server);
  return condition !== "disabled" && condition !== "failed" && condition !== "onDemand";
}

export function sessionTokens(
  set: SessionToolSet,
  off: ReadonlySet<string>,
  given: MCPServerRow[] | null,
): number {
  const uses = new Map([["", { ok: true as const, value: given ?? [] }]]);
  return set.servers
    .filter((server) => !off.has(server.name) && weighsEachTurn(server))
    .reduce((sum, server) => sum + (serverTokens(server, uses) ?? 0), set.self?.tokens ?? 0);
}

export function askedServer(
  wanted: WantedServer | null | undefined,
  set: SessionToolSet,
  off: ReadonlySet<string>,
): MCPRegistryRow | null {
  const server = set.servers.find(({ name }) => name === wanted?.server);
  return server !== undefined && !off.has(server.name) && offersConnection(server) ? server : null;
}

export function serverControl(
  server: MCPRegistryRow,
  off: ReadonlySet<string>,
  asked: MCPRegistryRow | null,
): ServerControl {
  if (off.has(server.name)) {
    return "switch";
  }
  if (offersConnection(server)) {
    return asked?.name === server.name ? "asked" : "connect";
  }
  return conditionOf(server) === "failed" ? "restart" : "switch";
}
