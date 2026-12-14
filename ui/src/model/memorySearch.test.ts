import { describe, expect, it } from "vitest";
import { parseMemorySearch } from "./memorySearch";

describe("parseMemorySearch", () => {
  it("reads each tab separated hit as key, kind and title", () => {
    const output =
      "prefs/ton\t[user]\tPréférences de ton\nreview/pr-188\t[note]\tRevue de la PR 188";
    expect(parseMemorySearch(output)).toEqual([
      { key: "prefs/ton", kind: "user", title: "Préférences de ton" },
      { key: "review/pr-188", kind: "note", title: "Revue de la PR 188" },
    ]);
  });

  it("reads the sentence the daemon prints without hits as no hit", () => {
    expect(parseMemorySearch("Aucun souvenir ne correspond à la recherche.")).toEqual([]);
    expect(parseMemorySearch("")).toEqual([]);
  });

  it("keeps a title that contains brackets or spaces", () => {
    expect(parseMemorySearch("k\t[kind]\tune [note] avec espaces")).toEqual([
      { key: "k", kind: "kind", title: "une [note] avec espaces" },
    ]);
  });
});
