import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const refused: CommandOutcome = {
  ok: true,
  reply: { kind: "refused", reason: "non", notice: null },
};
const memoryList = { memories: [{ id: "domain/a", title: "A" }], total: 1, truncated: false };

function done(value: unknown): CommandOutcome {
  return {
    ok: true,
    reply: { kind: "done", text: JSON.stringify(value), notice: null, output: null },
  };
}

function announcing(...paths: string[]): CommandOutcome {
  return done(paths.map((path) => ({ path: path.split(" "), help: "", params: [] })));
}

function answering(replies: Record<string, CommandOutcome>): string[] {
  const asked: string[] = [];
  daemon.runCommand.mockImplementation(async (...call: unknown[]) => {
    const line = JSON.stringify(call);
    const known = Object.keys(replies).find((key) =>
      key.split(" ").every((word) => line.includes(`"${word}"`)),
    );
    asked.push(known ?? line);
    return known === undefined ? refused : replies[known];
  });
  return asked;
}

let loadMemoryBoard: typeof import("./memoryBoard").loadMemoryBoard;
let openMemory: typeof import("./memoryNote").openMemory;

beforeEach(async () => {
  daemon.runCommand.mockReset();
  vi.resetModules();
  ({ loadMemoryBoard } = await import("./memoryBoard"));
  ({ openMemory } = await import("./memoryNote"));
});

describe("loadMemoryBoard", () => {
  it("never asks for a recall the daemon does not announce", async () => {
    const asked = answering({
      commands: announcing("memory list"),
      "memory list": done(memoryList),
    });
    const board = await loadMemoryBoard("fr");
    expect(board.ok && board.value).toMatchObject({
      recall: null,
      can: { readsText: false, readsSkills: false, approvesSkills: false, refusesSkills: false },
    });
    expect(asked).toHaveLength(2);
  });

  it("offers each ability from the command that carries it", async () => {
    answering({
      commands: announcing("memory show", "memory recall", "skill approve"),
      "memory list": done(memoryList),
      "memory recall": done({ items: 12, budgettokens: 4000, usedtokens: 1200 }),
    });
    const board = await loadMemoryBoard("fr");
    expect(board.ok && board.value).toMatchObject({
      recall: { ok: true, value: { items: 12, budgetTokens: 4000, usedTokens: 1200 } },
      can: { readsText: true, readsSkills: false, approvesSkills: true, refusesSkills: false },
    });
  });

  it("keeps the memories on screen when only the recall is refused", async () => {
    answering({
      commands: announcing("memory recall"),
      "memory list": done(memoryList),
      "memory recall": refused,
    });
    const board = await loadMemoryBoard("fr");
    expect(board.ok && board.value.list.memories).toHaveLength(1);
    expect(board.ok && board.value.recall?.ok).toBe(false);
  });

  it("fails when the memories are refused", async () => {
    answering({ commands: announcing(), "memory list": refused });
    expect((await loadMemoryBoard("fr")).ok).toBe(false);
  });
});

describe("openMemory", () => {
  it("gives the text when the daemon reads it", async () => {
    const note = { key: "domain/a", kind: "feedback", title: "A", body: "" };
    answering({ "memory show": done(note) });
    expect(await openMemory("domain/a", true, "fr")).toEqual({
      ok: true,
      value: { note, place: null },
    });
  });

  it("gives the file, or the link when there is no file", async () => {
    answering({ "memory locate": done({ File: "/m/a.md", Link: "obsidian://a" }) });
    expect(await openMemory("domain/a", false, "fr")).toMatchObject({
      value: { note: null, place: "/m/a.md" },
    });
    answering({ "memory locate": done({ File: "", Link: "obsidian://a" }) });
    expect(await openMemory("domain/a", false, "fr")).toMatchObject({
      value: { place: "obsidian://a" },
    });
  });

  it("refuses a text without the kind a save would need", async () => {
    answering({ "memory show": done({ key: "domain/a", title: "A", body: "x" }) });
    expect((await openMemory("domain/a", true, "fr")).ok).toBe(false);
  });
});
