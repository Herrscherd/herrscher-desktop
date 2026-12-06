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

export function topLevel(sessions: Session[]): Session[] {
  const names = new Set(sessions.map((session) => session.name));
  return sessions.filter((session) => session.parent === "" || !names.has(session.parent));
}

export function tokenBudgetRatio(usage: SessionUsage): number | null {
  if (usage.tokenCap <= 0) {
    return null;
  }
  return (usage.tokensIn + usage.tokensOut) / usage.tokenCap;
}

export function initials(label: string): string {
  const words = label.split(/[\s_\-./]+/).filter((word) => word !== "");
  const [first = "", second = ""] = words;
  const letters = second === "" ? first.slice(0, 2) : `${first.charAt(0)}${second.charAt(0)}`;
  return letters.toUpperCase();
}
