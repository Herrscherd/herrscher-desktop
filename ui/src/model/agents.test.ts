import { describe, expect, it } from "vitest";
import { parseAgentList } from "./agents";

describe("parseAgentList", () => {
  it("reads name, tags and backend of each agent", () => {
    const json = JSON.stringify([
      { name: "reviewer", tags: ["review", "fast"], backend: "claude" },
      { name: "builder", tags: [], backend: "codex" },
    ]);
    expect(parseAgentList(json)).toEqual([
      { name: "reviewer", tags: ["review", "fast"], backend: "claude" },
      { name: "builder", tags: [], backend: "codex" },
    ]);
  });

  it("accepts an empty list", () => {
    expect(parseAgentList("[]")).toEqual([]);
  });

  it("rejects a reply that is not a list of named agents", () => {
    expect(parseAgentList("{}")).toBeNull();
    expect(parseAgentList("garbage")).toBeNull();
    expect(parseAgentList(JSON.stringify([{ tags: [] }]))).toBeNull();
    expect(parseAgentList(JSON.stringify(["agent"]))).toBeNull();
  });
});
