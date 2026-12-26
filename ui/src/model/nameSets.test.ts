import { describe, expect, it } from "vitest";
import type { FlagStorage } from "./focus";
import {
  followedStorageKey,
  pinnedStorageKey,
  readNames,
  toggleName,
  writeNames,
} from "./nameSets";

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

describe("readNames", () => {
  it("returns nothing pinned when nothing was stored", () => {
    expect([...readNames(memoryStorage(), pinnedStorageKey)]).toEqual([]);
  });

  it("reads back what was written", () => {
    const storage = memoryStorage();
    writeNames(storage, pinnedStorageKey, new Set(["protocol-schema", "state-format"]));
    expect([...readNames(storage, pinnedStorageKey)]).toEqual(["protocol-schema", "state-format"]);
  });

  it("keeps the followed threads apart from the pinned sessions", () => {
    const storage = memoryStorage();
    writeNames(storage, pinnedStorageKey, new Set(["protocol-schema"]));
    writeNames(storage, followedStorageKey, new Set(["inventaire-tui"]));
    expect([...readNames(storage, pinnedStorageKey)]).toEqual(["protocol-schema"]);
    expect([...readNames(storage, followedStorageKey)]).toEqual(["inventaire-tui"]);
  });

  it("ignores a stored value that is not a list of names", () => {
    const storage = memoryStorage();
    storage.setItem(pinnedStorageKey, JSON.stringify({ name: "a" }));
    expect([...readNames(storage, pinnedStorageKey)]).toEqual([]);
  });

  it("keeps only the string entries of a damaged list", () => {
    const storage = memoryStorage();
    storage.setItem(pinnedStorageKey, JSON.stringify(["a", 3, null, "b"]));
    expect([...readNames(storage, pinnedStorageKey)]).toEqual(["a", "b"]);
  });

  it("returns nothing pinned when the stored text is not JSON", () => {
    const storage = memoryStorage();
    storage.setItem(pinnedStorageKey, "{pas du json");
    expect([...readNames(storage, pinnedStorageKey)]).toEqual([]);
  });

  it("returns nothing pinned when there is no storage at all", () => {
    expect([...readNames(null, pinnedStorageKey)]).toEqual([]);
  });
});

describe("toggleName", () => {
  it("pins a session that is not pinned", () => {
    expect([...toggleName(new Set(["a"]), "b")]).toEqual(["a", "b"]);
  });

  it("unpins a session that is pinned", () => {
    expect([...toggleName(new Set(["a", "b"]), "a")]).toEqual(["b"]);
  });

  it("does not change the set it was given", () => {
    const pinned = new Set(["a"]);
    toggleName(pinned, "a");
    expect([...pinned]).toEqual(["a"]);
  });
});
