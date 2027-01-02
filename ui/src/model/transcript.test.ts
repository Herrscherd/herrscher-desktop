import { describe, expect, it } from "vitest";
import type { Entry, ToolState } from "./events";
import {
  activeStep,
  finishedSpanMs,
  groupTranscript,
  runningSpanMs,
  stepCount,
  stepRuns,
  stepsSpan,
  type ToolEntry,
  withoutAwaitedTool,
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
  tables: [],
  quote: null,
  at: null,
  done: true,
  cost: 0.02,
  outcome: "completed",
};

describe("groupTranscript", () => {
  it("opens no agent block on a finished reply that says nothing, unless it failed", () => {
    const empty: Entry = { ...reply, text: "", cost: 0, outcome: "completed" };
    expect(groupTranscript([empty, user])).toEqual([{ kind: "user", key: "u1", entry: user }]);
    expect(groupTranscript([{ ...empty, outcome: "failed" }])).toHaveLength(1);
  });

  it("keeps an outage line between the steps it interrupted", () => {
    const outage: Entry = {
      kind: "outage",
      key: "o1",
      provider: "Anthropic",
      code: 529,
      at: 0,
      attempt: 2,
      lostMs: 8000,
    };
    expect(groupTranscript([user, tool("t1"), outage, tool("t2")])[1]).toMatchObject({
      kind: "agent",
      items: [
        { kind: "steps", entries: [{ key: "t1" }] },
        { kind: "outage", entry: { key: "o1" } },
        { kind: "steps", entries: [{ key: "t2" }] },
      ],
    });
  });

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

  it("spans from the first start to the last end, waits included", () => {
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
    expect(stepsSpan(items)).toEqual({ milliseconds: 11_000, running: false });
  });

  it("flags the span as in progress while one step still runs", () => {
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
    expect(stepsSpan(items)).toEqual({ milliseconds: 10_000, running: true });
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

describe("stepRuns", () => {
  const step = (key: string, name: string, detail: string, state: ToolState = "succeeded") =>
    ({ ...tool(key, state), tool: name, detail }) as ToolEntry;
  const reads = (name: string) => name === "Read" || name === "Agent";
  const shapes = (entries: ToolEntry[]) =>
    stepRuns(entries, reads).map((run) => [run.entries.map((entry) => entry.key), run.subjects]);

  it("gathers neighbouring calls of one foldable tool and lists each subject once", () => {
    expect(
      shapes([
        step("g", "Grep", "wire."),
        step("r1", "Read", "a.go"),
        step("r2", "Read", "b.go"),
        step("r3", "Read", "a.go"),
        step("s1", "Agent", "a.go"),
      ]),
    ).toEqual([
      [["g"], ["wire."]],
      [
        ["r1", "r2", "r3"],
        ["a.go", "b.go"],
      ],
      [["s1"], ["a.go"]],
    ]);
  });

  it("keeps apart the calls of a tool that does not fold", () => {
    expect(shapes([step("b1", "Bash", "ls"), step("b2", "Bash", "ls")])).toHaveLength(2);
  });

  it("leaves a running or failed call on its own line", () => {
    expect(
      shapes([
        step("r1", "Read", "a.go"),
        step("r2", "Read", "b.go", "failed"),
        step("r3", "Read", "c.go"),
        step("r4", "Read", "d.go", "started"),
      ]).map(([keys]) => keys),
    ).toEqual([["r1"], ["r2"], ["r3"], ["r4"]]);
  });
});

describe("withoutAwaitedTool", () => {
  const command = { ...tool("b", "started"), tool: "Bash", detail: "go test" } as ToolEntry;
  const before = tool("a") as ToolEntry;
  const request = { tool: "Bash", subject: "go test" };

  it("leaves out the last call while its approval is asked", () => {
    expect(withoutAwaitedTool([before, command], request)).toEqual([before]);
  });

  it.each([
    ["nothing is asked", [before, command], null],
    ["another command is asked", [before, command], { tool: "Bash", subject: "go vet" }],
    ["another tool is asked", [before, command], { tool: "Write", subject: "go test" }],
    ["the call is over", [before, { ...command, state: "succeeded" as const }], request],
    ["something followed the call", [command, before], request],
  ])("keeps every entry when %s", (_, entries, awaited) => {
    expect(withoutAwaitedTool(entries, awaited)).toEqual(entries);
  });
});
