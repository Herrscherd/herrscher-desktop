import { type Session, type SessionStatus, subagentsOf } from "./sessions";

export interface SubagentEntry {
  name: string;
  depth: number;
  status: SessionStatus;
  task: string;
  agent: string;
  cost: number;
  turns: number;
  elapsedMilliseconds: number | null;
}

function launchedAt(session: Session): number {
  return session.usage?.startedAt ?? 0;
}

function byLaunch(left: Session, right: Session): number {
  return launchedAt(left) - launchedAt(right) || left.name.localeCompare(right.name);
}

function runningFor(session: Session, now: number): number | null {
  const startedAt = session.usage?.startedAt ?? null;
  if (session.status !== "running" || startedAt === null) {
    return null;
  }
  return Math.max(0, now - startedAt);
}

function entryOf(session: Session, depth: number, now: number): SubagentEntry {
  return {
    name: session.name,
    depth,
    status: session.status,
    task: session.task,
    agent: session.agent,
    cost: session.usage?.cost ?? 0,
    turns: session.usage?.turns ?? 0,
    elapsedMilliseconds: runningFor(session, now),
  };
}

export function subagentThread(sessions: Session[], parent: string, now: number): SubagentEntry[] {
  const entries: SubagentEntry[] = [];
  const seen = new Set<string>([parent]);
  const visit = (owner: string, depth: number) => {
    for (const child of subagentsOf(sessions, owner).sort(byLaunch)) {
      if (seen.has(child.name)) {
        continue;
      }
      seen.add(child.name);
      entries.push(entryOf(child, depth, now));
      visit(child.name, depth + 1);
    }
  };
  visit(parent, 1);
  return entries;
}
