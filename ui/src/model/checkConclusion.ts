export type ConclusionKey =
  | "review.conclusion.success"
  | "review.conclusion.failure"
  | "review.conclusion.cancelled"
  | "review.conclusion.skipped"
  | "review.conclusion.neutral"
  | "review.conclusion.timed_out"
  | "review.conclusion.action_required"
  | "review.conclusion.stale"
  | "review.conclusion.other"
  | "review.conclusion.unknown";

const conclusionKeys: ReadonlyMap<string, ConclusionKey> = new Map([
  ["success", "review.conclusion.success"],
  ["failure", "review.conclusion.failure"],
  ["cancelled", "review.conclusion.cancelled"],
  ["skipped", "review.conclusion.skipped"],
  ["neutral", "review.conclusion.neutral"],
  ["timed_out", "review.conclusion.timed_out"],
  ["action_required", "review.conclusion.action_required"],
  ["stale", "review.conclusion.stale"],
  ["other", "review.conclusion.other"],
]);

export function conclusionKey(conclusion: string): ConclusionKey {
  return conclusionKeys.get(conclusion) ?? "review.conclusion.unknown";
}
