import { type Exclusive, exclusively } from "./exclusive";
import { type WorktreeRow, worktreeKey, worktreeRemoveArgv } from "./worktrees";

export interface CleanupFailure<F> {
  key: string;
  failure: F;
}

export async function removeWorktrees<F>(
  rows: readonly WorktreeRow[],
  lock: Exclusive,
  remove: (argv: string[]) => Promise<F | null>,
): Promise<CleanupFailure<F>[] | null> {
  let failures: CleanupFailure<F>[] = [];
  const ran = await exclusively(lock, async () => {
    failures = [];
    for (const row of rows) {
      const argv = worktreeRemoveArgv(row, false);
      if (argv === null) {
        continue;
      }
      const failure = await remove(argv);
      if (failure !== null) {
        failures.push({ key: worktreeKey(row), failure });
      }
    }
  });
  return ran ? failures : null;
}
