import { type Session, titleOf } from "./sessions";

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

export function filterSessions(sessions: Session[], query: string): Session[] {
  const terms = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((term) => term !== "");
  if (terms.length === 0) {
    return sessions;
  }
  return sessions.filter((session) => {
    const haystack = searchableText(session);
    return terms.every((term) => haystack.includes(term));
  });
}
