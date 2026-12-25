import { type AgentPaint, agentPaints } from "./channel";
import { type BadgeKind, type SessionSignals, sessionBadge } from "./groups";
import type { Session } from "./sessions";
import { lastFlags, subagentTree } from "./subagents";
import { type Elapsed, elapsedSince } from "./time";
import type { Block } from "./transcript";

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

export function canBeStopped(state: ThreadState): boolean {
  return isLive(state);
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

export function hasThread(row: ThreadRow): boolean {
  return isLive(row.state) || hasSpoken(row.session);
}

export function lastSpokeSince(session: Session, daemonNow: number | null): Elapsed | null {
  const spokeAt = session.usage?.lastReplyAt;
  return spokeAt === undefined || daemonNow === null ? null : elapsedSince(spokeAt, daemonNow);
}

export interface LaunchPoints {
  afterSteps: ReadonlyMap<string, ThreadRow[]>;
  unplaced: ThreadRow[];
}

interface StepsStart {
  key: string;
  startedAt: number;
}

function stepsStarts(blocks: readonly Block[]): StepsStart[] {
  return blocks
    .flatMap((block) => (block.kind === "agent" ? block.items : []))
    .flatMap((item) => {
      const startedAt =
        item.kind === "steps"
          ? (item.entries.find((entry) => entry.since !== null)?.since ?? null)
          : null;
      return startedAt === null ? [] : [{ key: item.key, startedAt }];
    });
}

export function launchPoints(blocks: readonly Block[], rows: readonly ThreadRow[]): LaunchPoints {
  const starts = stepsStarts(blocks);
  const afterSteps = new Map<string, ThreadRow[]>();
  const unplaced: ThreadRow[] = [];
  let point: string | null = null;
  for (const row of rows) {
    if (row.depth === 1) {
      const launchedAt = row.session.usage?.startedAt ?? null;
      point =
        launchedAt === null
          ? null
          : (starts.findLast((start) => start.startedAt <= launchedAt)?.key ?? null);
    }
    if (point === null) {
      unplaced.push(row);
    } else {
      afterSteps.set(point, [...(afterSteps.get(point) ?? []), row]);
    }
  }
  return { afterSteps, unplaced };
}

export function listedState({ session, state }: Pick<ThreadRow, "session" | "state">): ThreadState {
  return session.taskDone === true && !isLive(state) ? "done" : state;
}
