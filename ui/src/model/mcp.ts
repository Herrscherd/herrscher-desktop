import type { Language, MessageKey } from "../i18n";
import type { StateTone } from "./health";
import { decodeJson, isRow, text } from "./wire";

const coreGroup = "core";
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

export function parseSelfToolsCheck(json: string): SelfToolsCheck | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded.checks)) {
    return null;
  }
  const check = decoded.checks.find(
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

export function serverNote(server: MCPServerRow): MessageKey {
  switch (server.cause) {
    case "not_started":
      return "mcp.server.notStarted";
    case "not_stdio":
      return "mcp.server.notStdio";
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
  if (server.measured) {
    return {
      tone: "ok",
      label: "mcp.state.measured",
      params: { count: formatCount(language, server.tools) },
    };
  }
  return { tone: "warn", label: "mcp.state.unmeasured", params: {} };
}

export function formatCount(language: Language, value: number): string {
  return new Intl.NumberFormat(language).format(value);
}
