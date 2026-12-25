export const agentTabs = [
  "profile",
  "soul",
  "tools",
  "skills",
  "memory",
  "bots",
  "sessions",
] as const;

export type AgentTab = (typeof agentTabs)[number];
