export const settingsSections = [
  "providers",
  "skills",
  "mcp",
  "memory",
  "approvals",
  "hosts",
  "worktrees",
  "privacy",
  "health",
] as const;

export type SettingsSection = (typeof settingsSections)[number];

export const defaultSettingsSection: SettingsSection = "hosts";
