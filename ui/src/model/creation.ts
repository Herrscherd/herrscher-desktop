import type { Language } from "../i18n";
import { parseHostNames } from "./agentCreation";
import { type AgentOption, parseAgentList } from "./agents";
import {
  type ApprovalRule,
  parseApprovalRules,
  parseSpendReport,
  type SpendReport,
} from "./approvals";
import { settleLimited } from "./concurrency";
import { type HealthSnapshot, parseGatewayKinds, parseHealth } from "./health";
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
  type ConnectionCall,
  type ConnectionJournal,
  type ConnectionShare,
  connectionLogArgs,
  type DeviceListing,
  journalReadWidth,
  mergeJournal,
  parseApprovalRequests,
  parseConnectionCalls,
  parseConnectionIds,
  parseDeviceListing,
  parseShares,
} from "./privacy";
import { type ProjectRow, parseProjectList } from "./projects";
import { type AccountLimits, parseUsageLimits } from "./providers";
import { parseSkillList, type SkillOption } from "./skills";
import { type BranchList, parseBranches, parseWorktreeList, type WorktreeRow } from "./worktrees";

export function loadWorktrees(language: Language): Promise<Listing<WorktreeRow>> {
  return listing(["worktree", "list", "--json"], language, parseWorktreeList, "worktree list");
}

export function loadBranches(language: Language, project: string): Promise<Reading<BranchList>> {
  return reading(
    ["worktree", "branches", `--project=${project}`, "--json"],
    language,
    parseBranches,
    "worktree branches",
  );
}

export function loadModels(language: Language): Promise<Listing<ModelOption>> {
  return listing(["models", "list", "--json"], language, parseModelList, "models list");
}

export function loadAgents(language: Language): Promise<Listing<AgentOption>> {
  return listing(["agent", "list", "--json"], language, parseAgentList, "agent list");
}

export function loadSkills(language: Language): Promise<Listing<SkillOption>> {
  return listing(["skill", "list", "--json"], language, parseSkillList, "skill list");
}

export function loadHosts(language: Language): Promise<Listing<string>> {
  return listing(["host", "list", "--json"], language, parseHostNames, "host list");
}

export function loadHostRows(language: Language): Promise<Listing<HostRow>> {
  return listing(["host", "list", "--json"], language, parseHostRows, "host list");
}

export function loadProjects(language: Language): Promise<Listing<ProjectRow>> {
  return listing(["project", "list", "--json"], language, parseProjectList, "project list");
}

export function loadGatewayKinds(language: Language): Promise<Reading<string[]>> {
  return reading(["health", "--json"], language, parseGatewayKinds, "health");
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

export function loadConnectionShares(language: Language): Promise<Listing<ConnectionShare>> {
  return listing(
    ["connection", "list", "--shared", "--json"],
    language,
    parseShares,
    "connection list --shared",
  );
}

export function loadApprovalRequests(language: Language): Promise<Listing<ApprovalRequest>> {
  return listing(["approve", "list", "--json"], language, parseApprovalRequests, "approve list");
}

export async function loadConnectionJournal(
  language: Language,
): Promise<Reading<ConnectionJournal>> {
  const connections = await listing(
    ["connection", "list", "--json"],
    language,
    parseConnectionIds,
    "connection list",
  );
  if (!connections.ok) {
    return connections;
  }
  const logs = await settleLimited(connections.items, journalReadWidth, (id) =>
    listing(connectionLogArgs(id), language, parseConnectionCalls, "connection log"),
  );
  const readable: ConnectionCall[][] = [];
  let denied = 0;
  let unreadable = 0;
  for (const log of logs) {
    if (log.status === "fulfilled" && log.value.ok) {
      readable.push(log.value.items);
    } else if (isRightsRefusal(log)) {
      denied += 1;
    } else {
      unreadable += 1;
    }
  }
  return { ok: true, value: { calls: mergeJournal(readable), denied, unreadable } };
}

function isRightsRefusal(log: PromiseSettledResult<Listing<ConnectionCall>>): boolean {
  return (
    log.status === "fulfilled" && !log.value.ok && log.value.failure.code === "command_refused"
  );
}
