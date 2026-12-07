import { type Failure, runCommand } from "../daemon";
import type { Language } from "../i18n";

export type Listing<T> = { ok: true; items: T[] } | { ok: false; failure: Failure };

export async function listing<T>(
  argv: string[],
  language: Language,
  parse: (text: string) => T[] | null,
  source: string,
): Promise<Listing<T>> {
  const outcome = await runCommand(argv, language);
  if (!outcome.ok) {
    return { ok: false, failure: outcome.failure };
  }
  if (outcome.reply.kind === "refused") {
    return { ok: false, failure: { code: "service_refused", detail: outcome.reply.reason } };
  }
  const items = parse(outcome.reply.text);
  return items === null
    ? { ok: false, failure: { code: "reply_unreadable", detail: source } }
    : { ok: true, items };
}
