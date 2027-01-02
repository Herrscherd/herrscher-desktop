import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { list, read } from "../verbs/call";
import { loadAccountIdentities, withIdentities } from "./accountIdentity";
import { type AgentOption, agentListVerb } from "./agents";
import {
  type ApprovalRecord,
  approveRulesVerb,
  type MonthSpend,
  orderRulesByDecision,
  type ScopedRule,
  type SpendReport,
  scopeGlobalRules,
  scopeSessionRules,
  spendLastDayVerb,
  spendMonthVerb,
} from "./approvals";
import { settleLimited } from "./concurrency";
import {
  type Editor,
  type EditorSettings,
  editorDetectVerb,
  editorListVerb,
  editorSettingsVerb,
} from "./editors";
import {
  type ForgeIssue,
  type ForgePull,
  forgeIssuesVerb,
  forgePullsVerb,
  isOpenItem,
} from "./forge";
import { type HostRow, hostRowsVerb } from "./hosts";
import type { Listing, Reading } from "./listing";
import { type MCPServerRow, mcpWeightVerb } from "./mcp";
import { type ModelOption, modelListVerb } from "./models";
import {
  type ApprovalRequest,
  approveListVerb,
  type ConnectionCall,
  type ConnectionJournal,
  type ConnectionShare,
  connectionIdsVerb,
  connectionLogVerb,
  connectionSharesVerb,
  type DeviceListing,
  deviceListVerb,
  journalReadWidth,
  journalRowLimit,
  mergeJournal,
} from "./privacy";
import {
  type AccessEvent,
  accessEventFromCall,
  type PrivacySettings,
  privacyJournalVerb,
  privacySharesVerb,
  privacyShowVerb,
  type SharedItem,
  sharedFromConnection,
} from "./privacySettings";
import { type ProjectRow, projectListVerb } from "./projects";
import { type AccountLimits, usageLimitsVerb } from "./providers";
import { isOpen, type SessionListing, sessionListVerb } from "./sessions";
import { type SkillOption, skillListVerb } from "./skills";
import {
  type SurfaceDevice,
  type SurfaceSettings,
  surfaceDevicesVerb,
  surfaceSettingsVerb,
} from "./surfaceSettings";
import { type WorktreeRules, worktreeRulesVerb } from "./worktreeRules";
import {
  type BranchList,
  type WorktreeRow,
  worktreeBranchesVerb,
  worktreeListVerb,
} from "./worktrees";

export function loadWorktrees(language: Language): Promise<Listing<WorktreeRow>> {
  return list(worktreeListVerb, {}, language);
}

export function loadBranches(
  language: Language,
  project: string,
  repo?: string,
): Promise<Reading<BranchList>> {
  return read(worktreeBranchesVerb, { project, repo }, language);
}

const branchReadWidth = 4;

export interface ProjectBranches {
  projects: ProjectRow[];
  branches: Reading<BranchList[]>;
}

export async function loadProjectBranches(language: Language): Promise<Reading<ProjectBranches>> {
  const projects = await list(projectListVerb, {}, language);
  if (!projects.ok) {
    return projects;
  }
  const owners = new Map<string, string>();
  for (const { name, repos } of projects.items) {
    for (const repo of repos) {
      owners.set(repo, owners.get(repo) ?? name);
    }
  }
  const settled = await settleLimited([...owners], branchReadWidth, ([repo, project]) =>
    loadBranches(language, project, repo),
  );
  const readings = settled.map((outcome) => {
    if (outcome.status === "rejected") {
      throw outcome.reason;
    }
    return outcome.value;
  });
  return { ok: true, value: { projects: projects.items, branches: allReadings(readings) } };
}

function allReadings<T>(readings: readonly Reading<T>[]): Reading<T[]> {
  const values: T[] = [];
  for (const reading of readings) {
    if (!reading.ok) {
      return reading;
    }
    values.push(reading.value);
  }
  return { ok: true, value: values };
}

export function loadWorktreeRules(
  language: Language,
  project: string,
): Promise<Reading<WorktreeRules>> {
  return read(worktreeRulesVerb, { project }, language);
}

async function openOnly<T extends Parameters<typeof isOpenItem>[0]>(
  listing: Promise<Listing<T>>,
): Promise<Listing<T>> {
  const read = await listing;
  return read.ok ? { ...read, items: read.items.filter(isOpenItem) } : read;
}

export function loadIssues(language: Language, project: string): Promise<Listing<ForgeIssue>> {
  return openOnly(list(forgeIssuesVerb, { project }, language));
}

export function loadPulls(language: Language, project: string): Promise<Listing<ForgePull>> {
  return openOnly(list(forgePullsVerb, { project }, language));
}

export function loadModels(language: Language): Promise<Listing<ModelOption>> {
  return list(modelListVerb, {}, language);
}

export function loadAgents(language: Language): Promise<Listing<AgentOption>> {
  return list(agentListVerb, {}, language);
}

export function loadSkills(language: Language): Promise<Listing<SkillOption>> {
  return list(skillListVerb, {}, language);
}

export function loadHostRows(language: Language): Promise<Listing<HostRow>> {
  return list(hostRowsVerb, {}, language);
}

export function loadSessionRows(language: Language): Promise<Reading<SessionListing>> {
  return read(sessionListVerb, {}, language);
}

export function sessionHostsOf(sessions: Reading<SessionListing>): Listing<string> {
  if (!sessions.ok) {
    return sessions;
  }
  return {
    ok: true,
    items: sessions.value.sessions
      .filter((session) => session.status !== "archived")
      .map((session) => session.host),
  };
}

export function loadMCPServers(
  language: Language,
  agent: string,
): Promise<Reading<MCPServerRow[]>> {
  return read(mcpWeightVerb, { agent }, language);
}

export async function loadUsageLimits(language: Language): Promise<Reading<AccountLimits[]>> {
  const [usage, identities] = await Promise.all([
    read(usageLimitsVerb, {}, language),
    loadAccountIdentities(language),
  ]);
  return usage.ok ? { ok: true, value: withIdentities(usage.value, identities) } : usage;
}

export function loadApprovalRules(language: Language): Promise<Listing<ApprovalRecord>> {
  return list(approveRulesVerb, {}, language);
}

export function loadSessionRules(
  language: Language,
  session: string,
): Promise<Listing<ApprovalRecord>> {
  return list(approveRulesVerb, { session }, language);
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
  const [global, listing] = await Promise.all([
    loadApprovalRules(language),
    loadSessionRows(language),
  ]);
  if (!global.ok) {
    return global;
  }
  if (!listing.ok) {
    return listing;
  }
  const open = listing.value.sessions.filter(isOpen);
  const settled = await settleInBatches(open, sessionRulesConcurrency, (session) =>
    loadSessionRules(language, session.name),
  );
  const rules: ScopedRule[] = scopeGlobalRules(global.items);
  const unreadable: UnreadableSession[] = Array.from({ length: listing.value.skipped }, () => ({
    session: "",
    failure: { code: "session_row_dropped", detail: "" },
  }));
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
  return read(spendLastDayVerb, { range: "24h" }, language);
}

export function loadSpendMonth(language: Language): Promise<Reading<MonthSpend>> {
  return read(spendMonthVerb, { range: "month" }, language);
}

export function loadDeviceListing(language: Language): Promise<Reading<DeviceListing>> {
  return read(deviceListVerb, {}, language);
}

export function loadConnectionShares(language: Language): Promise<Listing<ConnectionShare>> {
  return list(connectionSharesVerb, { shared: true }, language);
}

export async function loadEditors(language: Language): Promise<Reading<Editor[]>> {
  const listed = await list(editorListVerb, {}, language);
  return listed.ok ? { ok: true, value: listed.items } : listed;
}

export function detectEditors(language: Language): Promise<Listing<Editor>> {
  return list(editorDetectVerb, {}, language);
}

export function loadEditorSettings(language: Language): Promise<Reading<EditorSettings>> {
  return read(editorSettingsVerb, {}, language);
}

export function loadSurfaceSettings(language: Language): Promise<Reading<SurfaceSettings>> {
  return read(surfaceSettingsVerb, {}, language);
}

export function loadSurfaceDevices(language: Language): Promise<Reading<SurfaceDevice[]>> {
  return read(surfaceDevicesVerb, {}, language);
}

export function loadPrivacySettings(language: Language): Promise<Reading<PrivacySettings>> {
  return read(privacyShowVerb, {}, language);
}

export async function loadSharedItems(language: Language): Promise<Reading<SharedItem[]>> {
  const shared = await list(privacySharesVerb, {}, language);
  if (shared.ok) {
    return { ok: true, value: shared.items };
  }
  const connections = await loadConnectionShares(language);
  return connections.ok
    ? { ok: true, value: connections.items.map(sharedFromConnection) }
    : connections;
}

export interface AccessJournal {
  events: AccessEvent[];
  denied: number;
  unreadable: number;
}

export async function loadAccessJournal(language: Language): Promise<Reading<AccessJournal>> {
  const journal = await list(privacyJournalVerb, {}, language);
  if (journal.ok) {
    return { ok: true, value: { events: journal.items, denied: 0, unreadable: 0 } };
  }
  const connections = await loadConnectionJournal(language);
  if (!connections.ok) {
    return connections;
  }
  const { calls, denied, unreadable } = connections.value;
  return { ok: true, value: { events: calls.map(accessEventFromCall), denied, unreadable } };
}

export function loadApprovalRequests(language: Language): Promise<Listing<ApprovalRequest>> {
  return list(approveListVerb, {}, language);
}

export async function loadConnectionJournal(
  language: Language,
): Promise<Reading<ConnectionJournal>> {
  const connections = await list(connectionIdsVerb, {}, language);
  if (!connections.ok) {
    return connections;
  }
  const logs = await settleLimited(connections.items, journalReadWidth, (id) =>
    list(connectionLogVerb, { ref: id, limit: journalRowLimit }, language),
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
