import { describe, expect, it } from "vitest";
import { skillApproveArgv } from "./skills";

describe("skill approve argv", () => {
  it("approves the named skill through the skill verb with its key flag", () => {
    expect(skillApproveArgv("deploy-staging")).toEqual([
      "skill",
      "approve",
      "--key=deploy-staging",
    ]);
  });
});
