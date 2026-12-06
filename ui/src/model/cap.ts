import type { Session } from "./sessions";

const capReasons: readonly string[] = ["cost", "tokens", "cohort_cost", "cohort_tokens"];

export function isCapPause(session: Session): boolean {
  return capReasons.includes(session.usage?.pausedReason ?? "");
}

export function isCostPause(session: Session): boolean {
  return session.usage?.pausedReason === "cost" && session.usage.costCap > 0;
}

export function raisedCostCap(costCap: number): number {
  return costCap * 2;
}

export function spendOf(session: Session): { cost: number; cap: number } | null {
  const usage = session.usage;
  return usage !== null && usage.costCap > 0 ? { cost: usage.cost, cap: usage.costCap } : null;
}

export function stoppedWithTurn(subagents: Session[]): number {
  return subagents.filter((subagent) => subagent.status === "paused").length;
}
