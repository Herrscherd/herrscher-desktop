import { type Failure, runCommand } from "../daemon";
import type { Language } from "../i18n";

export type AgentWrite =
  | { ok: true }
  | { ok: false; failure: Failure }
  | { ok: false; refused: string };

export async function writeAgent(argv: string[], language: Language): Promise<AgentWrite> {
  const outcome = await runCommand(argv, language);
  if (!outcome.ok) {
    return { ok: false, failure: outcome.failure };
  }
  if (outcome.reply.kind === "refused") {
    return { ok: false, refused: outcome.reply.reason };
  }
  return { ok: true };
}
