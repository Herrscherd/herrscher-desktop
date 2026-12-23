import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { list, read } from "../verbs/call";
import {
  agentList,
  approveList,
  approveRules,
  connectionList,
  connectionLog,
  deviceList,
  hostList,
  mcpWeight,
  modelsList,
  sessionList,
  skillList,
  usageLimits,
  usageSpend,
  worktreeBranches,
  worktreeList,
} from "../verbs/catalog";
import { parseHostNames } from "./agentCreation";
import { type AgentOption, parseAgentList } from "./agents";
import {
  type ApprovalRecord,
  type MonthSpend,
  orderRulesByDecision,
  parseApprovalRules,
  parseMonthSpend,
  parseSpendReport,
  type ScopedRule,
  type SpendReport,
  scopeGlobalRules,
  scopeSessionRules,
} from "./approvals";
import { settleLimited } from "./concurrency";
import { type HostRow, parseHostRows } from "./hosts";
import type { Listing, Reading } from "./listing";
import { type MCPServerRow, parseMCPServers } from "./mcp";
import { type ModelOption, parseModelList } from "./models";
import {
  type ApprovalRequest,
  type ConnectionCall,
  type ConnectionJournal,
  type ConnectionShare,
  type DeviceListing,
  journalReadWidth,
  journalRowLimit,
  mergeJournal,
  parseApprovalRequests,
  parseConnectionCalls,
  parseConnectionIds,
  parseDeviceListing,
  parseShares,
} from "./privacy";
import { type AccountLimits, parseUsageLimits } from "./providers";
import { isOpen, parseSessionList, type Session } from "./sessions";
import { parseSkillList, type SkillOption } from "./skills";
import { type BranchList, parseBranches, parseWorktreeList, type WorktreeRow } from "./worktrees";

export function loadWorktrees(language: Language): Promise<Listing<WorktreeRow>> {
  return list(worktreeList, {}, language, parseWorktreeList);
}

export function loadBranches(language: Language, project: string): Promise<Reading<BranchList>> {
  return read(worktreeBranches, { project }, language, parseBranches);
}

export function loadModels(language: Language): Promise<Listing<ModelOption>> {
  return list(modelsList, {}, language, parseModelList);
}

export function loadAgents(language: Language): Promise<Listing<AgentOption>> {
  return list(agentList, {}, language, parseAgentList);
}

export function loadSkills(language: Language): Promise<Listing<SkillOption>> {
  return list(skillList, {}, language, parseSkillList);
}

export function loadHosts(language: Language): Promise<Listing<string>> {
  return list(hostList, {}, language, parseHostNames);
}

export function loadHostRows(language: Language): Promise<Listing<HostRow>> {
  return list(hostList, {}, language, parseHostRows);
}

export function loadSessionRows(language: Language): Promise<Listing<Session>> {
  return list(sessionList, {}, language, parseSessionList);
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

export function loadMCPServers(
  language: Language,
  agent: string,
): Promise<Reading<MCPServerRow[]>> {
  return read(mcpWeight, { agent }, language, parseMCPServers);
}

export function loadUsageLimits(language: Language): Promise<Reading<AccountLimits[]>> {
  return read(usageLimits, {}, language, parseUsageLimits);
}

export function loadApprovalRules(language: Language): Promise<Listing<ApprovalRecord>> {
  return list(approveRules, {}, language, parseApprovalRules);
}

export function loadSessionRules(
  language: Language,
  session: string,
): Promise<Listing<ApprovalRecord>> {
  return list(approveRules, { session }, language, parseApprovalRules);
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
    list(sessionList, {}, language, parseSessionList),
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
  return { ok: true, value: { rules: orderRulesByDecision(rules), unreadable } };
}

export function loadSpendLastDay(language: Language): Promise<Reading<SpendReport>> {
  return read(usageSpend, { range: "24h" }, language, parseSpendReport);
}

export function loadSpendMonth(language: Language): Promise<Reading<MonthSpend>> {
  return read(usageSpend, { range: "month" }, language, parseMonthSpend);
}

export function loadDeviceListing(language: Language): Promise<Reading<DeviceListing>> {
  return read(deviceList, {}, language, parseDeviceListing);
}

export function loadConnectionShares(language: Language): Promise<Listing<ConnectionShare>> {
  return list(connectionList, { shared: true }, language, parseShares);
}

export function loadApprovalRequests(language: Language): Promise<Listing<ApprovalRequest>> {
  return list(approveList, {}, language, parseApprovalRequests);
}

export async function loadConnectionJournal(
  language: Language,
): Promise<Reading<ConnectionJournal>> {
  const connections = await list(connectionList, {}, language, parseConnectionIds);
  if (!connections.ok) {
    return connections;
  }
  const logs = await settleLimited(connections.items, journalReadWidth, (id) =>
    list(connectionLog, { ref: id, limit: journalRowLimit }, language, parseConnectionCalls),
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
