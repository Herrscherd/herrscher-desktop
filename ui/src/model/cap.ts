import type { MessageKey, Translate } from "../i18n";
import type { Session } from "./sessions";

export type CapKind = "cost" | "tokens" | "cohort";

export function capKindOf(session: Session): CapKind | null {
  if (session.status !== "paused" || session.usage === null) {
    return null;
  }
  switch (session.usage.pausedReason) {
    case "cost":
      return session.usage.costCap > 0 ? "cost" : null;
    case "tokens":
      return "tokens";
    case "cohort_cost":
    case "cohort_tokens":
      return "cohort";
    default:
      return null;
  }
}

export function isCapPause(session: Session): boolean {
  return capKindOf(session) !== null;
}

export function isCostPause(session: Session): boolean {
  return capKindOf(session) === "cost";
}

export function capActionsLocked(state: {
  raising: boolean;
  stopping: boolean;
  offline: boolean;
}): boolean {
  return state.raising || state.stopping || state.offline;
}

export function raisedCostCap(costCap: number): number {
  return costCap * 2;
}

export function spendOf(session: Session): { cost: number; cap: number } | null {
  const usage = session.usage;
  return usage !== null && usage.costCap > 0 ? { cost: usage.cost, cap: usage.costCap } : null;
}

const pausedReasonKeys = new Map<string, MessageKey>([
  ["cost", "panel.pausedReason.cost"],
  ["tokens", "panel.pausedReason.tokens"],
  ["cohort_cost", "panel.pausedReason.cohort_cost"],
  ["cohort_tokens", "panel.pausedReason.cohort_tokens"],
]);

export function pausedReasonLabel(reason: string, t: Translate): string {
  const key = pausedReasonKeys.get(reason);
  return key === undefined ? reason : t(key);
}
