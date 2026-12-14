import { describe, expect, it } from "vitest";
import { setReplyArgv } from "./agentReply";

describe("setReplyArgv", () => {
  it("names the agent and the rule as flags of agent set-reply", () => {
    expect(setReplyArgv("rin", "channels")).toEqual([
      "agent",
      "set-reply",
      "--name=rin",
      "--rule=channels",
    ]);
  });
});
