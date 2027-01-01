import type { Language, MessageKey, Translate } from "../i18n";
import { list } from "../verbs/call";
import { family, text as textParam } from "../verbs/declare";
import { type Notice, oneOf, type StateTone } from "./health";
import type { Listing, Reading } from "./listing";
import { isServerMark } from "./serverMark";
import { decodeJson, isRow, optionalCount, type Row, text, textList } from "./wire";

const coreGroup = "core";
const noServersReply = "null";
const selfToolsName = "self-tools";

export interface SelfTools {
  enabled: boolean;
  exposure: string;
  tools: number;
  schemaBytes: number;
  tokens: number | null;
  agents: string[];
  defaultUse: boolean;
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
const disabledCause = "disabled";
const unusedCause = "unused";
const trackedImportNoticeCode = 129;
const catalogSource = "catalog";

export interface MCPWeight {
  tools: number;
  tokens: number;
  toolNames: string[];
}

export const loadingModes = ["always", "on_demand"] as const;
export type MCPLoading = (typeof loadingModes)[number];

export interface MCPDisplay {
  name: string;
  icon: string | null;
  access: string;
  catalog: boolean;
}

export interface MCPTool {
  name: string;
  description: string;
  icon: string | null;
}

export interface MCPCalls {
  agent: string;
  week: number;
  total: number;
  topTool: string;
}

export interface MCPRegistryRow {
  name: string;
  transport: string;
  command: string;
  args: string[];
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
  display: MCPDisplay | null;
  loading: MCPLoading | null;
  tools: MCPTool[];
  calls: MCPCalls[];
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
      tokens: optionalCount(selfTools, "tokens"),
      agents: textList(selfTools, "agents"),
      defaultUse: selfTools.default_use === true,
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

function markOf(row: Row): string | null {
  const icon = text(row, "icon");
  return isServerMark(icon) ? icon : null;
}

function displayOf(row: Row): MCPDisplay | null {
  return isRow(row.display)
    ? {
        name: text(row.display, "name"),
        icon: markOf(row.display),
        access: text(row.display, "access"),
        catalog: text(row.display, "source") === catalogSource,
      }
    : null;
}

function rowsIn(row: Row, key: string): Row[] {
  const value = row[key];
  return Array.isArray(value) ? value.filter(isRow) : [];
}

function toolsOf(row: Row): MCPTool[] {
  return rowsIn(row, "tools")
    .map((tool) => ({
      name: text(tool, "name"),
      description: text(tool, "description"),
      icon: markOf(tool),
    }))
    .filter((tool) => tool.name !== "");
}

function callsOf(row: Row): MCPCalls[] {
  return rowsIn(row, "calls").flatMap((calls) => {
    const agent = text(calls, "agent");
    const week = optionalCount(calls, "week");
    const total = optionalCount(calls, "total");
    return agent === "" || week === null || total === null
      ? []
      : [{ agent, week, total, topTool: text(calls, "top_tool") }];
  });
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
    args: textList(row, "args"),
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
    display: displayOf(row),
    loading: oneOf(text(row, "loading"), loadingModes),
    tools: toolsOf(row),
    calls: callsOf(row),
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

export function isWithheldCause(cause: string): boolean {
  return cause === disabledCause || cause === unusedCause;
}

export function isKnownReading<T>(read: Reading<T> | undefined): boolean {
  return read?.ok === true;
}

export function isTrackedImportNotice(notice: Notice | null): boolean {
  return notice?.code === trackedImportNoticeCode;
}

const addedOrigin = "";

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

export function formatCount(language: Language, value: number): string {
  return new Intl.NumberFormat(language).format(value);
}

export const mcpWeightVerb = family("mcp").read("weight", parseMCPServers, {
  json: true,
  params: { agent: textParam(true) },
});
