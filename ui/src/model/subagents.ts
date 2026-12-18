import type { Language, Translate } from "../i18n";
import { byLaunch, type Session, type SessionStatus } from "./sessions";
import { clockOfDay } from "./time";

export interface SubagentEntry {
  name: string;
  depth: number;
  status: SessionStatus;
  task: string;
  agent: string;
  account: string;
  cost: number | null;
  turns: number;
  toolCalls: number;
  messages: number;
  lastTurnMilliseconds: number;
  lastReply: string;
  elapsedMilliseconds: number | null;
}

export interface SubagentRow {
  session: Session;
  depth: number;
}

function indexByName(sessions: Session[]): Map<string, Session> {
  return new Map(sessions.map((session) => [session.name, session]));
}

function closesOnItself(index: Map<string, Session>, session: Session): boolean {
  let ancestor = session.parent;
  for (let step = 0; step < index.size && index.has(ancestor); step++) {
    if (ancestor === session.name) {
      return true;
    }
    ancestor = index.get(ancestor)?.parent ?? "";
  }
  return false;
}

function isSubagent(index: Map<string, Session>, session: Session): boolean {
  return index.has(session.parent) && !closesOnItself(index, session);
}

function subagentsIn(sessions: Session[], index: Map<string, Session>, parent: string): Session[] {
  return sessions.filter((session) => session.parent === parent && isSubagent(index, session));
}

function treeBelow(sessions: Session[], index: Map<string, Session>, root: string): SubagentRow[] {
  const rows: SubagentRow[] = [];
  const visit = (owner: string, depth: number) => {
    if (depth > index.size) {
      return;
    }
    for (const child of subagentsIn(sessions, index, owner).sort(byLaunch)) {
      rows.push({ session: child, depth });
      visit(child.name, depth + 1);
    }
  };
  visit(root, 1);
  return rows;
}

export function lastFlags(rows: readonly { depth: number }[]): boolean[] {
  return rows.map(
    (row, index) => index === rows.length - 1 || (rows[index + 1]?.depth ?? 0) < row.depth,
  );
}

export function topLevel(sessions: Session[]): Session[] {
  const index = indexByName(sessions);
  return sessions.filter((session) => !isSubagent(index, session));
}

export function subagentsOf(sessions: Session[], parent: string): Session[] {
  return subagentsIn(sessions, indexByName(sessions), parent);
}

export function subagentCounts(sessions: Session[]): Map<string, number> {
  const index = indexByName(sessions);
  const counts = new Map<string, number>();
  for (const session of sessions) {
    if (isSubagent(index, session)) {
      counts.set(session.parent, (counts.get(session.parent) ?? 0) + 1);
    }
  }
  return counts;
}

export function lineageRows(sessions: Session[]): SubagentRow[] {
  const index = indexByName(sessions);
  return topLevel(sessions)
    .sort(byLaunch)
    .flatMap((root) => treeBelow(sessions, index, root.name));
}

export function parentChain(sessions: Session[], name: string): Session[] {
  const index = indexByName(sessions);
  const chain: Session[] = [];
  let current = index.get(name);
  for (
    let step = 0;
    step < index.size && current !== undefined && isSubagent(index, current);
    step++
  ) {
    const parent = index.get(current.parent);
    if (parent === undefined) {
      break;
    }
    chain.push(parent);
    current = parent;
  }
  return chain.reverse();
}

export function runningFor(session: Session, daemonNow: number | null): number | null {
  const startedAt = session.usage?.startedAt ?? null;
  if (session.status !== "running" || startedAt === null || daemonNow === null) {
    return null;
  }
  return Math.max(0, daemonNow - startedAt);
}

function entryOf(session: Session, depth: number, daemonNow: number | null): SubagentEntry {
  return {
    name: session.name,
    depth,
    status: session.status,
    task: session.task,
    agent: session.agent,
    account: session.account,
    cost: session.usage?.cost ?? null,
    turns: session.usage?.turns ?? 0,
    toolCalls: session.usage?.toolCalls ?? 0,
    messages: session.usage?.messages ?? 0,
    lastTurnMilliseconds: session.usage?.lastTurnMs ?? 0,
    lastReply: session.usage?.lastReply ?? "",
    elapsedMilliseconds: runningFor(session, daemonNow),
  };
}

export function subagentThread(
  sessions: Session[],
  parent: string,
  daemonNow: number | null,
): SubagentEntry[] {
  const index = indexByName(sessions);
  return treeBelow(sessions, index, parent).map((row) =>
    entryOf(row.session, row.depth, daemonNow),
  );
}

export interface Lineage {
  root: Session;
  parent: Session;
  rows: SubagentRow[];
}

export function runningCountOf(lineage: Lineage): number {
  return [lineage.root, ...lineage.rows.map((row) => row.session)].filter(
    (session) => session.status === "running",
  ).length;
}

export function lineageOf(sessions: Session[], name: string): Lineage | null {
  const chain = parentChain(sessions, name);
  const root = chain.at(0);
  const parent = chain.at(-1);
  if (root === undefined || parent === undefined) {
    return null;
  }
  return { root, parent, rows: treeBelow(sessions, indexByName(sessions), root.name) };
}

export function launchedByText(
  sessions: Session[],
  session: Session,
  language: Language,
  t: Translate,
): string {
  const lineage = lineageOf(sessions, session.name);
  if (lineage === null) {
    return "";
  }
  const startedAt = session.usage?.startedAt ?? null;
  if (startedAt === null) {
    return lineage.parent.name;
  }
  return t("subagents.launchedBy", {
    name: lineage.parent.name,
    time: clockOfDay(startedAt, language),
  });
}

export type SideTab = "context" | "git" | "agents";
