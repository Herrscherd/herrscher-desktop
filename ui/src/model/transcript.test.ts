import { describe, expect, it } from "vitest";
import type { Entry } from "./events";
import { groupTranscript, stepCount } from "./transcript";

const user: Entry = { kind: "user", key: "u1", author: "Shan", text: "Bonjour" };

function tool(key: string): Entry {
  return {
    kind: "tool",
    key,
    id: key,
    tool: "Read",
    detail: "a.go",
    label: "Read a.go",
    state: "succeeded",
    error: "",
    since: null,
  };
}

const reply: Entry = {
  kind: "assistant",
  key: "a1",
  text: "Fait",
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
