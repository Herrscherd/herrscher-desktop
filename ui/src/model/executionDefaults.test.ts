import { describe, expect, it } from "vitest";
import {
  costFromDraft,
  defaultModeChoices,
  durationSeconds,
  type ExecutionDefaults,
  executionDefaultsWriteCall,
  parseExecutionDefaults,
  waitOptions,
} from "./executionDefaults";

const answer =
  '{"wait":"5m0s","wait_min":"1m0s","wait_max":"13m30s","mode":"ask","session_cost":12.5,"session_cost_max":1000,"day_cost":25,"day_cost_max":1000,"subagents":true,"subscriptions":false}';

const defaults: ExecutionDefaults = {
  wait: "5m0s",
  waitMin: "1m0s",
  waitMax: "13m30s",
  mode: "ask",
  sessionCost: 12.5,
  sessionCostMax: 1000,
  dayCost: 25,
  dayCostMax: 1000,
  subagents: true,
  subscriptions: false,
};

describe("parseExecutionDefaults", () => {
  it("reads the defaults, the caps and the switches the daemon answers in JSON", () => {
    expect(parseExecutionDefaults(answer)).toEqual(defaults);
  });

  it("refuses an answer that is not the defaults object", () => {
    expect(parseExecutionDefaults("[]")).toBeNull();
    expect(parseExecutionDefaults("pas du json")).toBeNull();
  });

  it("refuses a session or day cost that is negative or missing", () => {
    expect(
      parseExecutionDefaults(answer.replace('"session_cost":12.5', '"session_cost":-1')),
    ).toBeNull();
    expect(parseExecutionDefaults(answer.replace(',"session_cost":12.5', ""))).toBeNull();
    expect(parseExecutionDefaults(answer.replace('"day_cost":25', '"day_cost":-1'))).toBeNull();
    expect(parseExecutionDefaults(answer.replace(',"day_cost":25', ""))).toBeNull();
  });

  it("refuses an answer without the bounds the daemon sends", () => {
    expect(parseExecutionDefaults(answer.replace(',"wait_max":"13m30s"', ""))).toBeNull();
    expect(parseExecutionDefaults(answer.replace(',"session_cost_max":1000', ""))).toBeNull();
    expect(parseExecutionDefaults(answer.replace(',"day_cost_max":1000', ""))).toBeNull();
  });

  it("refuses a switch that is not a boolean", () => {
    expect(
      parseExecutionDefaults(answer.replace('"subagents":true', '"subagents":"on"')),
    ).toBeNull();
  });
});

describe("executionDefaultsWriteCall", () => {
  it("writes only the field that changed", () => {
    expect(executionDefaultsWriteCall({ wait: "10m0s" }).input).toEqual({ wait: "10m0s" });
    expect(executionDefaultsWriteCall({ sessionCost: 0 }).input).toEqual({
      "session-cost": 0,
    });
  });

  it("writes the daily cap and the two switches as on or off", () => {
    expect(executionDefaultsWriteCall({ dayCost: 30 }).input).toEqual({ "day-cost": 30 });
    expect(executionDefaultsWriteCall({ subagents: false }).input).toEqual({ subagents: "off" });
    expect(executionDefaultsWriteCall({ subscriptions: true }).input).toEqual({
      subscriptions: "on",
    });
  });

  it("writes the default mode", () => {
    expect(executionDefaultsWriteCall({ mode: "accept-edits" }).input).toEqual({
      mode: "accept-edits",
    });
  });
});

describe("defaultModeChoices", () => {
  const quick = ["plan", "accept-edits", "auto"].map((mode) => ({ kind: "quick", mode }));

  it("offers the three quick modes when the daemon keeps one of them or none", () => {
    expect(defaultModeChoices("auto")).toEqual(quick);
    expect(defaultModeChoices("")).toEqual(quick);
  });

  it("adds the stored mode as a fourth choice, never passed off as a quick one", () => {
    expect(defaultModeChoices("ask")).toEqual([
      ...quick,
      { kind: "stored", mode: "ask", known: "ask" },
    ]);
    expect(defaultModeChoices("a-later-mode").at(-1)).toEqual({
      kind: "stored",
      mode: "a-later-mode",
      known: null,
    });
  });
});

describe("waitOptions", () => {
  it("offers only the waits the daemon accepts, the ceiling included", () => {
    expect(waitOptions(defaults)).toEqual(["1m0s", "2m0s", "5m0s", "10m0s", "13m30s"]);
  });

  it("keeps a current value the bounds do not cover, first among the choices", () => {
    expect(waitOptions({ ...defaults, wait: "30s" })[0]).toBe("30s");
  });
});

describe("durationSeconds", () => {
  it("reads the Go durations the daemon writes", () => {
    expect(durationSeconds("13m30s")).toBe(810);
    expect(durationSeconds("1h0m0s")).toBe(3600);
    expect(durationSeconds("")).toBeNaN();
  });
});

describe("costFromDraft", () => {
  it("accepts a cost within the daemon's bound", () => {
    expect(costFromDraft(" 12.5 ", 1000)).toBe(12.5);
    expect(costFromDraft("1000", 1000)).toBe(1000);
    expect(costFromDraft("12,50", 1000)).toBe(12.5);
    expect(costFromDraft("", 1000)).toBe(0);
  });

  it("refuses a negative, non-numeric or over-bound draft", () => {
    expect(costFromDraft("-1", 1000)).toBeNull();
    expect(costFromDraft("abc", 1000)).toBeNull();
    expect(costFromDraft("1001", 1000)).toBeNull();
  });
});
