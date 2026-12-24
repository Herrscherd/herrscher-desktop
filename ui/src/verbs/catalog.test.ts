import { describe, expect, it } from "vitest";
import { argvOf } from "./argv";
import { agentSetReply } from "./catalog";

describe("setReplyArgv", () => {
  it("names the agent and the rule as flags of agent set-reply", () => {
    expect(argvOf(agentSetReply, { name: "rin", rule: "channels" })).toEqual([
      "agent",
      "set-reply",
      "--name=rin",
      "--rule=channels",
    ]);
  });
});
