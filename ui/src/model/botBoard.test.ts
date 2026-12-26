import { describe, expect, it } from "vitest";
import { agentProfile } from "../../test/agents";
import { botsOfProfile } from "./botBoard";

describe("botsOfProfile", () => {
  it("makes one bot per gateway holding a token", () => {
    const profile = agentProfile({
      name: "Rin",
      soul: "Calme.",
      tokens: { discord: true, telegram: false, slack: true },
    });
    expect(
      botsOfProfile(profile).map(({ agent, gateway, persona }) => [agent, gateway, persona]),
    ).toEqual([
      ["Rin", "discord", "Calme."],
      ["Rin", "slack", "Calme."],
    ]);
  });
});
