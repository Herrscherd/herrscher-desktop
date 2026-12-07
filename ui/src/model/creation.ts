import type { Language } from "../i18n";
import { parseHostNames } from "./agentCreation";
import { type AgentOption, parseAgentList } from "./agents";
import {
  type ApprovalRule,
  parseApprovalRules,
  parseSpendReport,
  type SpendReport,
} from "./approvals";
import { type HealthSnapshot, parseHealth } from "./health";
import { type HostRow, parseHostRows } from "./hosts";
import { type Listing, listing, type Reading, reading } from "./listing";
import {
  type MCPServerRow,
  parseMCPServers,
  parseSelfToolsCheck,
  type SelfToolsCheck,
} from "./mcp";
import { type ModelOption, parseModelList } from "./models";
import {
  type ApprovalRequest,
  type DeviceListing,
  parseApprovalRequests,
  parseDeviceListing,
} from "./privacy";
import { type AccountLimits, parseUsageLimits } from "./providers";

export function loadModels(language: Language): Promise<Listing<ModelOption>> {
  return listing(["models", "list", "--json"], language, parseModelList, "models list");
}

export function loadAgents(language: Language): Promise<Listing<AgentOption>> {
  return listing(["agent", "list", "--json"], language, parseAgentList, "agent list");
}

export function loadHosts(language: Language): Promise<Listing<string>> {
  return listing(["host", "list", "--json"], language, parseHostNames, "host list");
}

export function loadHostRows(language: Language): Promise<Listing<HostRow>> {
  return listing(["host", "list", "--json"], language, parseHostRows, "host list");
}

export function loadHealthSnapshot(language: Language): Promise<Reading<HealthSnapshot>> {
  return reading(["health", "--json"], language, parseHealth, "health");
}

export function loadSelfToolsCheck(language: Language): Promise<Reading<SelfToolsCheck>> {
  return reading(["health", "--json"], language, parseSelfToolsCheck, "health");
}

export function loadMCPServers(
  language: Language,
  agent: string,
): Promise<Reading<MCPServerRow[]>> {
  return reading(
    ["mcp", "weight", `--agent=${agent}`, "--json"],
    language,
    parseMCPServers,
    "mcp weight",
  );
}

export function loadUsageLimits(language: Language): Promise<Reading<AccountLimits[]>> {
  return reading(["usage", "--json"], language, parseUsageLimits, "usage");
}

export function loadApprovalRules(language: Language): Promise<Listing<ApprovalRule>> {
  return listing(["approve", "rules", "--json"], language, parseApprovalRules, "approve rules");
}

export function loadSpendLastDay(language: Language): Promise<Reading<SpendReport>> {
  return reading(["usage", "--range=24h"], language, parseSpendReport, "usage");
}

export function loadDeviceListing(language: Language): Promise<Reading<DeviceListing>> {
  return reading(["device", "list", "--json"], language, parseDeviceListing, "device list");
}

export function loadApprovalRequests(language: Language): Promise<Listing<ApprovalRequest>> {
  return listing(["approve", "list", "--json"], language, parseApprovalRequests, "approve list");
}
