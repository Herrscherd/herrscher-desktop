import { describe, expect, it } from "vitest";
import type { FlagStorage } from "./focus";
import { pinnedStorageKey, readPinned, togglePinned, writePinned } from "./pins";

function memoryStorage(): FlagStorage & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

describe("readPinned", () => {
  it("returns nothing pinned when nothing was stored", () => {
    expect([...readPinned(memoryStorage())]).toEqual([]);
  });

  it("reads back what was written", () => {
    const storage = memoryStorage();
    writePinned(storage, new Set(["protocol-schema", "state-format"]));
    expect([...readPinned(storage)]).toEqual(["protocol-schema", "state-format"]);
  });

  it("ignores a stored value that is not a list of names", () => {
    const storage = memoryStorage();
    storage.setItem(pinnedStorageKey, JSON.stringify({ name: "a" }));
    expect([...readPinned(storage)]).toEqual([]);
  });

  it("keeps only the string entries of a damaged list", () => {
    const storage = memoryStorage();
    storage.setItem(pinnedStorageKey, JSON.stringify(["a", 3, null, "b"]));
    expect([...readPinned(storage)]).toEqual(["a", "b"]);
  });

  it("returns nothing pinned when the stored text is not JSON", () => {
    const storage = memoryStorage();
    storage.setItem(pinnedStorageKey, "{pas du json");
    expect([...readPinned(storage)]).toEqual([]);
  });

  it("returns nothing pinned when there is no storage at all", () => {
    expect([...readPinned(null)]).toEqual([]);
  });
});

describe("togglePinned", () => {
  it("pins a session that is not pinned", () => {
    expect([...togglePinned(new Set(["a"]), "b")]).toEqual(["a", "b"]);
  });

  it("unpins a session that is pinned", () => {
    expect([...togglePinned(new Set(["a", "b"]), "a")]).toEqual(["b"]);
  });

  it("does not change the set it was given", () => {
    const pinned = new Set(["a"]);
    togglePinned(pinned, "a");
    expect([...pinned]).toEqual(["a"]);
  });
});
