import { describe, expect, it } from "vitest";
import { stepRuns, type ToolEntry } from "../model/transcript";
import { foldedCount, foldedKey, runPlaces, toolDoneTone, toolFolds, toolVerb } from "./toolLook";

describe("toolVerb", () => {
  it("names a running shell step as launched", () => {
    expect(toolVerb("Bash", true)).toBe("tool.bashRunning");
  });

  it("names a finished shell step as executed", () => {
    expect(toolVerb("Bash", false)).toBe("tool.bash");
  });

  it("keeps the verb of the other tools while they run", () => {
    expect(toolVerb("Read", true)).toBe("tool.read");
  });
});

describe("toolDoneTone", () => {
  it("colours a finished read with the muted tone", () => {
    expect(toolDoneTone("Read")).toBe("mu");
  });

  it("falls back to the muted tone for an unknown tool", () => {
    expect(toolDoneTone("OutilInconnu")).toBe("mu");
  });

  it("colours a finished write with the sage tone", () => {
    expect(toolDoneTone("Write")).toBe("sage");
  });

  it("colours a finished edit with the sage tone", () => {
    expect(toolDoneTone("Edit")).toBe("sage");
  });
});

describe("runPlaces", () => {
  it("names once each place the folded reads went through", () => {
    const read = (key: string, paths?: string[]): ToolEntry => ({
      kind: "tool",
      key,
      id: key,
      tool: "Read",
      detail: key,
      label: key,
      state: "succeeded",
      error: "",
      since: null,
      endedAt: null,
      ...(paths === undefined ? {} : { paths }),
    });
    const [run] = stepRuns(
      [read("1", ["core/"]), read("2", ["core/", "gateways/"]), read("3")],
      toolFolds,
    );
    expect(run === undefined ? null : runPlaces(run)).toEqual(["core/", "gateways/"]);
  });
});

describe("foldedCount", () => {
  const step = (key: string, tool: string, detail: string): ToolEntry => ({
    kind: "tool",
    key,
    id: key,
    tool,
    detail,
    label: `${tool} ${detail}`,
    state: "succeeded",
    error: "",
    since: null,
    endedAt: null,
  });
  const foldedOf = (...entries: ToolEntry[]) =>
    stepRuns(entries, toolFolds).map((run) => {
      const folded = foldedCount(run);
      return folded === null ? null : [folded.look.key, folded.count];
    });

  it("counts the files read, not the calls", () => {
    expect(
      foldedOf(step("1", "Read", "a.go"), step("2", "Read", "b.go"), step("3", "Read", "a.go")),
    ).toEqual([["tool.readMany", 2]]);
  });

  it("keeps the plain line of a file read twice", () => {
    expect(foldedOf(step("1", "Read", "a.go"), step("2", "Read", "a.go"))).toEqual([null]);
  });

  it("counts every sub-agent launched, even on the same task", () => {
    expect(foldedOf(step("1", "Agent", "relis"), step("2", "Agent", "relis"))).toEqual([
      ["tool.agentMany", 2],
    ]);
  });

  it("never folds two commands", () => {
    expect(foldedOf(step("1", "Bash", "ls"), step("2", "Bash", "ls"))).toEqual([null, null]);
  });

  it("says each sub-agent has its own thread only when every one of them has", () => {
    const folded = stepRuns([step("1", "Agent", "a"), step("2", "Agent", "b")], toolFolds).map(
      foldedCount,
    )[0];
    if (folded === null || folded === undefined) {
      throw new Error("les deux lancements auraient dû être regroupés");
    }
    expect(foldedKey(folded, 2)).toBe("tool.agentThreads");
    expect(foldedKey(folded, 1)).toBe("tool.agentMany");
  });
});
