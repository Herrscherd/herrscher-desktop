import { byLaunch, type Session, type SessionStatus } from "./sessions";

export interface LineageRow {
  session: Session;
  depth: number;
}

export type LineageTone = "info" | "warn" | "di";

function indexByName(sessions: Session[]): Map<string, Session> {
  return new Map(sessions.map((session) => [session.name, session]));
}

function closesOnItself(index: Map<string, Session>, session: Session): boolean {
  const seen = new Set<string>();
  let ancestor = session.parent;
  while (index.has(ancestor) && !seen.has(ancestor)) {
    if (ancestor === session.name) {
      return true;
    }
    seen.add(ancestor);
    ancestor = index.get(ancestor)?.parent ?? "";
  }
  return false;
}

function isSubagent(index: Map<string, Session>, session: Session): boolean {
  return index.has(session.parent) && !closesOnItself(index, session);
}

export function topLevel(sessions: Session[]): Session[] {
  const index = indexByName(sessions);
  return sessions.filter((session) => !isSubagent(index, session));
}

export function lineageRows(sessions: Session[]): LineageRow[] {
  const index = indexByName(sessions);
  const childrenOf = new Map<string, Session[]>();
  for (const session of sessions) {
    if (isSubagent(index, session)) {
      childrenOf.set(session.parent, [...(childrenOf.get(session.parent) ?? []), session]);
    }
  }
  const rows: LineageRow[] = [];
  const visited = new Set<string>();
  const visit = (owner: string, depth: number) => {
    for (const child of (childrenOf.get(owner) ?? []).sort(byLaunch)) {
      if (visited.has(child.name)) {
        continue;
      }
      visited.add(child.name);
      rows.push({ session: child, depth });
      visit(child.name, depth + 1);
    }
  };
  for (const root of topLevel(sessions).sort(byLaunch)) {
    visit(root.name, 1);
  }
  return rows;
}

export function parentChain(sessions: Session[], name: string): Session[] {
  const index = indexByName(sessions);
  const chain: Session[] = [];
  const visited = new Set<string>([name]);
  let current = index.get(name);
  while (current !== undefined) {
    const parent = index.get(current.parent);
    if (parent === undefined || visited.has(parent.name)) {
      break;
    }
    visited.add(parent.name);
    chain.push(parent);
    current = parent;
  }
  return chain.reverse();
}

export function lineageTone(status: SessionStatus): LineageTone {
  switch (status) {
    case "running":
      return "info";
    case "paused":
      return "warn";
    case "archived":
      return "di";
  }
}

export function titleOf(session: Session): string {
  return session.task === "" ? session.name : session.task;
}
