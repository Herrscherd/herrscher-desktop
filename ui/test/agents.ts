import type { AgentProfile } from "../src/model/agentProfile";
import type { AgentOption } from "../src/model/agents";

export function agentProfile(patch: Partial<AgentProfile> = {}): AgentProfile {
  return {
    name: "reviewer",
    description: "",
    color: "",
    avatar: "",
    language: "",
    tags: [],
    backend: "",
    model: "",
    host: "",
    account: "",
    accountFallback: "inherit",
    fallbackVendor: "",
    fallbackModel: "",
    sessionCostBudget: 0,
    isDefault: false,
    soul: "",
    reply: "mention",
    channels: [],
    tokens: {},
    contextDelta: "inherit",
    stablePrefix: "inherit",
    createdAt: "",
    sessionCount: null,
    memoryCount: null,
    visibility: "",
    soulSessions: null,
    delivered: [],
    reviews: [],
    avatarFrame: null,
    botIdentities: [],
    ...patch,
  };
}

export function agentOption(patch: Partial<AgentOption> = {}): AgentOption {
  return {
    name: "reviewer",
    isDefault: false,
    tags: [],
    backend: "",
    color: "",
    description: "",
    avatar: "",
    avatarFrame: null,
    tokens: {},
    ...patch,
  };
}
