import type { Approval } from "./overview";
import { isPullRequestInProgress, type Session } from "./sessions";

export interface RailSignal {
  count: number;
  waiting: boolean;
}

export const quietSignal: RailSignal = { count: 0, waiting: false };

export function railSignals(
  sessions: readonly Session[],
  approvals: readonly Approval[],
): Record<string, RailSignal> {
  return {
    "native.review": {
      count: sessions.filter(
        (session) => session.pullRequest !== null && isPullRequestInProgress(session.pullRequest),
      ).length,
      waiting: false,
    },
    "native.fleet": { count: 0, waiting: approvals.length > 0 },
  };
}

export function badgeCount(value: unknown): number {
  if (Array.isArray(value)) {
    return value.length;
  }
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
}
