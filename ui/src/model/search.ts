import { type Session, titleOf } from "./sessions";
import { subagentTree, topLevel } from "./subagents";

function searchableText(session: Session): string {
  return [
    session.name,
    session.project,
    titleOf(session),
    session.task,
    session.worktree,
    session.agent,
  ]
    .join("\n")
    .toLowerCase();
}

function termsOf(query: string): string[] {
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((term) => term !== "");
}

function holdsEvery(terms: readonly string[], text: string): boolean {
  return terms.every((term) => text.includes(term));
}

export function filterSessions(sessions: Session[], query: string): Session[] {
  const terms = termsOf(query);
  return terms.length === 0
    ? sessions
    : sessions.filter((session) => holdsEvery(terms, searchableText(session)));
}

export interface SessionSearch {
  roots: Session[];
  threads: ReadonlyMap<string, ReadonlySet<string>>;
}

export function searchSessions(sessions: Session[], query: string): SessionSearch {
  const terms = termsOf(query);
  const roots = topLevel(sessions);
  if (terms.length === 0) {
    return { roots, threads: new Map() };
  }
  const threads = new Map(
    roots.flatMap((root) => {
      const found = subagentTree(sessions, root.name)
        .map((row) => row.session.name)
        .filter((name) => holdsEvery(terms, name.toLowerCase()));
      return found.length === 0 ? [] : [[root.name, new Set(found)] as const];
    }),
  );
  return {
    roots: roots.filter(
      (root) => threads.has(root.name) || holdsEvery(terms, searchableText(root)),
    ),
    threads,
  };
}
