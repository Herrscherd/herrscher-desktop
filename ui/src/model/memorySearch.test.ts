import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { translator } from "../i18n";
import { loadMemorySearch, memoryKindText, parseMemorySearch } from "./memorySearch";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const done = (text: string): CommandOutcome => ({
  ok: true,
  reply: { kind: "done", text, notice: null, output: null },
});

beforeEach(() => {
  daemon.runCommand.mockReset();
});

describe("loadMemorySearch", () => {
  it("asks the daemon for a memory search whose text is one --text flag", async () => {
    daemon.runCommand.mockResolvedValue(done("prefs/ton\t[user]\tPréférences de ton"));

    const found = await loadMemorySearch("fr", "ton de voix");

    expect(daemon.runCommand).toHaveBeenCalledWith(
      ["memory", "search", "--text=ton de voix"],
      "fr",
    );
    expect(found).toEqual({
      ok: true,
      items: [{ key: "prefs/ton", kind: "user", title: "Préférences de ton" }],
    });
  });
});

describe("memoryKindText", () => {
  it("names a known kind in the interface language and keeps an unknown one", () => {
    expect(memoryKindText("decision", translator("fr"))).toBe("décision");
    expect(memoryKindText("recette", translator("fr"))).toBe("recette");
  });
});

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
