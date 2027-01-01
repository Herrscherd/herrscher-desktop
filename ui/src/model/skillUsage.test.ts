import { describe, expect, it } from "vitest";
import { parseSkillUsage } from "./skillUsage";

describe("parseSkillUsage", () => {
  it("takes the menu weight of sessions without an agent, never an agent's", () => {
    const usage = parseSkillUsage(
      '{"skills":[],"weights":[{"agent":"Rin","menuTokens":10},{"menuTokens":2400}]}',
    );
    expect(usage?.menuWithoutAgent).toBe(2400);
    expect(
      parseSkillUsage('{"skills":[],"weights":[{"agent":"Rin","menuTokens":10}]}')
        ?.menuWithoutAgent,
    ).toBeNull();
  });

  it("says when some days could not be read", () => {
    expect(parseSkillUsage('{"skills":[],"unreadableDays":["2026-12-01"]}')?.partial).toBe(true);
    expect(parseSkillUsage('{"skills":[]}')?.partial).toBe(false);
  });

  it("counts the openings of each agent", () => {
    const usage = parseSkillUsage(
      '{"skills":[{"name":"a","openings":43,"agents":[{"key":"Rin","count":12}]}]}',
    );
    expect(usage?.skills[0]?.byAgent.get("Rin")).toBe(12);
  });
});
