import { sessions } from "../verbs/families";
import { decodeJson, isRow, text } from "./wire";

export type OverviewState = "waiting" | "working" | "review" | "archived" | "idle" | "unknown";

export interface Overview {
  name: string;
  state: OverviewState;
  cost: number | null;
  lastTs: number | null;
  vendor: string | null;
  incomplete: boolean;
  title: string;
}

export interface Approval {
  id: string;
  session: string;
  tool: string;
  subject: string;
  ageMs: number;
  alwaysRule?: string;
}

const nanosecondsPerMillisecond = 1_000_000;

export interface SessionInfo {
  name: string;
  model: string;
  effort: string;
  project: string;
  dir: string;
  contextTokens: number;
  contextWindow: number;
  title: string;
}

const overviewStates: readonly OverviewState[] = [
  "waiting",
  "working",
  "review",
  "archived",
  "idle",
  "unknown",
];

function rowsOf(json: string): unknown[] | null {
  const decoded = decodeJson(json);
  return Array.isArray(decoded) ? decoded : null;
}

function numberOf(row: Record<string, unknown>, key: string): number {
  const value = row[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function finiteNumberOf(row: Record<string, unknown>, key: string): number | null {
  const value = row[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function instantOf(row: Record<string, unknown>, key: string): number | null {
  const milliseconds = Date.parse(text(row, key));
  return Number.isNaN(milliseconds) ? null : milliseconds;
}

function parseOverviewRow(row: Record<string, unknown>): Overview | null {
  const name = text(row, "name");
  const state = overviewStates.find((candidate) => candidate === row.state);
  if (name === "" || state === undefined) {
    return null;
  }
  const incomplete = row.incomplete === true;
  return {
    name,
    state,
    cost: incomplete ? null : finiteNumberOf(row, "cost"),
    lastTs: incomplete ? null : instantOf(row, "last_ts"),
    vendor: text(row, "vendor") === "" ? null : text(row, "vendor"),
    incomplete,
    title: text(row, "title"),
  };
}

export function parseOverview(json: string): Map<string, Overview> | null {
  const rows = rowsOf(json);
  if (rows === null) {
    return null;
  }
  const overviews = new Map<string, Overview>();
  for (const row of rows) {
    const overview = isRow(row) ? parseOverviewRow(row) : null;
    if (overview !== null) {
      overviews.set(overview.name, overview);
    }
  }
  return overviews;
}

function parseApprovalRow(row: Record<string, unknown>): Approval | null {
  const id = text(row, "id");
  const session = text(row, "session");
  const alwaysRule = text(row, "always_rule");
  if (id === "" || session === "") {
    return null;
  }
  return {
    id,
    session,
    tool: text(row, "tool"),
    subject: text(row, "subject"),
    ageMs: numberOf(row, "age") / nanosecondsPerMillisecond,
    ...(alwaysRule === "" ? {} : { alwaysRule }),
  };
}

export function parseApprovals(json: string): Approval[] | null {
  const rows = rowsOf(json);
  if (rows === null) {
    return null;
  }
  return rows.flatMap((row) => {
    const approval = isRow(row) ? parseApprovalRow(row) : null;
    return approval === null ? [] : [approval];
  });
}

export function sessionsAwaitingApproval(approvals: readonly Approval[]): Set<string> {
  return new Set(approvals.map((approval) => approval.session));
}

function parseInfoRow(row: Record<string, unknown>): SessionInfo | null {
  const name = text(row, "Name");
  if (name === "") {
    return null;
  }
  return {
    name,
    model: text(row, "Model"),
    effort: text(row, "Effort"),
    project: text(row, "Project"),
    dir: text(row, "Dir"),
    contextTokens: numberOf(row, "ContextTokens"),
    contextWindow: numberOf(row, "ContextWindow"),
    title: text(row, "Title"),
  };
}

export function contextRatio(info: SessionInfo | null): number | null {
  if (info === null || info.contextWindow <= 0) {
    return null;
  }
  return info.contextTokens / info.contextWindow;
}

export function parseSessionInfo(json: string): Map<string, SessionInfo> | null {
  const rows = rowsOf(json);
  if (rows === null) {
    return null;
  }
  const infos = new Map<string, SessionInfo>();
  for (const row of rows) {
    const info = isRow(row) ? parseInfoRow(row) : null;
    if (info !== null) {
      infos.set(info.name, info);
    }
  }
  return infos;
}

export function parseUsageInstant(json: string): number | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const at = Date.parse(text(decoded, "at"));
  return Number.isNaN(at) ? null : at;
}

export const sessionOverviewVerb = sessions.read("overview", parseOverview, { json: false });
export const sessionInfoVerb = sessions.read("info", parseSessionInfo, { json: false });
