import { describe, expect, it } from "vitest";
import {
  durationSeconds,
  type ExecutionDefaults,
  executionDefaultsWriteArgv,
  parseExecutionDefaults,
  sessionCostFromDraft,
  waitLabel,
  waitOptions,
} from "./executionDefaults";

const answer =
  '{"wait":"5m0s","wait_min":"1m0s","wait_max":"13m30s","mode":"ask","session_cost":12.5,"session_cost_max":1000}';

const defaults: ExecutionDefaults = {
  wait: "5m0s",
  waitMin: "1m0s",
  waitMax: "13m30s",
  mode: "ask",
  sessionCost: 12.5,
  sessionCostMax: 1000,
};

describe("parseExecutionDefaults", () => {
  it("reads the defaults and their bounds the daemon answers in JSON", () => {
    expect(parseExecutionDefaults(answer)).toEqual(defaults);
  });

  it("refuses an answer that is not the defaults object", () => {
    expect(parseExecutionDefaults("[]")).toBeNull();
    expect(parseExecutionDefaults("pas du json")).toBeNull();
  });

  it("refuses a session cost that is negative or missing", () => {
    expect(
      parseExecutionDefaults(answer.replace('"session_cost":12.5', '"session_cost":-1')),
    ).toBeNull();
    expect(parseExecutionDefaults(answer.replace(',"session_cost":12.5', ""))).toBeNull();
  });

  it("refuses an answer without the bounds the daemon sends", () => {
    expect(parseExecutionDefaults(answer.replace(',"wait_max":"13m30s"', ""))).toBeNull();
    expect(parseExecutionDefaults(answer.replace(',"session_cost_max":1000', ""))).toBeNull();
  });
});

describe("executionDefaultsWriteArgv", () => {
  it("writes only the field that changed", () => {
    expect(executionDefaultsWriteArgv({ wait: "10m0s" })).toEqual([
      "approve",
      "defaults",
      "--wait=10m0s",
    ]);
    expect(executionDefaultsWriteArgv({ sessionCost: 0 })).toEqual([
      "approve",
      "defaults",
      "--session-cost=0",
    ]);
  });

  it("writes the default mode", () => {
    expect(executionDefaultsWriteArgv({ mode: "accept-edits" })).toEqual([
      "approve",
      "defaults",
      "--mode=accept-edits",
    ]);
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

describe("waitLabel", () => {
  it("shows a duration in its short form", () => {
    expect(waitLabel("5m0s")).toBe("5m");
    expect(waitLabel("1h0m0s")).toBe("1h");
    expect(waitLabel("13m30s")).toBe("13m30s");
  });
});

describe("durationSeconds", () => {
  it("reads the Go durations the daemon writes", () => {
    expect(durationSeconds("13m30s")).toBe(810);
    expect(durationSeconds("1h0m0s")).toBe(3600);
    expect(durationSeconds("")).toBeNaN();
  });
});

describe("sessionCostFromDraft", () => {
  it("accepts a cost within the daemon's bound", () => {
    expect(sessionCostFromDraft(" 12.5 ", 1000)).toBe(12.5);
    expect(sessionCostFromDraft("1000", 1000)).toBe(1000);
  });

  it("refuses an empty, negative, non-numeric or over-bound draft", () => {
    expect(sessionCostFromDraft("", 1000)).toBeNull();
    expect(sessionCostFromDraft("-1", 1000)).toBeNull();
    expect(sessionCostFromDraft("abc", 1000)).toBeNull();
    expect(sessionCostFromDraft("1001", 1000)).toBeNull();
  });
});
