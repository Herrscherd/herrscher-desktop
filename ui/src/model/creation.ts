import { type Failure, runCommand } from "../daemon";
import type { Language } from "../i18n";
import { parseHostNames } from "./agentCreation";
import { type AgentOption, parseAgentList } from "./agents";
import {
  type ApprovalRule,
  parseApprovalRules,
  parseSpendReport,
  type ScopedRule,
  type SpendReport,
  scopeGlobalRules,
  scopeSessionRules,
} from "./approvals";
import { settleLimited } from "./concurrency";
import { type GatewayCheck, parseGatewayChecks } from "./gateways";
import {
  type HealthGroup,
  type HealthSnapshot,
  type KindCheck,
  parseHealth,
  parseKinds,
} from "./health";
import { type HostRow, parseHostRows } from "./hosts";
import { learnReadArgv, learnReadingOutcome } from "./learn";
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
import { isOpen, parseSessionList, type Session } from "./sessions";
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

export function loadSessionRows(language: Language): Promise<Listing<Session>> {
  return listing(["session", "list", "--json"], language, parseSessionList, "session list");
}

export function sessionHostsOf(sessions: Listing<Session>): Listing<string> {
  if (!sessions.ok) {
    return sessions;
  }
  return {
    ok: true,
    items: sessions.items
      .filter((session) => session.status !== "archived")
      .map((session) => session.host),
  };
}

export function loadProjects(language: Language): Promise<Listing<ProjectRow>> {
  return listing(["project", "list", "--json"], language, parseProjectList, "project list");
}

export function loadKinds(language: Language, group: HealthGroup): Promise<Reading<KindCheck[]>> {
  return reading(["health", "--json"], language, (json) => parseKinds(json, group), "health");
}

export async function loadGatewayKinds(language: Language): Promise<Reading<string[]>> {
  const kinds = await loadKinds(language, "gateways");
  if (!kinds.ok) {
    return kinds;
  }
  return {
    ok: true,
    value: kinds.value.filter((kind) => kind.state === "ok").map((kind) => kind.name),
  };
}

export function loadGatewayChecks(language: Language): Promise<Reading<GatewayCheck[]>> {
  return reading(["health", "--json"], language, parseGatewayChecks, "health");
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

export function loadSessionRules(
  language: Language,
  session: string,
): Promise<Listing<ApprovalRule>> {
  return listing(
    ["approve", "rules", `--session=${session}`, "--json"],
    language,
    parseApprovalRules,
    "approve rules",
  );
}

export interface UnreadableSession {
  session: string;
  failure: Failure;
}

export interface ScopedApprovalRules {
  rules: ScopedRule[];
  unreadable: UnreadableSession[];
}

const sessionRulesConcurrency = 4;

async function settleInBatches<T, R>(
  items: T[],
  size: number,
  task: (item: T) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const settled: PromiseSettledResult<R>[] = [];
  for (let start = 0; start < items.length; start += size) {
    settled.push(...(await Promise.allSettled(items.slice(start, start + size).map(task))));
  }
  return settled;
}

export async function loadScopedApprovalRules(
  language: Language,
): Promise<Reading<ScopedApprovalRules>> {
  const [global, sessions] = await Promise.all([
    loadApprovalRules(language),
    listing(["session", "list", "--json"], language, parseSessionList, "session list"),
  ]);
  if (!global.ok) {
    return global;
  }
  if (!sessions.ok) {
    return sessions;
  }
  const open = sessions.items.filter(isOpen);
  const settled = await settleInBatches(open, sessionRulesConcurrency, (session) =>
    loadSessionRules(language, session.name),
  );
  const rules: ScopedRule[] = scopeGlobalRules(global.items);
  const unreadable: UnreadableSession[] = [];
  settled.forEach((outcome, index) => {
    const session = open[index]?.name ?? "";
    if (outcome.status === "rejected") {
      unreadable.push({
        session,
        failure: { code: "pipe_broken", detail: String(outcome.reason) },
      });
    } else if (!outcome.value.ok) {
      unreadable.push({ session, failure: outcome.value.failure });
    } else {
      rules.push(...scopeSessionRules(session, outcome.value.items));
    }
  });
  return { ok: true, value: { rules, unreadable } };
}

export async function loadLearnSetting(language: Language): Promise<Reading<boolean>> {
  return learnReadingOutcome(await runCommand(learnReadArgv(), language));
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
