import { describe, expect, it } from "vitest";
import type { DaemonVerb } from "./commands";
import { skillApprovalAvailable, skillApproveArgv } from "./skills";

const verb = (path: string[]): DaemonVerb => ({ path, help: "", params: [], tool: false });

describe("skill approve argv", () => {
  it("approves the named skill through the skill verb with its key flag", () => {
    expect(skillApproveArgv("deploy-staging")).toEqual([
      "skill",
      "approve",
      "--key=deploy-staging",
    ]);
  });
});

describe("skill approval availability", () => {
  it("is available when the daemon lists the skill approve verb", () => {
    expect(skillApprovalAvailable([verb(["memory", "list"]), verb(["skill", "approve"])])).toBe(
      true,
    );
  });

  it("is unavailable when the daemon does not list the verb", () => {
    expect(skillApprovalAvailable([verb(["memory", "list"]), verb(["skill", "list"])])).toBe(false);
  });

  it("is unavailable when no verb is listed", () => {
    expect(skillApprovalAvailable([])).toBe(false);
  });
});
