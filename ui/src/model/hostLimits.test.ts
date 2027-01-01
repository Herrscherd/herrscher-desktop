import { describe, expect, it } from "vitest";
import { hostLimitCall, hostLimitsOf, parseTypedMemory } from "./hostLimits";

const gibibyte = 1024 ** 3;

describe("hostLimitsOf", () => {
  it("knows nothing of a host whose daemon gives no limits", () => {
    expect(hostLimitsOf({ name: "build1" })).toBeNull();
  });

  it("keeps an unset ceiling apart from a zero one and drops an unknown policy", () => {
    expect(
      hostLimitsOf({ limits: { toolmemorybytes: 0, oneheavytool: "yes", onkilled: "loop" } }),
    ).toEqual({ toolMemoryBytes: null, projects: [], oneHeavyTool: false, onKilled: null });
  });

  it("reads the ceiling each project has of its own", () => {
    const projects = [{ project: "vogt", memorybytes: 8 * gibibyte }];
    expect(hostLimitsOf({ limits: { projects } })?.projects).toEqual([
      { project: "vogt", memoryBytes: 8 * gibibyte },
    ]);
  });
});

describe("parseTypedMemory", () => {
  it.each([
    ["6 Go", 6],
    ["6", 6],
    ["1,5go", 1.5],
    ["1.5 GiB", 1.5],
  ])("reads %s", (typed, gibibytes) => {
    expect(parseTypedMemory(typed)).toBe(gibibytes * gibibyte);
  });

  it.each(["", "0", "-6", "beaucoup", "6 Mo", "6 Go 2"])("refuses « %s »", (typed) => {
    expect(parseTypedMemory(typed)).toBeNull();
  });
});

describe("hostLimitCall", () => {
  it("changes only the limit that was touched", () => {
    const params = [
      hostLimitCall("local", { limit: "toolMemory", bytes: 6 * gibibyte }),
      hostLimitCall("local", { limit: "oneHeavyTool", on: false }),
      hostLimitCall("local", { limit: "onKilled", policy: "retry" }),
    ].map((call) => call.params);
    expect(params).toEqual([
      { name: "local", "tool-memory": "6442450944" },
      { name: "local", "one-heavy-tool": "false" },
      { name: "local", "on-killed": "retry" },
    ]);
  });
});
