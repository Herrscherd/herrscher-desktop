import type { FlagStorage } from "./focus";

export const pinnedStorageKey = "herrscher.pinnedSessions";

export function pinStorage(): FlagStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function readPinned(storage: FlagStorage | null): ReadonlySet<string> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(storage?.getItem(pinnedStorageKey) ?? "[]");
  } catch {
    return new Set();
  }
  if (!Array.isArray(parsed)) {
    return new Set();
  }
  return new Set(parsed.filter((name): name is string => typeof name === "string"));
}

export function writePinned(storage: FlagStorage | null, pinned: ReadonlySet<string>): void {
  try {
    storage?.setItem(pinnedStorageKey, JSON.stringify([...pinned]));
  } catch {
    return;
  }
}

export function togglePinned(pinned: ReadonlySet<string>, name: string): ReadonlySet<string> {
  const next = new Set(pinned);
  if (next.has(name)) {
    next.delete(name);
  } else {
    next.add(name);
  }
  return next;
}
