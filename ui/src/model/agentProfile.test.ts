import { describe, expect, it } from "vitest";
import { agentSessions, parseAgentProfile, replyKey } from "./agentProfile";
import type { Session } from "./sessions";

const profileJson = JSON.stringify({
  name: "reviewer",
  tags: ["review"],
  backend: "claude",
  soul: "# Reviewer\n\nTu relis.",
  reply: "mention",
  channels: [],
  tokens: {},
  contextDelta: "on",
  stablePrefix: "inherit",
});

describe("parseAgentProfile", () => {
  it("reads the identity, soul, reply rule and switches of an agent", () => {
    expect(parseAgentProfile(profileJson)).toEqual({
      name: "reviewer",
      tags: ["review"],
      backend: "claude",
      soul: "# Reviewer\n\nTu relis.",
      reply: "mention",
      contextDelta: "on",
      stablePrefix: "inherit",
    });
  });

  it("accepts an agent with no soul and no tags", () => {
    const profile = parseAgentProfile(
      JSON.stringify({
        name: "builder",
        tags: null,
        backend: "",
        soul: "",
        reply: "never",
        contextDelta: "off",
        stablePrefix: "invalid",
      }),
    );
    expect(profile).toMatchObject({ name: "builder", tags: [], soul: "", stablePrefix: "invalid" });
  });

  it("rejects a reply that is not an agent profile", () => {
    expect(parseAgentProfile("garbage")).toBeNull();
    expect(parseAgentProfile("[]")).toBeNull();
    expect(parseAgentProfile(JSON.stringify({ soul: "x" }))).toBeNull();
  });

  it("rejects a profile without a name, even when every other field is valid", () => {
    expect(parseAgentProfile(JSON.stringify({ ...JSON.parse(profileJson), name: "" }))).toBeNull();
    expect(
      parseAgentProfile(JSON.stringify({ ...JSON.parse(profileJson), name: undefined })),
    ).toBeNull();
  });

  it("rejects a switch state the daemon does not define", () => {
    expect(
      parseAgentProfile(JSON.stringify({ ...JSON.parse(profileJson), contextDelta: "maybe" })),
    ).toBeNull();
    expect(
      parseAgentProfile(JSON.stringify({ ...JSON.parse(profileJson), stablePrefix: undefined })),
    ).toBeNull();
  });
});

describe("replyKey", () => {
  it("names the translation of each known reply rule", () => {
    expect(replyKey("mention")).toBe("agents.reply.mention");
    expect(replyKey("channels")).toBe("agents.reply.channels");
    expect(replyKey("never")).toBe("agents.reply.never");
  });

  it("is null for a rule the app does not know", () => {
    expect(replyKey("always")).toBeNull();
  });
});

describe("agentSessions", () => {
  const session = (name: string, agent: string): Session => ({ name, agent }) as Session;

  it("keeps the sessions run by the named agent, in their order", () => {
    const sessions = [session("a", "reviewer"), session("b", "builder"), session("c", "reviewer")];
    expect(agentSessions(sessions, "reviewer").map((item) => item.name)).toEqual(["a", "c"]);
  });

  it("is empty when no session runs that agent", () => {
    expect(agentSessions([session("a", "")], "reviewer")).toEqual([]);
  });
});
