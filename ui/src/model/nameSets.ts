import type { FlagStorage } from "./focus";

export const pinnedStorageKey = "herrscher.pinnedSessions";
export const followedStorageKey = "herrscher.followedThreads";

type NameSetKey = typeof pinnedStorageKey | typeof followedStorageKey;

export function nameSetStorage(): FlagStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function readNames(storage: FlagStorage | null, key: NameSetKey): ReadonlySet<string> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(storage?.getItem(key) ?? "[]");
  } catch {
    return new Set();
  }
  if (!Array.isArray(parsed)) {
    return new Set();
  }
  return new Set(parsed.filter((name): name is string => typeof name === "string"));
}

export function writeNames(
  storage: FlagStorage | null,
  key: NameSetKey,
  names: ReadonlySet<string>,
): void {
  try {
    storage?.setItem(key, JSON.stringify([...names]));
  } catch {
    return;
  }
}

export function toggleName(names: ReadonlySet<string>, name: string): ReadonlySet<string> {
  const next = new Set(names);
  if (next.has(name)) {
    next.delete(name);
  } else {
    next.add(name);
  }
  return next;
}
