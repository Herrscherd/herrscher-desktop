import type { OverviewState } from "./overview";
import { type Session, sortRecent } from "./sessions";

export type BadgeKind = "archived" | "paused" | "awaiting" | "working" | "idle";

export interface SessionBadge {
  kind: BadgeKind;
  pausedReason: string;
}

export interface SessionGroups {
  running: Session[];
  paused: Session[];
  archived: Session[];
}

export function groupSessions(sessions: readonly Session[]): SessionGroups {
  const byStatus = (status: Session["status"]) =>
    sortRecent(sessions.filter((session) => session.status === status));
  return {
    running: byStatus("running"),
    paused: byStatus("paused"),
    archived: byStatus("archived"),
  };
}

export function sessionBadge(
  session: Session,
  signals: { overview: OverviewState | null; awaiting: boolean },
): SessionBadge {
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
  return { kind: "idle", pausedReason: "" };
}

export function activityInstant(session: Session, lastTs: number | null): number | null {
  return lastTs ?? session.usage?.startedAt ?? null;
}
