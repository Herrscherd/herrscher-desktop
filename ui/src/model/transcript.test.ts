import { describe, expect, it } from "vitest";
import type { Entry, ToolState } from "./events";
import {
  activeStep,
  finishedSpanMs,
  groupTranscript,
  runningSpanMs,
  stepCount,
  stepsSpan,
  type ToolEntry,
} from "./transcript";

const user: Entry = {
  kind: "user",
  key: "u1",
  author: "Shan",
  text: "Bonjour",
  at: null,
  origin: null,
  delegated: false,
  from: null,
  authorId: null,
};

function tool(key: string, state: ToolState = "succeeded"): Entry {
  return {
    kind: "tool",
    key,
    id: key,
    tool: "Read",
    detail: "a.go",
    label: "Read a.go",
    state,
    error: "",
    since: null,
    endedAt: null,
  };
}

const reply: Entry = {
  kind: "assistant",
  key: "a1",
  text: "Fait",
  at: null,
  done: true,
  cost: 0.02,
  outcome: "completed",
};

describe("groupTranscript", () => {
  it("keeps a user message in its own block", () => {
    expect(groupTranscript([user])).toEqual([{ kind: "user", key: "u1", entry: user }]);
  });

  it("gathers consecutive tool calls into one steps item", () => {
    const blocks = groupTranscript([user, tool("t1"), tool("t2"), reply]);
    expect(blocks).toHaveLength(2);
    expect(blocks[1]).toMatchObject({
      kind: "agent",
      items: [
        { kind: "steps", entries: [{ key: "t1" }, { key: "t2" }] },
        { kind: "reply", entry: { key: "a1" } },
      ],
    });
  });

  it("starts a new steps item after a reply", () => {
    const blocks = groupTranscript([tool("t1"), reply, tool("t2")]);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({
      kind: "agent",
      items: [
        { kind: "steps", entries: [{ key: "t1" }] },
        { kind: "reply", entry: { key: "a1" } },
        { kind: "steps", entries: [{ key: "t2" }] },
      ],
    });
  });

  it("opens a new agent block after each user message", () => {
    const blocks = groupTranscript([tool("t1"), user, tool("t2")]);
    expect(blocks.map((block) => block.kind)).toEqual(["agent", "user", "agent"]);
  });

  it("returns no block for an empty transcript", () => {
    expect(groupTranscript([])).toEqual([]);
  });
});

describe("stepCount", () => {
  it("counts tool calls across steps items only", () => {
    const [block] = groupTranscript([tool("t1"), tool("t2"), reply, tool("t3")]);
    expect(block?.kind === "agent" ? stepCount(block.items) : -1).toBe(3);
  });
});

function stepsOf(entries: Entry[]) {
  const [block] = groupTranscript(entries);
  return block?.kind === "agent" ? block.items : [];
}

describe("activeStep", () => {
  it("returns the last started step while the turn runs", () => {
    const items = stepsOf([tool("a", "started"), tool("b", "started")]);
    expect(activeStep(items, true)?.key).toBe("b");
  });

  it("returns nothing once the turn is over", () => {
    const items = stepsOf([tool("a", "started"), user]);
    expect(activeStep(items, false)).toBeNull();
  });

  it("ignores the steps that already ended", () => {
    const items = stepsOf([tool("a", "started"), tool("b")]);
    expect(activeStep(items, true)?.key).toBe("a");
  });

  it("returns nothing when no step is started", () => {
    expect(activeStep(stepsOf([tool("a")]), true)).toBeNull();
  });
});

describe("step spans", () => {
  const dated = { ...tool("s"), since: 10_000, endedAt: 14_500 } as ToolEntry;

  it("measures a finished step from its start to its end", () => {
    expect(finishedSpanMs(dated as ToolEntry)).toBe(4_500);
  });

  it("gives no finished span while the step is still running", () => {
    expect(finishedSpanMs({ ...dated, endedAt: null } as ToolEntry)).toBeNull();
  });

  it("gives no finished span when the start is unknown", () => {
    expect(finishedSpanMs({ ...dated, since: null } as ToolEntry)).toBeNull();
  });

  it("never reports a negative finished span", () => {
    expect(finishedSpanMs({ ...dated, endedAt: 9_000 } as ToolEntry)).toBe(0);
  });

  it("measures a running step up to now", () => {
    expect(runningSpanMs({ ...dated, endedAt: null } as ToolEntry, 12_000)).toBe(2_000);
  });

  it("never reports a negative running span", () => {
    expect(runningSpanMs({ ...dated, endedAt: null } as ToolEntry, 9_000)).toBe(0);
  });

  it("gives no running span when the start is unknown", () => {
    expect(runningSpanMs({ ...dated, since: null, endedAt: null } as ToolEntry, 12_000)).toBeNull();
  });

  it("sums the finished steps of a turn and reports no run in progress", () => {
    const items = [
      {
        kind: "steps" as const,
        key: "s",
        entries: [
          { ...dated, key: "a" } as ToolEntry,
          { ...dated, key: "b", since: 20_000, endedAt: 21_000 } as ToolEntry,
        ],
      },
    ];
    expect(stepsSpan(items)).toEqual({ milliseconds: 5_500, running: false });
  });

  it("flags the total as in progress while one step still runs", () => {
    const items = [
      {
        kind: "steps" as const,
        key: "s",
        entries: [
          { ...dated, key: "a" } as ToolEntry,
          { ...dated, key: "b", since: 20_000, endedAt: null } as ToolEntry,
        ],
      },
    ];
    expect(stepsSpan(items)).toEqual({ milliseconds: 4_500, running: true });
  });

  it("gives no span when no step has started or finished", () => {
    const items = [
      {
        kind: "steps" as const,
        key: "s",
        entries: [{ ...dated, since: null, endedAt: null } as ToolEntry],
      },
    ];
    expect(stepsSpan(items)).toBeNull();
  });
});
