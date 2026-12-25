import { describe, expect, it } from "vitest";
import type { AgentProfile } from "./agentProfile";
import { botsOf, linkedGateways } from "./bots";

function profile(
  name: string,
  tokens: Record<string, boolean>,
  channels: string[] = [],
): AgentProfile {
  return {
    name,
    description: "",
    color: "",
    avatar: "",
    language: "",
    tags: [],
    backend: "",
    model: "sonnet",
    host: "",
    account: "",
    accountFallback: "inherit",
    fallbackVendor: "",
    fallbackModel: "",
    sessionCostBudget: 0,
    isDefault: false,
    soul: "",
    reply: "mention",
    channels,
    tokens,
    contextDelta: "inherit",
    stablePrefix: "inherit",
  };
}

describe("botsOf", () => {
  const herrscher = profile("herrscher", { discord: true, telegram: false }, ["discord:#dev"]);
  const agents = [herrscher, profile("plain", {}), profile("unlinked", { telegram: false })];

  it("keeps the agents holding a bot token on a gateway", () => {
    expect(botsOf(agents).map((agent) => agent.name)).toEqual(["herrscher"]);
  });

  it("lists the linked gateways of an agent", () => {
    expect(linkedGateways(herrscher)).toEqual(["discord"]);
    expect(linkedGateways(profile("x", { slack: true, matrix: false }))).toEqual(["slack"]);
  });
});
