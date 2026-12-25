import type { Overview, OverviewState } from "./overview";
import { type Session, sortRecent } from "./sessions";

export type BadgeKind = "archived" | "paused" | "awaiting" | "working" | "unknown" | "idle";

export interface SessionBadge {
  kind: BadgeKind;
  pausedReason: string;
}

export interface SessionGroups {
  pinned: Session[];
  recent: Session[];
  archived: Session[];
}

export function groupSessions(
  sessions: readonly Session[],
  pinned: ReadonlySet<string>,
): SessionGroups {
  const open = sessions.filter((session) => session.status !== "archived");
  return {
    pinned: sortRecent(open.filter((session) => pinned.has(session.name))),
    recent: sortRecent(open.filter((session) => !pinned.has(session.name))),
    archived: sortRecent(sessions.filter((session) => session.status === "archived")),
  };
}

export interface SessionSignals {
  overview: OverviewState | null;
  awaiting: boolean;
}

export function sessionBadge(session: Session, signals: SessionSignals): SessionBadge {
  if (session.status === "archived") {
    return { kind: "archived", pausedReason: "" };
  }
  if (session.status === "paused") {
    return { kind: "paused", pausedReason: session.usage?.pausedReason ?? "" };
  }
  if (signals.awaiting) {
    return { kind: "awaiting", pausedReason: "" };
  }
  if (signals.overview === "working") {
    return { kind: "working", pausedReason: "" };
  }
  if (signals.overview === "unknown") {
    return { kind: "unknown", pausedReason: "" };
  }
  return { kind: "idle", pausedReason: "" };
}

export function activityInstant(
  session: Session,
  reading: Pick<Overview, "lastTs" | "incomplete"> | null,
): number | null {
  if (reading?.incomplete) {
    return null;
  }
  return reading?.lastTs ?? session.usage?.startedAt ?? null;
}
