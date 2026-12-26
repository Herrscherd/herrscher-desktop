import { describe, expect, it } from "vitest";
import { agentProfile } from "../../test/agents";
import {
  agentSessions,
  gatewaysOf,
  parseAgentProfile,
  replyKey,
  soulHoldersOf,
} from "./agentProfile";
import type { Session } from "./sessions";

const profileJson = JSON.stringify({
  name: "reviewer",
  description: "Relit les PR",
  color: "#5eead4",
  avatar: "🔍",
  language: "fr",
  tags: ["review"],
  backend: "claude",
  model: "sonnet-5-5",
  host: "build1",
  account: "pro",
  accountFallback: "on",
  fallbackVendor: "grok",
  fallbackModel: "grok-4",
  sessionCostBudget: 3,
  default: true,
  soul: "# Reviewer\n\nTu relis.",
  reply: "mention",
  channels: [],
  tokens: {},
  contextDelta: "on",
  stablePrefix: "inherit",
});

const profileFields = agentProfile({
  name: "reviewer",
  description: "Relit les PR",
  color: "#5eead4",
  avatar: "🔍",
  language: "fr",
  tags: ["review"],
  backend: "claude",
  model: "sonnet-5-5",
  host: "build1",
  account: "pro",
  accountFallback: "on",
  fallbackVendor: "grok",
  fallbackModel: "grok-4",
  sessionCostBudget: 3,
  isDefault: true,
  soul: "# Reviewer\n\nTu relis.",
  reply: "mention",
  channels: [],
  tokens: {},
  contextDelta: "on",
  stablePrefix: "inherit",
});

describe("parseAgentProfile", () => {
  it("reads the identity, soul, reply rule and switches of an agent", () => {
    expect(parseAgentProfile(profileJson)).toEqual(profileFields);
  });

  it("reads the age, the counts, the visibility, the frame and the bots when the daemon gives them", () => {
    const frame = { zoom: 115, turn: 90, x: 0, y: 0 };
    const reading = parseAgentProfile(
      JSON.stringify({
        ...JSON.parse(profileJson),
        createdAt: "2026-11-04T09:00:00Z",
        sessionCount: 38,
        memoryCount: 41,
        visibility: "org:VSK Studio",
        avatarFrame: frame,
        botIdentities: [
          {
            gateway: "discord",
            handle: "@Rin",
            place: "VSK Studio",
            push: true,
            renamesPerHour: 2,
          },
          { gateway: "telegram", handle: "@RinBot" },
          { handle: "sans passerelle" },
        ],
      }),
    );
    expect(reading).toEqual({
      ...profileFields,
      createdAt: "2026-11-04T09:00:00Z",
      sessionCount: 38,
      memoryCount: 41,
      visibility: "org:VSK Studio",
      avatarFrame: frame,
      botIdentities: [
        { gateway: "discord", handle: "@Rin", place: "VSK Studio", push: true, renamesPerHour: 2 },
        { gateway: "telegram", handle: "@RinBot", place: "", push: false, renamesPerHour: null },
      ],
    });
  });

  it("reads an unset description, color, model and budget as empty and zero, and a missing default as false", () => {
    expect(
      parseAgentProfile(
        JSON.stringify({
          ...JSON.parse(profileJson),
          description: undefined,
          color: undefined,
          model: undefined,
          sessionCostBudget: undefined,
          default: undefined,
        }),
      ),
    ).toMatchObject({
      description: "",
      color: "",
      model: "",
      sessionCostBudget: 0,
      isDefault: false,
    });
  });

  it("reads a session budget of zero or less as no budget", () => {
    expect(
      parseAgentProfile(JSON.stringify({ ...JSON.parse(profileJson), sessionCostBudget: -2 }))
        ?.sessionCostBudget,
    ).toBe(0);
  });

  it("rejects an account fallback switch it does not know", () => {
    expect(
      parseAgentProfile(JSON.stringify({ ...JSON.parse(profileJson), accountFallback: "maybe" })),
    ).toBeNull();
  });

  it("reads the bot tokens and the channels the agent speaks in", () => {
    expect(
      parseAgentProfile(
        JSON.stringify({
          ...JSON.parse(profileJson),
          channels: ["discord:1234", "telegram:-99"],
          tokens: { discord: true, telegram: false },
        }),
      ),
    ).toMatchObject({
      channels: ["discord:1234", "telegram:-99"],
      tokens: { discord: true, telegram: false },
    });
  });

  it("ignores token entries that are not flags", () => {
    expect(
      parseAgentProfile(
        JSON.stringify({ ...JSON.parse(profileJson), tokens: { discord: "yes", telegram: true } }),
      )?.tokens,
    ).toEqual({ telegram: true });
    expect(
      parseAgentProfile(JSON.stringify({ ...JSON.parse(profileJson), tokens: null }))?.tokens,
    ).toEqual({});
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
        accountFallback: "inherit",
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

describe("gatewaysOf", () => {
  const profile = (channels: string[], tokens: Record<string, boolean>) => ({
    ...profileFields,
    channels,
    tokens,
  });

  it("lists each gateway with its link state and the conversations of that gateway", () => {
    expect(
      gatewaysOf(
        profile(["discord:1234", "telegram:-99", "discord:5678"], {
          telegram: false,
          discord: true,
        }),
      ),
    ).toEqual([
      { kind: "telegram", linked: false, conversations: ["-99"] },
      { kind: "discord", linked: true, conversations: ["1234", "5678"] },
    ]);
  });

  it("is empty when the daemon reports no gateway", () => {
    expect(gatewaysOf(profile([], {}))).toEqual([]);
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

describe("ce que reçoivent les sessions", () => {
  it("lit chaque fichier livré, et ignore celui sans chemin", () => {
    const delivered = [
      { path: "AGENTS.md", source: "SOUL.md", readers: ["codex"] },
      { path: ".mcp.json", servers: 0 },
      { source: "SOUL.md" },
    ];
    const reading = parseAgentProfile(JSON.stringify({ ...JSON.parse(profileJson), delivered }));
    const blank = { source: "", includes: [], readers: [], servers: null, permission: "" };
    expect(reading?.delivered).toEqual([
      { ...blank, path: "AGENTS.md", source: "SOUL.md", readers: ["codex"] },
      { ...blank, path: ".mcp.json", servers: 0 },
    ]);
  });
});

describe("soulHoldersOf", () => {
  const open = [
    { name: "a", agent: "reviewer" },
    { name: "b", agent: "builder" },
  ] as Session[];

  it("croit le démon, même quand il dit qu’aucune session ne garde l’ancienne âme", () => {
    expect(soulHoldersOf({ name: "reviewer", soulSessions: [] }, open)).toEqual([]);
  });

  it("prend sinon les sessions ouvertes de cet agent seul", () => {
    const holders = soulHoldersOf({ name: "reviewer", soulSessions: null }, open);
    expect(holders.map((holder) => holder.name)).toEqual(["a"]);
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

describe("gatewaysOf with the daemon's gateway kinds", () => {
  const profile = (channels: string[], tokens: Record<string, boolean>) => ({
    ...profileFields,
    channels,
    tokens,
  });

  it("lists every gateway the daemon runs once, in the order the daemon gives them", () => {
    expect(
      gatewaysOf(profile(["slack:C1"], { discord: true }), ["slack", "discord", "discord"]),
    ).toEqual([
      { kind: "slack", linked: false, conversations: ["C1"] },
      { kind: "discord", linked: true, conversations: [] },
    ]);
  });

  it("keeps a gateway that only the token map names", () => {
    expect(gatewaysOf(profile([], { telegram: false }), [])).toEqual([
      { kind: "telegram", linked: false, conversations: [] },
    ]);
  });
});
