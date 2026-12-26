import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { type DaemonCall, sendCall } from "../verbs/call";

export type AgentWrite =
  | { ok: true }
  | { ok: false; failure: Failure }
  | { ok: false; refused: string };

export async function writeAgent(call: DaemonCall, language: Language): Promise<AgentWrite> {
  const outcome = await sendCall(call, language);
  if (!outcome.ok) {
    return { ok: false, failure: outcome.failure };
  }
  if (outcome.reply.kind === "refused") {
    return { ok: false, refused: outcome.reply.reason };
  }
  return { ok: true };
}
