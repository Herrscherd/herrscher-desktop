import { sessions } from "../verbs/families";
import {
  type ChecksState,
  type ChecksTone,
  checksStateOf,
  checksTone,
  type PullRequestState,
  pullRequestNumber,
} from "./pr";
import { isRow, type Row, text } from "./wire";

export type SessionStatus = "running" | "paused" | "archived";

export type PreviousAgentStatus = "replied" | "interrupted" | "open";

export const previousAgentsLimit = 20;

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
}

export interface SessionPullRequest {
  number: number;
  state: PullRequestState | null;
  draft: boolean | null;
  checks: ChecksState | null;
}

export interface SessionIssue {
  number: number;
  checked: number | null;
  total: number | null;
}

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
  pullRequest: SessionPullRequest | null;
  issue: SessionIssue | null;
}

function instant(row: Row, key: string): number | null {
  const value = row[key];
  if (typeof value !== "string") {
    return null;
  }
  const milliseconds = Date.parse(value);
  return Number.isNaN(milliseconds) ? null : milliseconds;
}

const statuses: readonly SessionStatus[] = ["running", "paused", "archived"];

const previousStatuses: readonly PreviousAgentStatus[] = ["replied", "interrupted", "open"];

const pullRequestStates: readonly PullRequestState[] = ["open", "closed", "merged", "unknown"];

function count(row: Row, key: string): number {
  const value = row[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function parseStatus(value: unknown): SessionStatus | null {
  return statuses.find((status) => status === value) ?? null;
}

function parsePreviousStatus(value: unknown): PreviousAgentStatus | null {
  return previousStatuses.find((status) => status === value) ?? null;
}

function parsePreviousAgent(value: unknown): PreviousAgent | null {
  if (!isRow(value)) {
    return null;
  }
  const name = text(value, "name");
  const status = parsePreviousStatus(value.status);
  if (name === "" || status === null) {
    return null;
  }
  return {
    name,
    status,
    endedAt: instant(value, "ended_at"),
    durationMilliseconds: count(value, "duration_ms"),
    cost: count(value, "cost"),
  };
}

function parsePullRequestState(value: unknown): PullRequestState | null {
  return pullRequestStates.find((state) => state === value) ?? null;
}

function parseSessionPullRequest(value: unknown): SessionPullRequest | null {
  if (!isRow(value)) {
    return null;
  }
  const number = pullRequestNumber(value);
  if (number === null) {
    return null;
  }
  return {
    number,
    state: parsePullRequestState(value.state),
    draft: typeof value.draft === "boolean" ? value.draft : null,
    checks: checksStateOf(value.checks),
  };
}

function wholeCount(row: Row, key: string): number | null {
  const value = row[key];
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

export function parseSessionIssue(value: unknown): SessionIssue | null {
  if (!isRow(value)) {
    return null;
  }
  const number = pullRequestNumber(value);
  if (number === null) {
    return null;
  }
  const checked = wholeCount(value, "checked");
  const total = wholeCount(value, "total");
  if (checked === null || total === null) {
    return { number, checked: null, total: null };
  }
  if (checked > total) {
    return null;
  }
  return { number, checked, total };
}

function parsePreviousAgents(value: unknown): PreviousAgent[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.map(parsePreviousAgent).filter((agent): agent is PreviousAgent => agent !== null);
}

function parseUsage(value: unknown): SessionUsage | null {
  if (!isRow(value)) {
    return null;
  }
  return {
    cost: count(value, "cost"),
    tokensIn: count(value, "tokens_in"),
    tokensOut: count(value, "tokens_out"),
    turns: count(value, "turns"),
    costCap: count(value, "cost_cap"),
    tokenCap: count(value, "token_cap"),
    startedAt: instant(value, "started_at"),
    pausedReason: text(value, "paused_reason"),
    toolCalls: count(value, "tool_calls"),
    messages: count(value, "messages"),
    lastTurnMs: count(value, "last_turn_ms"),
    lastReply: text(value, "last_reply"),
  };
}

function parseSession(value: unknown): Session | null {
  if (!isRow(value)) {
    return null;
  }
  const name = text(value, "name");
  const status = parseStatus(value.status);
  if (name === "" || status === null) {
    return null;
  }
  const gateways = Array.isArray(value.gateways)
    ? value.gateways.filter((gateway): gateway is string => typeof gateway === "string")
    : [];
  return {
    name,
    agent: text(value, "agent"),
    project: text(value, "project"),
    status,
    worktree: text(value, "worktree"),
    host: text(value, "host"),
    branch: text(value, "branch"),
    account: text(value, "account"),
    gateways,
    task: text(value, "task"),
    title: "",
    brief: text(value, "brief"),
    parent: text(value, "parent"),
    usage: parseUsage(value.usage),
    previousAgents: parsePreviousAgents(value.previousAgents),
    pullRequest: parseSessionPullRequest(value.pullRequest),
    issue: parseSessionIssue(value.issue),
  };
}

export function parseSessionList(json: string): Session[] | null {
  let decoded: unknown;
  try {
    decoded = JSON.parse(json);
  } catch {
    return null;
  }
  if (!Array.isArray(decoded)) {
    return null;
  }
  const sessions: Session[] = [];
  for (const row of decoded) {
    const session = parseSession(row);
    if (session === null) {
      return null;
    }
    sessions.push(session);
  }
  return sessions;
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

function markToneOf(pullRequest: SessionPullRequest): ChecksTone {
  if (!isPullRequestOpen(pullRequest)) {
    return "di";
  }
  if (pullRequest.checks === "none") {
    return "sage";
  }
  return checksTone(pullRequest.checks ?? "unknown");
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
  return { number: pullRequest.number, checks: pullRequest.checks ?? "unknown" };
}

export const sessionListVerb = sessions.read("list", parseSessionList);
