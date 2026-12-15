import { describe, expect, it } from "vitest";
import { executionDefaultsWriteArgv, parseExecutionDefaults, waitLabel, waitOptions } from "./executionDefaults";

describe("parseExecutionDefaults", () => {
  it("reads the defaults the daemon answers in JSON", () => {
    expect(parseExecutionDefaults('{"wait":"5m0s","mode":"ask","session_cost":12.5}')).toEqual({
      wait: "5m0s",
      mode: "ask",
      sessionCost: 12.5,
    });
  });

  it("refuses an answer that is not the defaults object", () => {
    expect(parseExecutionDefaults("[]")).toBeNull();
    expect(parseExecutionDefaults("pas du json")).toBeNull();
  });

  it("refuses a session cost that is negative or missing", () => {
    expect(parseExecutionDefaults('{"wait":"5m0s","mode":"ask","session_cost":-1}')).toBeNull();
    expect(parseExecutionDefaults('{"wait":"5m0s","mode":"ask"}')).toBeNull();
  });
});

describe("executionDefaultsWriteArgv", () => {
  it("writes only the field that changed", () => {
    expect(executionDefaultsWriteArgv({ wait: "15m0s" })).toEqual(["approve", "defaults", "--wait=15m0s"]);
    expect(executionDefaultsWriteArgv({ sessionCost: 0 })).toEqual(["approve", "defaults", "--session-cost=0"]);
  });

  it("writes the default mode", () => {
    expect(executionDefaultsWriteArgv({ mode: "accept-edits" })).toEqual([
      "approve",
      "defaults",
      "--mode=accept-edits",
    ]);
  });
});

describe("waitOptions and waitLabel", () => {
  it("offers the daemon's own durations and keeps an unknown current value", () => {
    expect(waitOptions("5m0s")).toContain("5m0s");
    expect(waitOptions("7m0s")[0]).toBe("7m0s");
  });

  it("shows a duration in its short form", () => {
    expect(waitLabel("5m0s")).toBe("5m");
    expect(waitLabel("1h0m0s")).toBe("1h");
  });
});
