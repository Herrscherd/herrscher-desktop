import type { Language, MessageKey, Translate } from "../i18n";
import type { Reading } from "./listing";
import { addressHost, maskedCommand, maskedText } from "./maskedSecret";
import {
  isWithheldCause,
  type MCPRegistryRow,
  type MCPServerRow,
  type MCPTool,
  type SelfToolsCheck,
} from "./mcp";

export type ServerCondition =
  | "disabled"
  | "failed"
  | "connect"
  | "onDemand"
  | "ready"
  | "connected"
  | "pending";

type SelfToolsFacts = Extract<SelfToolsCheck, { kind: "present" }>["facts"];

export type AgentUses = ReadonlyMap<string, Reading<MCPServerRow[]>>;

export interface ServerFigures {
  servers: number;
  active: number;
  toConnect: number;
  failed: number;
}

export type MCPFilterMode = "all" | "attention";

export const selfKey = "";
export const selfName = "herrscher";
export const visibleToolLimit = 4;
const exactCountCeiling = 100;
const thousand = 1000;

export function isRemote(server: MCPRegistryRow): boolean {
  return server.url !== "";
}

export function conditionOf(server: MCPRegistryRow): ServerCondition {
  if (server.status === "disabled" || server.status === "failed") {
    return server.status;
  }
  if (server.status === "pending" && isRemote(server)) {
    return "connect";
  }
  if (server.loading === "on_demand") {
    return "onDemand";
  }
  if (server.weight !== null) {
    return "ready";
  }
  return server.status === "connected" ? "connected" : "pending";
}

export function needsSettling(server: MCPRegistryRow): boolean {
  const condition = conditionOf(server);
  return condition === "connect" || condition === "failed";
}

export function offersConnection(server: MCPRegistryRow): boolean {
  return isRemote(server) && needsSettling(server);
}

export function serverTitle(server: MCPRegistryRow): string {
  return server.display?.name || server.name;
}

export function serverAddress(server: MCPRegistryRow): string {
  return isRemote(server) ? addressHost(server.url) : maskedCommand(server.command, server.args);
}

export function serverAccess(server: MCPRegistryRow, oauthLabel: string): string {
  return (
    maskedText(server.display?.access ?? "") || (server.oauth ? oauthLabel : serverAddress(server))
  );
}

export function failureTrace(server: MCPRegistryRow): string {
  return maskedText(server.journal || server.cause);
}

export type FailedSentence =
  | "mcp.session.signInExpired"
  | "mcp.session.stoppedAtStart"
  | "mcp.session.unanswered";

export function failedSentence(server: MCPRegistryRow): FailedSentence {
  if (server.cause === "oauth_expired") {
    return "mcp.session.signInExpired";
  }
  return server.cause === "initialize" && !isRemote(server)
    ? "mcp.session.stoppedAtStart"
    : "mcp.session.unanswered";
}

export function serverToolList(server: MCPRegistryRow): MCPTool[] {
  const described = new Map(server.tools.map((tool) => [tool.name, tool]));
  const names = new Set([
    ...described.keys(),
    ...(server.weight?.toolNames ?? []),
    ...Object.keys(server.toolRules),
  ]);
  return [...names].map((name) => described.get(name) ?? { name, description: "", icon: null });
}

export function agentHas(uses: AgentUses, agent: string, server: string): boolean {
  const read = uses.get(agent);
  return (
    read?.ok === true &&
    read.value.some((row) => row.name === server && !isWithheldCause(row.cause))
  );
}

export function usesKnown(uses: AgentUses, agents: readonly string[]): boolean {
  return agents.every((agent) => uses.get(agent)?.ok === true);
}

export function serverTokens(server: MCPRegistryRow, uses: AgentUses): number | null {
  if (server.weight !== null) {
    return server.weight.tokens;
  }
  for (const read of uses.values()) {
    const measured = read.ok
      ? read.value.find((row) => row.name === server.name && row.measured)
      : undefined;
    if (measured !== undefined) {
      return measured.tokens;
    }
  }
  return null;
}

function presentSelf(self: SelfToolsCheck): SelfToolsFacts | null {
  return self.kind === "present" ? self.facts : null;
}

export function serverFigures(
  registry: readonly MCPRegistryRow[],
  self: SelfToolsCheck,
): ServerFigures {
  const facts = presentSelf(self);
  const conditions = registry.map(conditionOf);
  const counted = (wanted: ServerCondition) =>
    conditions.filter((condition) => condition === wanted).length;
  const failed = counted("failed");
  return {
    servers: registry.length + (facts === null ? 0 : 1),
    active: registry.length - failed - counted("disabled") + (facts?.enabled ? 1 : 0),
    toConnect: counted("connect"),
    failed,
  };
}

export function turnWeight(
  agent: string,
  registry: readonly MCPRegistryRow[],
  uses: AgentUses,
  self: SelfToolsCheck,
): number | null {
  const read = uses.get(agent);
  if (read?.ok !== true) {
    return null;
  }
  const facts = presentSelf(self);
  const own = facts?.enabled && facts.agents.includes(agent) ? (facts.tokens ?? 0) : 0;
  return read.value
    .filter((row) => !isWithheldCause(row.cause))
    .map((row) =>
      row.measured
        ? row.tokens
        : (registry.find((server) => server.name === row.name)?.weight?.tokens ?? 0),
    )
    .reduce((sum, tokens) => sum + tokens, own);
}

function matches(query: string, words: readonly string[]): boolean {
  const wanted = query.trim().toLowerCase();
  return words.some((word) => word.toLowerCase().includes(wanted));
}

export function selfListed(query: string, mode: MCPFilterMode): boolean {
  return mode === "all" && matches(query, [selfName]);
}

export function listedServers(
  registry: readonly MCPRegistryRow[],
  query: string,
  mode: MCPFilterMode,
): MCPRegistryRow[] {
  return registry.filter(
    (server) =>
      (mode === "all" || needsSettling(server)) &&
      matches(query, [
        server.name,
        serverTitle(server),
        serverAddress(server),
        server.display?.access ?? "",
      ]),
  );
}

export function shownServer(
  chosen: string | null,
  registry: readonly MCPRegistryRow[],
  selfPresent: boolean,
): string {
  if (chosen !== null && registry.some((server) => server.name === chosen)) {
    return chosen;
  }
  if (chosen === selfKey && selfPresent) {
    return selfKey;
  }
  const settling = registry.find(needsSettling);
  return settling?.name ?? (selfPresent ? selfKey : (registry[0]?.name ?? ""));
}

export function compactCount(
  language: Language,
  count: number,
  t: Translate,
  exactBelow = exactCountCeiling,
): string {
  return count < exactBelow
    ? new Intl.NumberFormat(language).format(count)
    : t("mcp.thousands", {
        value: new Intl.NumberFormat(language, {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }).format(count / thousand),
      });
}

export type CountedKey = {
  [Key in MessageKey]: Key extends `${infer Root}.many`
    ? `${Root}.one` extends MessageKey
      ? Root
      : never
    : never;
}[MessageKey];

export function countedText(
  root: CountedKey,
  count: number,
  language: Language,
  t: Translate,
): string {
  return t(`${root}.${count === 1 ? "one" : "many"}` as MessageKey, {
    count: new Intl.NumberFormat(language).format(count),
  });
}
