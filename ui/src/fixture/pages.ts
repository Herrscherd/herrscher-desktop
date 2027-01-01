import type { AgentProfile } from "../model/agentProfile";
import type { AgentTab } from "../model/agentTabs";
import type { SessionRow } from "../protocol/types";
import { daysAhead, hourMs, minutesAgo } from "./clock";
import { verb, verbParam } from "./daemonVerbs";
import type { FixtureScreen } from "./screens";

type Replies = Record<string, string>;

export interface PageBasis {
  replies: Replies;
  health: { checks: readonly object[] };
  agents: readonly { name: string; color: string | undefined; backend: string }[];
  agentProfile: object;
  sessionListReplies: (rows: readonly SessionRow[]) => Replies;
  connected: string;
  interfaceRejected: string;
}

const gibibyte = 1024 ** 3;

function check(group: string, name: string, more: object = {}) {
  return {
    group,
    name,
    account: "",
    default: false,
    state: "ok",
    detail: "",
    remedy: "",
    ...more,
  };
}

const everySelfTool = { enabled: true, exposure: "core", tools: 42, schema_bytes: 38_400 };

export function selfToolsHealth<Health extends { checks: readonly object[] }>(
  health: Health,
  selfTools: object,
): string {
  return JSON.stringify({
    ...health,
    checks: [...health.checks, check("core", "self-tools", { self_tools: selfTools })],
  });
}

export function healthReply(
  { health, connected, interfaceRejected }: PageBasis,
  gateways: readonly object[],
  selfTools: object = everySelfTool,
): string {
  return JSON.stringify({
    ...health,
    checks: [
      check("core", "daemon", { detail: connected }),
      check("core", "self-tools", {
        self_tools: selfTools,
      }),
      ...health.checks,
      ...gateways,
      check("memory", "sqlite", { detail: connected }),
      check("memory", "obsidian", { state: "off" }),
      check("compaction", "claude"),
      check("keys", "trousseau"),
      check("interfaces", "agenda", { state: "degraded", detail: interfaceRejected }),
      check("forge", "github", { detail: connected }),
      check("plugins", "drive"),
      check("plugins", "agenda"),
    ],
  });
}

function pageGateways({ connected }: PageBasis): object[] {
  return [
    check("gateways", "discord", { display_name: "Discord #protocole", detail: connected }),
    check("gateways", "telegram", { display_name: "Telegram @herrscher_bot", state: "off" }),
  ];
}

type AgentWords = Pick<AgentProfile, "tags" | "description" | "reply" | "channels" | "tokens"> &
  Partial<Pick<AgentProfile, "model" | "fallbackVendor" | "fallbackModel">>;

const agentWords: Record<string, AgentWords> = {
  Companion: {
    tags: ["compagnon"],
    model: "claude-opus-5-5",
    description: "accompagne les sessions et répond sur Discord",
    tokens: { discord: true, telegram: true },
    reply: "channels",
    channels: ["discord:protocole", "discord:général"],
  },
  Rin: {
    tags: ["relectrice"],
    model: "claude-sonnet-5-5",
    fallbackVendor: "codex",
    fallbackModel: "gpt-5.5",
    description: "relit les PR, duo de Companion et Neublox",
    tokens: { discord: true },
    reply: "mention",
    channels: ["discord:revues"],
  },
  Neublox: {
    tags: ["développeur"],
    description: "développe les jeux Roblox du studio",
    tokens: { discord: true },
    reply: "channels",
    channels: ["discord:roblox"],
  },
  Pixel: {
    tags: ["images"],
    model: "claude-haiku-5-5",
    description: "trie et retouche les images",
    tokens: {},
    reply: "mention",
    channels: [],
  },
  Veille: {
    tags: ["veille"],
    model: "claude-haiku-5-5",
    description: "résume l'actualité du matin",
    tokens: { telegram: true },
    reply: "never",
    channels: [],
  },
};

function soulOf(name: string): string {
  return [
    `Tu es ${name}.`,
    "",
    "Tu relis chaque proposition avec soin :",
    "",
    "- vérifie que les tests prouvent le comportement",
    "- signale les risques avant le style",
    "- réponds court, en français",
    "",
  ].join("\n");
}

function agentReplies({ agents, agentProfile }: PageBasis): Replies {
  const measured = JSON.stringify([
    { name: "github", transport: "http", measured: true, tools: 38, tokens: 11_200, cause: "" },
    { name: "context7", transport: "stdio", measured: true, tools: 2, tokens: 640, cause: "" },
  ]);
  const listed = agents.map((agent) => ({ ...agent, tags: agentWords[agent.name]?.tags ?? [] }));
  return Object.fromEntries([
    ["agent list --json", JSON.stringify(listed)],
    ...agents.flatMap((agent) => [
      [
        `agent show --name=${agent.name} --json`,
        JSON.stringify({
          ...agentProfile,
          name: agent.name,
          color: agent.color,
          backend: agent.backend,
          ...agentWords[agent.name],
          soul: soulOf(agent.name),
        }),
      ],
      [`mcp weight --agent=${agent.name} --json`, measured],
    ]),
  ]);
}

const mcpServers = [
  {
    name: "context7",
    transport: "stdio",
    command: "npx",
    args: ["-y", "@upstash/context7-mcp"],
    status: "connected",
    weight: {
      tools: 2,
      bytes: 2600,
      tokens: 640,
      tool_names: ["query-docs", "resolve-library-id"],
    },
  },
  {
    name: "figma",
    transport: "http",
    url: "https://mcp.figma.com/mcp",
    status: "disabled",
  },
  {
    name: "github",
    transport: "http",
    url: "https://api.githubcopilot.com/mcp",
    status: "connected",
    oauth: {
      auth_url: "https://github.com/login/oauth/authorize",
      token_url: "https://github.com/login/oauth/access_token",
      client_id: "demo",
      resource: "https://api.githubcopilot.com/mcp",
    },
    weight: {
      tools: 38,
      bytes: 44_800,
      tokens: 11_200,
      tool_names: ["create_pull_request", "get_file_contents", "list_issues"],
    },
    tool_rules: { create_pull_request: "ask", list_issues: "auto" },
  },
  {
    name: "playwright",
    transport: "stdio",
    command: "npx",
    args: ["@playwright/mcp"],
    status: "pending",
    owner: "Pixel",
  },
  {
    name: "sentry",
    transport: "http",
    url: "https://mcp.sentry.dev/mcp",
    status: "failed",
    cause: "401 Unauthorized",
  },
];

function host(
  name: string,
  load: number,
  cores: number,
  memory: { total: number; used: number },
  more: object,
) {
  return {
    name,
    ssh: `deploy@${name}`,
    workspace: "~/dev",
    load,
    loadat: minutesAgo(1),
    cores,
    memorybytes: memory.total * gibibyte,
    memoryusedbytes: memory.used * gibibyte,
    reachable: true,
    reachableat: minutesAgo(1),
    resourcesat: minutesAgo(1),
    keychanged: "",
    ...more,
  };
}

const hosts = [
  host(
    "build1",
    5.68,
    8,
    { total: 64, used: 41 },
    { maxsessions: 6, whenfull: "refuse", projects: [], allprojects: true },
  ),
  host(
    "atelier",
    1.2,
    16,
    { total: 32, used: 9 },
    { maxsessions: 4, whenfull: "wait", projects: ["herrscher", "vogt"], allprojects: false },
  ),
  host(
    "vps-paris",
    0.4,
    4,
    { total: 8, used: 3 },
    { maxsessions: 2, whenfull: "refuse", projects: ["neublox"], allprojects: false },
  ),
];

function installedSkill(name: string, description: string) {
  return {
    name,
    origin: "installed",
    state: "active",
    approved: true,
    lastSeen: minutesAgo(300),
    description,
    path: `skills/${name}`,
  };
}

function learnedSkill(agent: string, label: string, description: string, more: object = {}) {
  return {
    name: `agents/${agent}/skills/${label}`,
    label,
    agents: [agent],
    origin: "learned",
    state: "active",
    approved: true,
    lastSeen: minutesAgo(2_900),
    description,
    path: `agents/${agent}/skills/${label}`,
    ...more,
  };
}

const skills = [
  installedSkill("craft-book", "Ports et adaptateurs, une seule source par fait"),
  installedSkill("go-book", "Règles de la maison pour le code Go"),
  installedSkill("ui-polish", "Finir une interface au pixel près"),
  learnedSkill("Rin", "relire-un-schema", "Relire un schéma et signaler les colonnes nullables"),
  learnedSkill(
    "Neublox",
    "synchro-studio",
    "Synchroniser Roblox Studio avant une publication, puis vérifier les scripts modifiés",
    { approved: false },
  ),
  learnedSkill("Companion", "resume-du-jour", "Écrire le résumé de la journée", {
    state: "stale",
  }),
];

export function worktree(name: string, repo: string, more: object = {}) {
  return {
    path: `/w/${name}`,
    repo,
    session: name,
    missing: false,
    broken: false,
    branch: `session/${name}`,
    base: "master",
    head: "4f1c9a2",
    dirty: false,
    merged: false,
    baseStale: false,
    ahead: 2,
    behind: 0,
    size: 184_000_000,
    sizeComplete: true,
    freeSince: null,
    ...more,
  };
}

const worktrees = [
  worktree("inventaire-protocole", "herrscher", { dirty: true, ahead: 7 }),
  worktree("refonte-api", "herrscher"),
  worktree("synchro-studio-roblox", "neublox", { behind: 3 }),
  worktree("ancienne-revue", "herrscher", { session: null, merged: true, ahead: 0 }),
  worktree("essai-cache", "vogt", {
    session: null,
    missing: true,
    merged: null,
    ahead: null,
    behind: null,
    size: null,
    sizeComplete: null,
  }),
];

function device(id: string, name: string, role: string, platform: string, minutes: number) {
  return {
    id,
    name,
    platform,
    role,
    status: "active",
    fingerprint: "3C:91:7F:A4:0E:D2",
    createdAt: minutesAgo(43_200),
    lastSeen: minutesAgo(minutes),
    route: "tailnet",
    certificate: "valid",
    certExpiresAt: daysAhead(60),
    lifetimeEndsAt: daysAhead(330),
  };
}

const devices = {
  devices: [
    device("dev_01", "portable", "operator", "computer", 2),
    device("dev_02", "Pixel 9", "member", "phone", 95),
  ],
  pending: {
    name: "Tablette",
    role: "viewer",
    fingerprint: "7F:3A:91:C4:0B:E2",
    redeemedAt: minutesAgo(1),
  },
};

function share(connection: string, target: string, level: string, days: number) {
  return {
    id: `${connection}/person:${target}`,
    connection,
    kind: "person",
    target,
    level,
    origin: "manual",
    grantedBy: "owner",
    createdAt: minutesAgo((days * 24 * hourMs) / 60_000),
  };
}

const shares = [
  share("github", "Camille", "lire", 12),
  share("drive", "Noa", "écrire", 5),
  share("github", "Noa", "administrer", 2),
];

function callsOf(connection: string, rows: readonly [number, string, string][]): string {
  return JSON.stringify(
    rows.map(([minutes, person, session]) => ({
      time: minutesAgo(minutes),
      connection,
      person,
      session,
      method: "GET",
      path: "/",
      level: "lire",
      outcome: "relayed",
      status: 200,
      fieldsCut: false,
    })),
  );
}

const connectionIds = [
  { id: "drive", type: "drive", owner: "owner", source: "connector", default: true },
  { id: "github", type: "github", owner: "owner", source: "connector", default: true },
];

const memoryHits = [
  "projects/protocole-client\t[project]\tLe protocole client reste neutre",
  "agents/Rin/schema\t[agent]\tColonnes nullables à surveiller dans le protocole",
  "decisions/verbes\t[decision]\tUn verbe du protocole a un seul propriétaire",
].join("\n");

const dashboardApp = {
  revision: "r1",
  app: {
    declaration: {
      widgets: [
        {
          id: "tableau-de-bord.home",
          title: "tableau-de-bord.title",
          root: { type: "markdown", text: "tableau-de-bord.text" },
        },
      ],
    },
    catalog: {
      en: [
        { id: "tableau-de-bord.title", other: "Dashboard" },
        { id: "tableau-de-bord.text", other: "Open sessions and today's spend." },
      ],
      fr: [
        { id: "tableau-de-bord.title", other: "Tableau de bord" },
        { id: "tableau-de-bord.text", other: "Les sessions ouvertes et la dépense du jour." },
      ],
    },
  },
};

const plannedTasks = [
  {
    name: "veille-du-matin",
    agent: "Veille",
    task: "Résume l'actualité du matin",
    cron: "0 8 * * 1-5",
    createdAt: daysAhead(-12),
  },
  {
    name: "revue-des-pr",
    agent: "Rin",
    task: "Relis les pull requests ouvertes",
    every: "24h",
    paused: true,
    createdAt: daysAhead(-3),
  },
];

const people = [
  { id: "local", name: "Shan", identities: [] },
  { id: "camille", name: "Camille", identities: [] },
  { id: "noa", name: "Noa", identities: [] },
];

const ownerPerson = {
  name: "Shan",
  email: "",
  handle: "",
  person: "local",
  personName: "Shan",
  role: "owner",
  organisations: ["vsk-studio"],
};

const organisationMembers = [
  { person: "local", role: "admin" },
  { person: "camille", role: "admin" },
  { person: "noa", role: "member" },
];

const grantedRoles = {
  "discord:camille": { role: "operator", label: "Camille" },
  "discord:noa": { role: "member", label: "Noa" },
  "telegram:invite": { role: "viewer" },
};

const vaultLines = [
  "la clé du coffre est dans le trousseau système, compte herrscher : la sauvegarder avec l'outil du trousseau, vault.json seul ne déchiffre rien",
  `GITHUB_TOKEN  api-key  ${daysAhead(-41)}`,
  `TAVILY_API_KEY  api-key  ${daysAhead(-6)}`,
].join("\n");

export function pageReplies(basis: PageBasis): Replies {
  return {
    ...basis.replies,
    ...agentReplies(basis),
    "health --json": healthReply(basis, pageGateways(basis)),
    "commands --json": JSON.stringify(daemonVerbs),
    "mcp list --json": JSON.stringify(mcpServers),
    "host list --json": JSON.stringify(hosts),
    "skill list --json": JSON.stringify(skills),
    "worktree list --json": JSON.stringify({ worktrees }),
    "worktree delete --path=/w/ancienne-revue": "",
    "device list --json": JSON.stringify(devices),
    "connection list --json": JSON.stringify(connectionIds),
    "connection list --shared --json": JSON.stringify(shares),
    "connection log --ref=github --limit=50 --json": callsOf("github", [
      [4, "Noa", "refonte-api"],
      [38, "Camille", "inventaire-protocole"],
    ]),
    "connection log --ref=drive --limit=50 --json": callsOf("drive", [
      [17, "Noa", "synchro-studio-roblox"],
    ]),
    "whoami --json": JSON.stringify(ownerPerson),
    "person list --json": JSON.stringify(people),
    "org members vsk-studio --json": JSON.stringify(organisationMembers),
    "role list --json": JSON.stringify(grantedRoles),
    "schedule list --json": JSON.stringify(plannedTasks),
    "vault list": vaultLines,
    "drive list --json": JSON.stringify([
      { name: "studio", kind: "gdrive" },
      { name: "archives", kind: "dropbox", needs_reconnect: true },
    ]),
    "mail list --json": JSON.stringify([{ name: "studio", kind: "gmail" }]),
    "config get --key=telemetry.enabled": "false",
    "config get --key=compactAt": "80",
    "config get --key=contextDelta.enabled": "true",
    "config get --key=stablePrefix.enabled": "false",
    "config get --key=outboundFileMaxMB": "25",
    "env get --key=TERMINAL_LEARN": "TERMINAL_LEARN=true",
    "memory search --text=protocole": memoryHits,
    "ui apps list --json": JSON.stringify([
      { id: "suivi-des-ventes", revision: "r4", served: false },
      { id: "tableau-de-bord", revision: "r1", served: true },
    ]),
    "ui apps get --id=tableau-de-bord --json": JSON.stringify(dashboardApp),
  };
}

export const daemonVerbs = [
  verb(["agent", "list"], "lister les agents compagnons durables (--json pour le catalogue)"),
  verb(["approve", "list"], "lister les actions qui attendent une réponse"),
  verb(["drive", "list"], "lister les drives connectés"),
  verb(["mail", "list"], "lister les boîtes connectées"),
  verb(["host", "list"], "lister les lieux où une session peut tourner"),
  verb(
    ["session", "close"],
    "fermer une session : arrêter le pont, supprimer le worktree, archiver le canal",
    [
      verbParam("name", "nom de la session", true),
      verbParam("force", "abandonner les modifications non commitées du worktree", false),
    ],
  ),
  verb(["session", "list"], "lister les sessions actives"),
  verb(
    ["session", "rename"],
    "renommer une session : la ligne, sa transcription et son journal suivent, le pont repart sous le nouveau nom",
    [
      verbParam("name", "nom de la session", true),
      verbParam("to", "nom de la nouvelle session (converti en identifiant)", true),
    ],
  ),
];

const settingsPages = {
  ReglagesGeneral: "general",
  ReglagesApparence: "appearance",
  ReglagesConversation: "conversation",
  ReglagesRaccourcis: "shortcuts",
  ReglagesAgents: "agents",
  ReglagesModeles: "models",
  ReglagesSkills: "skills",
  ReglagesMcp: "mcp",
  ReglagesMemoire: "memory",
  ReglagesComposants: "components",
  ReglagesHotes: "hosts",
  ReglagesSurfaces: "surfaces",
  ReglagesPlanification: "schedules",
  ReglagesEditeurs: "editors",
  ReglagesForges: "forges",
  ReglagesDrives: "drives",
  ReglagesMails: "mails",
  ReglagesSecrets: "secrets",
  ReglagesConnexions: "connections",
  ReglagesOrganisation: "organisation",
  ReglagesPartageProjet: "project-sharing",
  ReglagesConfidentialite: "privacy",
  ReglagesForfaits: "plans",
  ReglagesAccesPc: "pc-access",
  ReglagesSuperAdmin: "super-admin",
  ReglagesDaemon: "daemon",
  ReglagesDiagnostic: "diagnostic",
  ReglagesStockage: "storage",
  ReglagesAPropos: "about",
};

const agentPages: Record<string, { agent: string; agentTab: AgentTab }> = {
  AgentApercu: { agent: "Rin", agentTab: "profile" },
  AgentAme: { agent: "Rin", agentTab: "soul" },
  AgentOutils: { agent: "Rin", agentTab: "tools" },
  AgentSkills: { agent: "Rin", agentTab: "skills" },
  AgentMemoire: { agent: "Rin", agentTab: "memory" },
  AgentSessions: { agent: "Rin", agentTab: "sessions" },
  AgentSansSession: { agent: "Pixel", agentTab: "sessions" },
};

function agentSession(name: string, agent: string, task: string): SessionRow {
  return {
    id: name,
    incarnation: "i1",
    name,
    agent,
    project: "herrscher",
    repo: "herrscher",
    status: "running",
    worktree: `/w/${name}`,
    host: "",
    branch: `session/${name}`,
    account: "",
    gateways: [],
    resumable: true,
    task,
    parent: "",
  };
}

const agentSessionRows = [
  agentSession("relecture-protocole", "Rin", "Relire la proposition du protocole client"),
  agentSession("relecture-schema", "Rin", "Relire les colonnes nullables du schéma"),
  agentSession("accueil-discord", "Companion", "Répondre aux questions du salon"),
];

export function pageScreens(basis: PageBasis): Record<string, FixtureScreen> {
  const replies = pageReplies(basis);
  return {
    ...Object.fromEntries(
      Object.entries(settingsPages).map(([name, section]): [string, FixtureScreen] => [
        name,
        { kind: "section", section, replies },
      ]),
    ),
    ...Object.fromEntries(
      Object.entries(agentPages).map(([name, opened]): [string, FixtureScreen] => [
        name,
        {
          kind: "view",
          view: "agents",
          overlay: { ...opened, agentMemoryQuery: "protocole" },
          replies: { ...replies, ...basis.sessionListReplies(agentSessionRows) },
        },
      ]),
    ),
    PremierLancement: { kind: "view", view: "firstRun", replies },
  };
}
