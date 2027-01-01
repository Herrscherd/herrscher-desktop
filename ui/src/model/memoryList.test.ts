import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { translator } from "../i18n";
import {
  changedText,
  foundMemories,
  globalCount,
  type MemoryList,
  memoryTypeText,
  parseMemoryList,
  reachedMemories,
  reachText,
  recalledTodayIn,
} from "./memoryList";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const t = translator("fr");
const now = new Date(2026, 11, 16, 15, 0).getTime();
const day = 24 * 60 * 60 * 1000;

function listOf(memories: object[], rest: object = {}): MemoryList {
  const list = parseMemoryList(
    JSON.stringify({ memories, total: memories.length, truncated: false, ...rest }),
  );
  if (list === null) {
    throw new Error("unreadable list");
  }
  return list;
}

const domain = { id: "domain/a", title: "A" };
const project = { id: "projects/herrscher/b", title: "B" };
const agent = { id: "agents/Rin/c", title: "C" };

describe("parseMemoryList", () => {
  it("reads today's daemon, whose rows carry neither kind nor summary", () => {
    expect(listOf([{ ...domain, recalls: 3, date: "2026-12-13" }]).memories[0]).toMatchObject({
      key: "domain/a",
      kind: "",
      summary: "",
      recalls: 3,
      project: null,
    });
  });

  it("names an untitled memory by its key", () => {
    expect(listOf([{ id: "domain/a" }]).memories[0]?.title).toBe("domain/a");
  });

  it("refuses an answer without a list instead of showing no memory", () => {
    expect(parseMemoryList("{}")).toBeNull();
    expect(parseMemoryList("perdu")).toBeNull();
  });
});

describe("loadWholeMemoryList", () => {
  let loadWholeMemoryList: typeof import("./memoryList").loadWholeMemoryList;

  function done(value: unknown): CommandOutcome {
    return {
      ok: true,
      reply: { kind: "done", text: JSON.stringify(value), notice: null, output: null },
    };
  }

  beforeEach(async () => {
    daemon.runCommand.mockReset();
    vi.resetModules();
    ({ loadWholeMemoryList } = await import("./memoryList"));
  });

  it("asks again for every memory when the first answer is cut", async () => {
    daemon.runCommand.mockImplementation(async (...call: unknown[]) =>
      JSON.stringify(call).includes("limit")
        ? done({ memories: [domain, project], total: 2, truncated: false })
        : done({ memories: [domain], total: 2, truncated: true }),
    );
    const list = await loadWholeMemoryList("fr");
    expect(list.ok && list.value.memories.length).toBe(2);
    expect(JSON.stringify(daemon.runCommand.mock.lastCall)).toMatch(/limit\W+2/);
  });

  it("asks once when the answer is whole", async () => {
    daemon.runCommand.mockResolvedValue(done({ memories: [domain], total: 1, truncated: false }));
    await loadWholeMemoryList("fr");
    expect(daemon.runCommand).toHaveBeenCalledTimes(1);
  });
});

describe("globalCount", () => {
  it("trusts the daemon's count, else counts a whole list, else says nothing", () => {
    expect(globalCount(listOf([domain], { globals: 31 }))).toBe(31);
    expect(globalCount(listOf([domain, project]))).toBe(1);
    expect(globalCount(listOf([domain], { truncated: true }))).toBeNull();
  });
});

describe("recalledTodayIn", () => {
  const today = { ...domain, lastRecalledAt: new Date(2026, 11, 16, 0, 5).toISOString() };
  const yesterday = { ...project, lastRecalledAt: new Date(2026, 11, 15, 23, 55).toISOString() };

  it("counts the memories recalled since midnight", () => {
    expect(recalledTodayIn(listOf([today, yesterday, agent]), now)).toEqual({
      memories: 1,
      turns: null,
    });
  });

  it("prefers the daemon's own figures", () => {
    const list = listOf([today], { recalledToday: { memories: 58, turns: 23 } });
    expect(recalledTodayIn(list, now)).toEqual({ memories: 58, turns: 23 });
  });

  it.each([{ truncated: true }, { recallsWarning: "journal illisible" }])(
    "does not count from a partial source: %o",
    (rest) => {
      expect(recalledTodayIn(listOf([today], rest), now)).toBeNull();
    },
  );
});

describe("reach", () => {
  const { memories } = listOf([domain, project, agent]);

  it("separates project memories from the others", () => {
    expect(reachedMemories(memories, "all")).toHaveLength(3);
    expect(reachedMemories(memories, "project").map(({ key }) => key)).toEqual([project.id]);
    expect(reachedMemories(memories, "global").map(({ key }) => key)).toEqual([
      domain.id,
      agent.id,
    ]);
  });

  it("names the project, the agent, or everywhere", () => {
    expect(memories.map((memory) => reachText(memory, t))).toEqual(["global", "herrscher", "Rin"]);
  });
});

describe("foundMemories", () => {
  it("keeps the search order, the listed facts, and a hit the list does not have", () => {
    const { memories } = listOf([{ ...domain, recalls: 3 }, project]);
    const found = foundMemories(memories, [
      { key: "projects/vogt/z", kind: "project", title: "Z" },
      { key: domain.id, kind: "feedback", title: "A" },
    ]);
    expect(found).toMatchObject([
      { key: "projects/vogt/z", project: "vogt", recalls: null },
      { key: domain.id, kind: "feedback", recalls: 3 },
    ]);
  });
});

describe("texts", () => {
  it("counts in weeks from the seventh day", () => {
    expect(changedText(now - 6 * day, now, t)).toBe("il y a 6 j");
    expect(changedText(now - 7 * day, now, t)).toBe("il y a 1 sem");
    expect(changedText(now - 15 * day, now, t)).toBe("il y a 2 sem");
  });

  it("calls a memory about the user a person", () => {
    expect(memoryTypeText("user", t)).toBe("personne");
    expect(memoryTypeText("feedback", t)).toBe("retour");
  });
});
