import { type AgentPaint, agentPaints } from "./channel";
import { type BadgeKind, type SessionSignals, sessionBadge } from "./groups";
import type { Session } from "./sessions";
import { lastFlags, subagentTree } from "./subagents";

export type ThreadState = Exclude<BadgeKind, "idle"> | "ready" | "done";

export interface ThreadRow {
  session: Session;
  depth: number;
  last: boolean;
  state: ThreadState;
  paint: AgentPaint | null;
}

function hasSpoken(session: Session): boolean {
  const usage = session.usage;
  return usage !== null && (usage.turns > 0 || usage.messages > 0);
}

export function threadState(session: Session, signals: SessionSignals): ThreadState {
  const { kind } = sessionBadge(session, signals);
  if (kind !== "idle") {
    return kind;
  }
  return hasSpoken(session) ? "done" : "ready";
}

export function isLive(state: ThreadState): boolean {
  return state === "working" || state === "awaiting";
}

export function leadState(own: ThreadState, threads: readonly ThreadRow[]): ThreadState {
  const resting = own === "ready" || own === "done";
  return resting && threads.some((thread) => isLive(thread.state)) ? "working" : own;
}

export function threadRows(
  sessions: Session[],
  root: string,
  signalsOf: (name: string) => SessionSignals,
  shown: (state: ThreadState, name: string) => boolean = () => true,
): ThreadRow[] {
  const paints = agentPaints(sessions, root);
  const rows = subagentTree(sessions, root)
    .map(({ session, depth }) => ({
      session,
      depth,
      state: threadState(session, signalsOf(session.name)),
      paint: paints.get(session.name) ?? null,
    }))
    .filter((row) => shown(row.state, row.session.name));
  const lasts = lastFlags(rows);
  return rows.map((row, index) => ({ ...row, last: lasts[index] ?? true }));
}

export function listedState({ session, state }: Pick<ThreadRow, "session" | "state">): ThreadState {
  return session.taskDone === true && !isLive(state) ? "done" : state;
}
