import type { Failure } from "../daemon";
import type { MessageKey } from "../i18n";

export interface BranchDeleteNotice {
  lead: MessageKey;
  detail: string;
}

export async function removeBranch(
  argv: readonly string[],
  run: (argv: string[]) => Promise<Failure | null>,
  refresh: () => void,
): Promise<BranchDeleteNotice | null> {
  const failure = await run([...argv]);
  refresh();
  return failure === null
    ? null
    : { lead: "newSession.branchDeleteFailed", detail: failure.detail };
}
