import type { MessageKey, Translate } from "../i18n";
import type { CapKind } from "../model/cap";

export const capTitle: Record<CapKind, MessageKey> = {
  cost: "cap.title",
  tokens: "cap.titleTokens",
  cohort: "cap.titleCohort",
};

export interface StopFacts {
  step: number;
  inWorktree: boolean;
}

export function stoppedSentence({ step, inWorktree }: StopFacts, t: Translate): string {
  if (step === 0) {
    return t(inWorktree ? "cap.stopped.worktree" : "cap.stopped.thread");
  }
  return t(inWorktree ? "cap.stopped.stepWorktree" : "cap.stopped.stepThread", { step });
}
