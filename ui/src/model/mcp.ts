import type { Language, MessageKey, Translate } from "../i18n";
import { list } from "../verbs/call";
import { family, text as textParam } from "../verbs/declare";
import type { Notice, StateTone } from "./health";
import type { Listing, Reading } from "./listing";
import { decodeJson, isRow, type Row, text } from "./wire";

const coreGroup = "core";
const noServersReply = "null";
const selfToolsName = "self-tools";

export interface SelfTools {
  enabled: boolean;
  exposure: string;
  tools: number;
  schemaBytes: number;
}

export type SelfToolsCheck = { kind: "absent" } | { kind: "present"; facts: SelfTools };

export interface MCPServerRow {
  name: string;
  transport: string;
  measured: boolean;
  tools: number;
  tokens: number;
  cause: string;
}

export type MCPStatus = "pending" | "connected" | "failed" | "disabled";

export type MCPRuleWord = "auto" | "ask" | "never";

const statuses: readonly MCPStatus[] = ["pending", "connected", "failed", "disabled"];
const ruleWords: readonly MCPRuleWord[] = ["auto", "ask", "never"];
const disabledStatus: MCPStatus = "disabled";
const disabledCause = "disabled";
const unusedCause = "unused";
const trackedImportNoticeCode = 129;

export interface MCPWeight {
  tools: number;
  tokens: number;
  toolNames: string[];
}

export interface MCPRegistryRow {
  name: string;
  transport: string;
  command: string;
  url: string;
  status: MCPStatus;
  cause: string;
  journal: string;
  owner: string;
  origin: string;
  oauth: boolean;
  toolRules: Record<string, MCPRuleWord>;
  weight: MCPWeight | null;
  defaultUse: boolean;
  description?: string;
}

export function selfToolsCheckOf(checks: unknown[]): SelfToolsCheck | null {
  const check = checks.find(
    (row: unknown) =>
      isRow(row) && text(row, "group") === coreGroup && text(row, "name") === selfToolsName,
  );
  if (!isRow(check) || !isRow(check.self_tools)) {
    return { kind: "absent" };
  }
  const selfTools = check.self_tools;
  if (
    typeof selfTools.enabled !== "boolean" ||
    typeof selfTools.tools !== "number" ||
    typeof selfTools.schema_bytes !== "number" ||
    text(selfTools, "exposure") === ""
  ) {
    return null;
  }
  return {
    kind: "present",
    facts: {
      enabled: selfTools.enabled,
      exposure: text(selfTools, "exposure"),
      tools: selfTools.tools,
      schemaBytes: selfTools.schema_bytes,
    },
  };
}

export function parseMCPServers(json: string): MCPServerRow[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const servers: MCPServerRow[] = [];
  for (const row of decoded) {
    if (!isRow(row)) {
      return null;
    }
    const name = text(row, "name");
    if (
      name === "" ||
      typeof row.measured !== "boolean" ||
      typeof row.tools !== "number" ||
      typeof row.tokens !== "number"
    ) {
      return null;
    }
    servers.push({
      name,
      transport: text(row, "transport"),
      measured: row.measured,
      tools: row.tools,
      tokens: row.tokens,
      cause: text(row, "cause"),
    });
  }
  return servers;
}

function optionalText(row: Row, key: string): string | null {
  const value = row[key];
  if (value === undefined) {
    return "";
  }
  return typeof value === "string" ? value : null;
}

function parseWeight(value: unknown): MCPWeight | null | undefined {
  if (value === undefined || value === null) {
    return null;
  }
  if (!isRow(value) || typeof value.tools !== "number" || typeof value.tokens !== "number") {
    return undefined;
  }
  const names = value.tool_names;
  if (
    names !== undefined &&
    (!Array.isArray(names) || names.some((name) => typeof name !== "string"))
  ) {
    return undefined;
  }
  return {
    tools: value.tools,
    tokens: value.tokens,
    toolNames: Array.isArray(names)
      ? names.filter((name): name is string => typeof name === "string")
      : [],
  };
}

function parseToolRules(value: unknown): Record<string, MCPRuleWord> | undefined {
  if (value === undefined) {
    return {};
  }
  if (!isRow(value)) {
    return undefined;
  }
  const rules: Record<string, MCPRuleWord> = {};
  for (const [tool, word] of Object.entries(value)) {
    const rule = ruleWords.find((candidate) => candidate === word);
    if (rule === undefined) {
      return undefined;
    }
    rules[tool] = rule;
  }
  return rules;
}

function parseDefaultUse(value: unknown): boolean | undefined {
  if (value === undefined) {
    return false;
  }
  return typeof value === "boolean" ? value : undefined;
}

function parseRegistryRow(row: Row): MCPRegistryRow | null {
  const name = text(row, "name");
  const status = statuses.find((candidate) => candidate === row.status);
  const command = optionalText(row, "command");
  const url = optionalText(row, "url");
  const cause = optionalText(row, "cause");
  const journal = optionalText(row, "journal");
  const owner = optionalText(row, "owner");
  const origin = optionalText(row, "origin");
  const description = text(row, "description");
  const weight = parseWeight(row.weight);
  const toolRules = parseToolRules(row.tool_rules);
  const defaultUse = parseDefaultUse(row.default_use);
  if (
    name === "" ||
    typeof row.transport !== "string" ||
    status === undefined ||
    command === null ||
    url === null ||
    cause === null ||
    journal === null ||
    owner === null ||
    origin === null ||
    weight === undefined ||
    toolRules === undefined ||
    defaultUse === undefined ||
    (row.oauth !== undefined && row.oauth !== null && !isRow(row.oauth))
  ) {
    return null;
  }
  return {
    name,
    transport: row.transport,
    command,
    url,
    status,
    cause,
    journal,
    owner,
    origin,
    oauth: isRow(row.oauth),
    toolRules,
    weight,
    defaultUse,
    ...(description === "" ? {} : { description }),
  };
}

export function parseMCPRegistry(json: string): MCPRegistryRow[] | null {
  if (json.trim() === noServersReply) {
    return [];
  }
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const servers: MCPRegistryRow[] = [];
  for (const row of decoded) {
    if (!isRow(row)) {
      return null;
    }
    const server = parseRegistryRow(row);
    if (server === null) {
      return null;
    }
    servers.push(server);
  }
  return servers;
}

const mcpListVerb = family("mcp").read("list", parseMCPRegistry, { json: true });

export function loadMCPRegistry(language: Language): Promise<Listing<MCPRegistryRow>> {
  return list(mcpListVerb, {}, language);
}

export function isAttention(server: MCPRegistryRow): boolean {
  return server.status === "failed";
}

export type MCPFilterMode = "all" | "attention";

export function filterMCPRows(
  rows: readonly MCPRegistryRow[],
  query: string,
  mode: MCPFilterMode,
): MCPRegistryRow[] {
  const needle = query.trim().toLocaleLowerCase();
  return rows.filter(
    (server) =>
      (mode === "all" || isAttention(server)) &&
      (needle === "" ||
        server.name.toLocaleLowerCase().includes(needle) ||
        server.transport.toLocaleLowerCase().includes(needle)),
  );
}

export function exposureKey(exposure: string): MessageKey | null {
  switch (exposure) {
    case "core":
      return "mcp.self.exposure.core";
    case "all":
      return "mcp.self.exposure.all";
    default:
      return null;
  }
}

export function serverNote(server: MCPServerRow): MessageKey {
  switch (server.cause) {
    case "not_started":
      return "mcp.server.notStarted";
    case "not_stdio":
      return "mcp.server.notStdio";
    case disabledCause:
      return "mcp.server.disabled";
    case unusedCause:
      return "mcp.server.unused";
    default:
      return "mcp.server.unmeasured";
  }
}

export interface ServerState {
  tone: StateTone;
  label: MessageKey;
  params: Record<string, string>;
}

export function serverState(server: MCPServerRow, language: Language): ServerState {
  if (server.cause === "start") {
    return { tone: "err", label: "mcp.state.failed", params: {} };
  }
  if (server.cause === "not_stdio") {
    return { tone: "idle", label: "mcp.state.remote", params: {} };
  }
  if (server.cause === "not_started") {
    return { tone: "idle", label: "mcp.state.notStarted", params: {} };
  }
  if (server.cause === disabledCause) {
    return { tone: "idle", label: "mcp.state.disabled", params: {} };
  }
  if (server.measured) {
    return {
      tone: "ok",
      label: "mcp.state.measured",
      params: { count: formatCount(language, server.tools) },
    };
  }
  return { tone: "warn", label: "mcp.state.unmeasured", params: {} };
}

export function isWithheldCause(cause: string): boolean {
  return cause === disabledCause || cause === unusedCause;
}

function causeOf(server: MCPRegistryRow, weight: MCPServerRow | undefined): string {
  if (weight !== undefined && isWithheldCause(weight.cause)) {
    return weight.cause;
  }
  return server.status === disabledStatus ? disabledCause : server.cause;
}

export function serverRowOf(
  server: MCPRegistryRow,
  weight: MCPServerRow | undefined,
): MCPServerRow {
  return {
    name: server.name,
    transport: server.transport,
    measured: weight?.measured ?? false,
    tools: weight?.tools ?? 0,
    tokens: weight?.tokens ?? 0,
    cause: causeOf(server, weight),
  };
}

export function agentServerState(
  server: MCPRegistryRow,
  agent: string,
  read: Reading<MCPServerRow[]> | undefined,
  language: Language,
): ServerState {
  if (isAttention(server)) {
    return { tone: "err", label: "mcp.state.failed", params: {} };
  }
  if (agent === "") {
    return serverState(serverRowOf(server, undefined), language);
  }
  if (read === undefined) {
    return { tone: "idle", label: "mcp.state.loading", params: {} };
  }
  if (!read.ok) {
    return { tone: "idle", label: "mcp.state.unreadable", params: {} };
  }
  const weight = read.value.find((row) => row.name === server.name);
  if (weight === undefined || weight.cause === unusedCause) {
    return { tone: "idle", label: "mcp.state.unused", params: { agent } };
  }
  return serverState(serverRowOf(server, weight), language);
}

export function isKnownReading<T>(read: Reading<T> | undefined): boolean {
  return read?.ok === true;
}

export function isTrackedImportNotice(notice: Notice | null): boolean {
  return notice?.code === trackedImportNoticeCode;
}

export interface AvailabilityTally {
  available: number;
  total: number;
}

export function availabilityTally(
  agents: readonly string[],
  isAgentAvailable: (agent: string) => boolean,
  defaultUse: boolean,
): AvailabilityTally {
  const availableAgents = agents.filter(isAgentAvailable).length;
  return {
    available: availableAgents + (defaultUse ? 1 : 0),
    total: agents.length + 1,
  };
}

export const selfKey = "";
const addedOrigin = "";

export function resolveSelection(
  current: string,
  rows: readonly MCPRegistryRow[],
  selfPresent: boolean,
): string {
  const kept = current === selfKey ? selfPresent : rows.some((row) => row.name === current);
  if (kept) {
    return current;
  }
  return selfPresent ? selfKey : (rows[0]?.name ?? selfKey);
}

export function serverTools(server: MCPRegistryRow): string[] {
  const names = server.weight?.toolNames ?? [];
  return [...new Set([...names, ...Object.keys(server.toolRules)])].sort();
}

export function serverHost(server: MCPRegistryRow): string {
  if (server.url === "") {
    return server.command;
  }
  try {
    return new URL(server.url).host;
  } catch {
    return server.url;
  }
}

export type MCPOrigin = { kind: "added" } | { kind: "imported"; from: string };

export function originOf(server: MCPRegistryRow): MCPOrigin {
  return server.origin === addedOrigin
    ? { kind: "added" }
    : { kind: "imported", from: server.origin };
}

export function originText(server: MCPRegistryRow, translate: Translate): string {
  const origin = originOf(server);
  return origin.kind === "added"
    ? translate("mcp.origin.added")
    : translate("mcp.origin.imported", { from: origin.from });
}

const statusLooks: Record<MCPStatus, { tone: StateTone; label: MessageKey }> = {
  pending: { tone: "idle", label: "mcp.status.pending" },
  connected: { tone: "ok", label: "mcp.status.connected" },
  failed: { tone: "err", label: "mcp.state.failed" },
  disabled: { tone: "idle", label: "mcp.state.disabled" },
};

export function statusLook(status: MCPStatus): { tone: StateTone; label: MessageKey } {
  return statusLooks[status];
}

export function needsConnection(server: MCPRegistryRow): boolean {
  return server.url !== "" && server.status !== "connected";
}

export function formatCount(language: Language, value: number): string {
  return new Intl.NumberFormat(language).format(value);
}

export const mcpWeightVerb = family("mcp").read("weight", parseMCPServers, {
  json: true,
  params: { agent: textParam(true) },
});
