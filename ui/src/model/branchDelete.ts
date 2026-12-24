import type { Failure } from "../daemon";
import type { MessageKey } from "../i18n";
import type { VerbCall } from "../verbs/call";

export interface BranchDeleteNotice {
  lead: MessageKey;
  detail: string;
}

export async function removeBranch(
  call: VerbCall,
  run: (call: VerbCall) => Promise<Failure | null>,
  refresh: () => void,
): Promise<BranchDeleteNotice | null> {
  const failure = await run(call);
  refresh();
  return failure === null
    ? null
    : { lead: "newSession.branchDeleteFailed", detail: failure.detail };
}
