import { mcpPaths } from "../model/mcpPaths";
import { storedColors } from "./agentProfile";
import { verb, verbParam } from "./daemonVerbs";
import marks from "./mcpMarks.json";

export const mcpVerbs = [
  verb(mcpPaths.discover, "chercher les serveurs déclarés hors de Herrscher"),
  verb(mcpPaths.providers, "lister les configurations écrites pour chaque fournisseur"),
  verb(mcpPaths.loading, "choisir quand les outils d’un serveur sont chargés", [
    verbParam("name", "nom du serveur", true),
    verbParam("mode", "always ou on_demand", true),
  ]),
];

export const mcpAgents = [
  { name: "Companion", tags: [], backend: "claude", color: storedColors.companion, default: true },
  { name: "Rin", tags: [], backend: "claude", color: storedColors.creationRin },
  { name: "Neublox", tags: [], backend: "codex", color: storedColors.neublox },
  { name: "Pixel", tags: [], backend: "claude", color: storedColors.pixel },
  { name: "Veille", tags: [], backend: "claude", color: storedColors.veille },
];

export const mcpSelfTools = {
  enabled: true,
  exposure: "core",
  tools: 12,
  schema_bytes: 12_400,
  tokens: 3100,
  agents: ["Companion", "Rin", "Neublox", "Pixel"],
  default_use: true,
};

const calendarTools = [
  {
    name: "list_events",
    description: "Lire les événements d’une période",
    icon: marks.listEvents,
  },
  {
    name: "find_free_slots",
    description: "Chercher des créneaux libres",
    icon: marks.findFreeSlots,
  },
  {
    name: "create_event",
    description: "Créer un événement, sans invités",
    icon: marks.createEvent,
  },
  {
    name: "send_invitation",
    description: "Inviter quelqu’un à un événement",
    icon: marks.sendInvitation,
  },
  { name: "update_event", description: "Modifier un événement", icon: marks.createEvent },
  { name: "delete_event", description: "Supprimer un événement", icon: marks.createEvent },
];

function weightOf(tools: number, tokens: number, names: readonly string[] = []) {
  return { tools, bytes: tokens * 4, tokens, tool_names: names };
}

export const mcpRegistry = [
  {
    name: "github",
    transport: "http",
    url: "https://api.githubcopilot.com/mcp",
    status: "connected",
    weight: weightOf(41, 9800),
    default_use: true,
    loading: "always",
    display: { name: "GitHub", icon: marks.github, access: "app herrscher-for-github" },
  },
  {
    name: "google-calendar",
    transport: "http",
    url: "https://calendarmcp.googleapis.com/mcp/v1",
    status: "pending",
    oauth: { client_id: "demo" },
    weight: weightOf(
      calendarTools.length,
      1900,
      calendarTools.map((tool) => tool.name),
    ),
    default_use: true,
    loading: "always",
    tool_rules: {
      list_events: "auto",
      find_free_slots: "auto",
      create_event: "ask",
      send_invitation: "never",
      update_event: "ask",
      delete_event: "never",
    },
    tools: calendarTools,
    calls: [
      { agent: "Companion", week: 14, total: 62, top_tool: "list_events" },
      { agent: "Rin", week: 0, total: 0 },
    ],
    display: { name: "Google Agenda", icon: marks.googleCalendar, source: "catalog" },
  },
  {
    name: "google-drive",
    transport: "http",
    url: "https://drivemcp.googleapis.com/mcp/v1",
    status: "pending",
    oauth: { client_id: "demo" },
    weight: weightOf(8, 2400),
    loading: "always",
    display: { name: "Google Drive", icon: marks.googleDrive, source: "catalog" },
  },
  {
    name: "playwright",
    transport: "stdio",
    command: "npx",
    args: ["@playwright/mcp"],
    status: "failed",
    cause: "initialize",
    journal: "Error: browserType.launch: Executable doesn't exist\nlogin --token=demo-value",
    weight: weightOf(21, 4200),
    loading: "always",
    display: { name: "Playwright", icon: marks.playwright },
  },
  {
    name: "roblox-studio",
    transport: "stdio",
    command: "neublox-extractor",
    args: ["mcp"],
    status: "connected",
    weight: weightOf(18, 300),
    loading: "on_demand",
    display: { name: "Roblox Studio", icon: marks.robloxStudio, access: "extracteur neublox" },
  },
  {
    name: "stripe",
    transport: "http",
    url: "https://mcp.stripe.com",
    status: "disabled",
    weight: weightOf(25, 6700),
    loading: "always",
    display: { name: "Stripe", icon: marks.stripe, access: "clé restreinte" },
  },
];

const agentlessServers = new Set(["github", "google-calendar", "playwright", "roblox-studio"]);

export const agentlessRegistry = mcpRegistry.map((server) => ({
  ...server,
  default_use: agentlessServers.has(server.name),
}));

const agentServers: Record<string, readonly string[]> = {
  Companion: ["github", "google-calendar", "google-drive"],
  Rin: ["github", "google-drive"],
  Neublox: ["roblox-studio"],
  Pixel: ["playwright"],
  Veille: [],
};

const ownServer = {
  name: "context7",
  transport: "stdio",
  measured: true,
  tools: 2,
  tokens: 500,
  cause: "",
};

function measuredServers(agent: string): object[] {
  const shared = mcpRegistry
    .filter((server) => agentServers[agent]?.includes(server.name))
    .map(({ name, transport, weight }) => ({
      name,
      transport,
      measured: true,
      tools: weight.tools,
      tokens: weight.tokens,
      cause: "",
    }));
  return agent === "Companion" ? [...shared, ownServer] : shared;
}

export const mcpWeightReplies: Record<string, string> = Object.fromEntries(
  mcpAgents.map(({ name }) => [
    `mcp weight --agent=${name} --json`,
    JSON.stringify(measuredServers(name)),
  ]),
);

export const mcpNoWeightReplies: Record<string, string> = Object.fromEntries(
  Object.keys(mcpWeightReplies).map((call) => [call, "[]"]),
);

export const mcpDiscovered = [
  { file: "/demo/.claude.json", label: "~/.claude.json", servers: ["linear", "sentry"] },
  { file: "/demo/.codex/config.toml", label: "~/.codex/config.toml", servers: ["filesystem"] },
];

export const mcpProviderFiles = [
  {
    provider: "claude",
    name: "Claude Code",
    file: ".mcp.json",
    scope: "worktree",
    state: "current",
  },
  {
    provider: "codex",
    name: "Codex",
    file: "config.toml",
    section: "mcp_servers",
    state: "current",
  },
  {
    provider: "cursor",
    name: "Cursor",
    file: ".cursor/mcp.json",
    tracked: true,
    state: "consent",
  },
];
