import type { CommandOutcome } from "../daemon";

export function replyText(outcome: CommandOutcome): string | null {
  return outcome.ok && outcome.reply.kind === "done" ? outcome.reply.text : null;
}
