import type { Translate } from "../i18n";
import type {
  SessionRow,
  ToolAccess,
  SessionPreviousAgent as WirePreviousAgent,
  SessionIssue as WireSessionIssue,
  SessionPullRequest as WireSessionPullRequest,
  SessionUsage as WireSessionUsage,
} from "../protocol/types";
import { validateSessionRow } from "../protocol/validators";
import { sessions } from "../verbs/families";
import { type FollowPlace, followPlacesOf } from "./followPlace";
import { type ChecksState, type ChecksTone, checksTone, type PullRequestState } from "./pr";
import { type SessionMCP, sessionMCPOf } from "./sessionMcp";
import { type SessionSurfaces, sessionSurfacesOf } from "./sessionSurfaces";
import { decodeJson, isRow, positiveNumber, type Row, text } from "./wire";

export type SessionStatus = SessionRow["status"];

export type PreviousAgentStatus = WirePreviousAgent["status"];

const previousAgentsLimit = 20;

export function previousAgentsCount(
  session: Pick<Session, "previousAgents" | "previousAgentsTotal">,
): { total: number; capped: boolean } {
  const listed = session.previousAgents.length;
  return session.previousAgentsTotal === undefined
    ? { total: listed, capped: listed >= previousAgentsLimit }
    : { total: Math.max(listed, session.previousAgentsTotal), capped: false };
}

export interface PreviousAgent {
  name: string;
  status: PreviousAgentStatus;
  endedAt: number | null;
  durationMilliseconds: number;
  cost: number;
}

export interface SessionUsage {
  cost: number;
  tokensIn: number;
  tokensOut: number;
  turns: number;
  costCap: number;
  tokenCap: number;
  startedAt: number | null;
  pausedReason: string;
  toolCalls: number;
  messages: number;
  lastTurnMs: number;
  lastReply: string;
  lastReplyAt?: number;
}

export interface SessionPullRequest {
  number: number;
  state: PullRequestState;
  draft: boolean;
  checks: ChecksState;
}

export interface SessionIssue {
  number: number;
  checked: number | null;
  total: number | null;
}

export type SessionRole = "review";

export interface Session {
  name: string;
  agent: string;
  project: string;
  status: SessionStatus;
  worktree: string;
  host: string;
  branch: string;
  account: string;
  gateways: string[];
  task: string;
  title: string;
  brief: string;
  parent: string;
  usage: SessionUsage | null;
  previousAgents: PreviousAgent[];
  toolAccess: ToolAccess | null;
  pullRequest: SessionPullRequest | null;
  issue: SessionIssue | null;
  openPullRequests?: number;
  role?: SessionRole;
  activity?: string;
  taskDone?: boolean;
  stoppedWithTurn?: boolean;
  turnStartedAt?: number;
  previousAgentsTotal?: number;
  follows?: FollowPlace[];
  surfaces?: SessionSurfaces;
  mcp?: SessionMCP;
}

type AnnouncedFields = Pick<
  Session,
  | "openPullRequests"
  | "role"
  | "activity"
  | "taskDone"
  | "stoppedWithTurn"
  | "turnStartedAt"
  | "previousAgentsTotal"
  | "follows"
  | "surfaces"
  | "mcp"
>;

function instant(value: string | undefined): number | null {
  if (value === undefined) {
    return null;
  }
  const milliseconds = Date.parse(value);
  return Number.isNaN(milliseconds) ? null : milliseconds;
}

export function keyedPreviousAgents(
  agents: readonly PreviousAgent[],
): { key: string; agent: PreviousAgent }[] {
  const seen = new Map<string, number>();
  return agents.map((agent) => {
    const identity = `${agent.name}\n${agent.endedAt ?? ""}`;
    const rank = seen.get(identity) ?? 0;
    seen.set(identity, rank + 1);
    return { key: `${identity}\n${rank}`, agent };
  });
}

function previousAgentOf(agent: WirePreviousAgent): PreviousAgent {
  return {
    name: agent.name,
    status: agent.status,
    endedAt: instant(agent.ended_at),
    durationMilliseconds: agent.duration_ms ?? 0,
    cost: agent.cost ?? 0,
  };
}

function usageOf(usage: WireSessionUsage): SessionUsage {
  const lastReplyAt = isRow(usage) ? instant(text(usage, "last_reply_at")) : null;
  return {
    cost: usage.cost ?? 0,
    tokensIn: usage.tokens_in ?? 0,
    tokensOut: usage.tokens_out ?? 0,
    turns: usage.turns ?? 0,
    costCap: usage.cost_cap ?? 0,
    tokenCap: usage.token_cap ?? 0,
    startedAt: instant(usage.started_at),
    pausedReason: usage.paused_reason ?? "",
    toolCalls: usage.tool_calls ?? 0,
    messages: usage.messages ?? 0,
    lastTurnMs: usage.last_turn_ms ?? 0,
    lastReply: usage.last_reply ?? "",
    ...(lastReplyAt === null ? {} : { lastReplyAt }),
  };
}

function pullRequestOf(pullRequest: WireSessionPullRequest): SessionPullRequest {
  return {
    number: pullRequest.number,
    state: pullRequest.state,
    draft: pullRequest.draft,
    checks: pullRequest.checks ?? "unknown",
  };
}

function issueOf(issue: WireSessionIssue): SessionIssue {
  const { number, checked, total } = issue;
  if (checked === undefined || total === undefined || checked > total) {
    return { number, checked: null, total: null };
  }
  return { number, checked, total };
}

function announcedOf(row: Row): AnnouncedFields {
  const openPullRequests = positiveNumber(row, "openPullRequests");
  const activity = text(row, "activity");
  const turnStartedAt = instant(text(row, "turnStartedAt"));
  const previousAgentsTotal = positiveNumber(row, "previousAgentsTotal");
  const follows = followPlacesOf(row);
  const surfaces = sessionSurfacesOf(row);
  const mcp = sessionMCPOf(row);
  return {
    ...(openPullRequests === 0 ? {} : { openPullRequests }),
    ...(row.role === "review" ? { role: "review" } : {}),
    ...(activity === "" ? {} : { activity }),
    ...(row.taskDone === true ? { taskDone: true } : {}),
    ...(row.stoppedWithTurn === true ? { stoppedWithTurn: true } : {}),
    ...(turnStartedAt === null ? {} : { turnStartedAt }),
    ...(previousAgentsTotal === 0 ? {} : { previousAgentsTotal }),
    ...(follows.length === 0 ? {} : { follows }),
    ...(surfaces === null ? {} : { surfaces }),
    ...(mcp === null ? {} : { mcp }),
  };
}

function sessionOf(row: SessionRow & Row): Session {
  return {
    name: row.name,
    agent: row.agent,
    project: row.project,
    status: row.status,
    worktree: row.worktree,
    host: row.host,
    branch: row.branch,
    account: row.account,
    gateways: row.gateways,
    task: row.task ?? "",
    title: "",
    brief: row.brief ?? "",
    parent: row.parent ?? "",
    usage: row.usage === undefined ? null : usageOf(row.usage),
    previousAgents: (row.previousAgents ?? []).map(previousAgentOf),
    toolAccess: row.toolAccess ?? null,
    pullRequest: row.pullRequest === undefined ? null : pullRequestOf(row.pullRequest),
    issue: row.issue === undefined ? null : issueOf(row.issue),
    ...announcedOf(row),
  };
}

export interface SessionListing {
  sessions: Session[];
  skipped: number;
}

export function parseSessionListing(json: string): SessionListing | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const rows = decoded.filter((row): row is SessionRow & Row => validateSessionRow(row));
  return { sessions: rows.map(sessionOf), skipped: decoded.length - rows.length };
}

export function skippedNoticeOf(
  count: number,
): { key: "sessions.skipped.one" | "sessions.skipped.many"; params: { count: number } } | null {
  if (count === 0) {
    return null;
  }
  return { key: count === 1 ? "sessions.skipped.one" : "sessions.skipped.many", params: { count } };
}

export function isOpen(session: Session): boolean {
  return session.status !== "archived";
}

function startedOrZero(session: Session): number {
  return session.usage?.startedAt ?? 0;
}

export function sortRecent(sessions: Session[]): Session[] {
  return [...sessions].sort((left, right) => startedOrZero(right) - startedOrZero(left));
}

export function byLaunch(left: Session, right: Session): number {
  return startedOrZero(left) - startedOrZero(right) || left.name.localeCompare(right.name);
}

export function titleOf(session: Session): string {
  if (session.title !== "") {
    return session.title;
  }
  return session.task === "" ? session.name : session.task;
}

const shortTitleLength = 24;

export function shortTitleOf(session: Session): string {
  const [first = "", ...words] = titleOf(session).split(" ");
  let short = first;
  for (const word of words) {
    const next = `${short} ${word}`;
    if (next.length > shortTitleLength) {
      break;
    }
    short = next;
  }
  return short;
}

export function withTitles(sessions: Session[], titleOfName: (name: string) => string): Session[] {
  let titled: Session[] | null = null;
  for (let index = 0; index < sessions.length; index += 1) {
    const session = sessions[index];
    if (session === undefined) {
      continue;
    }
    const title = titleOfName(session.name);
    if (titled === null && session.title === title) {
      continue;
    }
    titled ??= sessions.slice();
    titled[index] = session.title === title ? session : { ...session, title };
  }
  return titled ?? sessions;
}

export type StatusTone = "info" | "warn" | "di";

const statusTones: Record<SessionStatus, StatusTone> = {
  running: "info",
  paused: "warn",
  archived: "di",
};

export function statusTone(status: SessionStatus): StatusTone {
  return statusTones[status];
}

export interface PullRequestMark {
  number: string | null;
  tone: ChecksTone;
  showsCiFailed: boolean;
}

export function isPullRequestOpen(pullRequest: SessionPullRequest): boolean {
  return pullRequest.state === "open" && pullRequest.draft !== true;
}

export function isPullRequestInProgress(pullRequest: SessionPullRequest): boolean {
  return pullRequest.state === "open" && pullRequest.checks !== "failed";
}

function markToneOf(pullRequest: SessionPullRequest): ChecksTone {
  if (pullRequest.state !== "open") {
    return "di";
  }
  if (pullRequest.draft === true || pullRequest.checks === "none") {
    return "sage";
  }
  return checksTone(pullRequest.checks);
}

export function pullRequestMarkOf(
  session: Session,
  awaitingApproval: boolean,
): PullRequestMark | null {
  const pullRequest = session.pullRequest;
  if (pullRequest === null) {
    return null;
  }
  const failing = isPullRequestOpen(pullRequest) && pullRequest.checks === "failed";
  const showsCiFailed = failing && !awaitingApproval;
  return {
    number: showsCiFailed ? null : String(pullRequest.number),
    tone: markToneOf(pullRequest),
    showsCiFailed,
  };
}

export function listedChecksOf(session: Session): { number: number; checks: ChecksState } | null {
  const pullRequest = session.pullRequest;
  if (pullRequest === null) {
    return null;
  }
  return { number: pullRequest.number, checks: pullRequest.checks };
}

export const sessionListVerb = sessions.read("list", parseSessionListing);

export function hostTextOf(session: Pick<Session, "host" | "worktree">, t: Translate): string {
  const host = session.host === "" ? t("composer.hostLocal") : session.host;
  return session.worktree === "" ? host : t("panel.hostWorktree", { host });
}
