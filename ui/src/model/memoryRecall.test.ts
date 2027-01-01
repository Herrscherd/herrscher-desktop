import { describe, expect, it } from "vitest";
import { commandLine } from "../verbs/call";
import { budgetUse, parseMemoryRecall, parseTypedCount, setRecallCall } from "./memoryRecall";

describe("parseTypedCount", () => {
  it.each([
    ["12", 12],
    ["4 000 jetons", 4000],
    ["4\u202f000 jetons", 4000],
    ["4,000 tokens", 4000],
    [" 1500 ", 1500],
  ])("reads %j", (typed, count) => {
    expect(parseTypedCount(typed)).toBe(count);
  });

  it.each(["", "0", "-3", "beaucoup", "1.5", "4 00", "12 souvenirs"])("refuses %j", (typed) => {
    expect(parseTypedCount(typed)).toBeNull();
  });
});

describe("budgetUse", () => {
  const recall = { items: 12, budgetTokens: 4000, usedTokens: 1200 };

  it("gives the used share, and nothing when one side is missing", () => {
    expect(budgetUse(recall)).toBe(0.3);
    expect(budgetUse({ ...recall, budgetTokens: 0 })).toBeNull();
    expect(budgetUse({ ...recall, usedTokens: null })).toBeNull();
  });
});

describe("the recall command", () => {
  it("leaves out what the daemon does not say", () => {
    expect(parseMemoryRecall('{"items":12}')).toEqual({
      items: 12,
      budgetTokens: null,
      usedTokens: null,
    });
    expect(parseMemoryRecall("[]")).toBeNull();
  });

  it("writes one setting at a time", () => {
    expect(commandLine(setRecallCall("items", 8))).toContain("memory recall --items=8");
    expect(commandLine(setRecallCall("budget", 6000))).toContain(
      "memory recall --budget-tokens=6000",
    );
  });
});
