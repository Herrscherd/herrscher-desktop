import type { VerbCall } from "../verbs/call";
import { type Exclusive, exclusively } from "./exclusive";
import { type WorktreeRow, worktreeKey, worktreeRemoveCall } from "./worktrees";

export interface CleanupFailure<F> {
  key: string;
  failure: F;
}

export async function removeWorktrees<F>(
  rows: readonly WorktreeRow[],
  lock: Exclusive,
  remove: (call: VerbCall) => Promise<F | null>,
): Promise<CleanupFailure<F>[] | null> {
  let failures: CleanupFailure<F>[] = [];
  const ran = await exclusively(lock, async () => {
    failures = [];
    for (const row of rows) {
      const call = worktreeRemoveCall(row, false);
      if (call === null) {
        continue;
      }
      const failure = await remove(call);
      if (failure !== null) {
        failures.push({ key: worktreeKey(row), failure });
      }
    }
  });
  return ran ? failures : null;
}
