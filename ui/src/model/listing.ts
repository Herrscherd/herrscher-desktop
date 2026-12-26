import type { CommandOutcome, Failure } from "../daemon";

export type Listing<T> = { ok: true; items: T[] } | { ok: false; failure: Failure };

export type Reading<T> = { ok: true; value: T } | { ok: false; failure: Failure };

export type ListingState = "loading" | "unavailable" | "empty" | "listed";

export function listingState(listing: Listing<unknown> | null): ListingState {
  if (listing === null) {
    return "loading";
  }
  if (!listing.ok) {
    return "unavailable";
  }
  return listing.items.length === 0 ? "empty" : "listed";
}

export function itemsOf<T>(listing: Listing<T> | null): readonly T[] {
  return listing?.ok ? listing.items : [];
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
