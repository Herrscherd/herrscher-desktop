import { type CommandOutcome, type Failure, runCommand } from "../daemon";
import type { Language } from "../i18n";

export type Listing<T> = { ok: true; items: T[] } | { ok: false; failure: Failure };

export type Reading<T> = { ok: true; value: T } | { ok: false; failure: Failure };

export async function reading<T>(
  argv: string[],
  language: Language,
  parse: (text: string) => T | null,
  source: string,
): Promise<Reading<T>> {
  return readingOutcome(await runCommand(argv, language), parse, source);
}

export function readingOutcome<T>(
  outcome: CommandOutcome,
  parse: (text: string) => T | null,
  source: string,
): Reading<T> {
  if (!outcome.ok) {
    return { ok: false, failure: outcome.failure };
  }
  if (outcome.reply.kind === "refused") {
    return { ok: false, failure: { code: "command_refused", detail: outcome.reply.reason } };
  }
  const value = parse(outcome.reply.text);
  return value === null
    ? { ok: false, failure: { code: "reply_unreadable", detail: source } }
    : { ok: true, value };
}

export async function listing<T>(
  argv: string[],
  language: Language,
  parse: (text: string) => T[] | null,
  source: string,
): Promise<Listing<T>> {
  const read = await reading(argv, language, parse, source);
  return read.ok ? { ok: true, items: read.value } : read;
}

export function cachedListing<K, T>(
  load: (key: K) => Promise<Listing<T>>,
): (key: K) => Promise<Listing<T>> {
  const loaded = new Map<K, Listing<T>>();
  return async (key) => {
    const known = loaded.get(key);
    if (known !== undefined) {
      return known;
    }
    const fresh = await load(key);
    if (fresh.ok) {
      loaded.set(key, fresh);
    }
    return fresh;
  };
}
