export type SessionStatus = "running" | "paused" | "archived";

export interface SessionUsage {
  cost: number;
  tokensIn: number;
  tokensOut: number;
  turns: number;
  costCap: number;
  tokenCap: number;
  startedAt: number | null;
  pausedReason: string;
}

export interface SessionPullRequest {
  number: number;
  state: string;
  draft: boolean;
  url: string;
}

export interface Session {
  name: string;
  agent: string;
  project: string;
  status: SessionStatus;
  worktree: string;
  gateways: string[];
  task: string;
  parent: string;
  usage: SessionUsage | null;
  pullRequest: SessionPullRequest | null;
}

type Row = Record<string, unknown>;

function instant(row: Row, key: string): number | null {
  const value = row[key];
  if (typeof value !== "string") {
    return null;
  }
  const milliseconds = Date.parse(value);
  return Number.isNaN(milliseconds) ? null : milliseconds;
}

const statuses: readonly SessionStatus[] = ["running", "paused", "archived"];

function isRow(value: unknown): value is Row {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(row: Row, key: string): string {
  const value = row[key];
  return typeof value === "string" ? value : "";
}

function count(row: Row, key: string): number {
  const value = row[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function parseStatus(value: unknown): SessionStatus | null {
  return statuses.find((status) => status === value) ?? null;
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
  };
}

function parsePullRequest(value: unknown): SessionPullRequest | null {
  if (!isRow(value) || count(value, "number") <= 0) {
    return null;
  }
  return {
    number: count(value, "number"),
    state: text(value, "state"),
    draft: value.draft === true,
    url: text(value, "url"),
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
    gateways,
    task: text(value, "task"),
    parent: text(value, "parent"),
    usage: parseUsage(value.usage),
    pullRequest: parsePullRequest(value.pullRequest),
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

export function subagentsOf(sessions: Session[], parent: string): Session[] {
  return sessions.filter((session) => session.parent === parent);
}

function isSameDay(left: Date, right: Date): boolean {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

export function costStartedOn(sessions: Session[], day: Date): number {
  return sessions.reduce((total, session) => {
    const startedAt = session.usage?.startedAt;
    if (startedAt === null || startedAt === undefined) {
      return total;
    }
    return isSameDay(new Date(startedAt), day) ? total + (session.usage?.cost ?? 0) : total;
  }, 0);
}

export function initials(label: string): string {
  const words = label.split(/[\s_\-./]+/).filter((word) => word !== "");
  const [first = "", second = ""] = words;
  const letters = second === "" ? first.slice(0, 2) : `${first.charAt(0)}${second.charAt(0)}`;
  return letters.toUpperCase();
}
