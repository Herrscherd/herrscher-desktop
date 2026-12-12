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
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(pinnedStorageKey) ?? "[]");
    return new Set(
      Array.isArray(parsed)
        ? parsed.filter((name): name is string => typeof name === "string")
        : [],
    );
  } catch {
    return new Set();
  }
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
