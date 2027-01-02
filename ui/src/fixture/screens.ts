import { colorPresets } from "../model/agentFields";
import { reviewAxes } from "../model/agentReview";
import { botListCall } from "../model/botList";
import type { FixtureOverlay, SessionFormSeed } from "../model/fixtureOverlay";
import { gatewayListCall } from "../model/gatewayPaths";
import { mcpDiscoverCall, mcpProvidersCall } from "../model/mcpPaths";
import type { Place } from "../model/navigation.svelte";
import { defaultAppearance } from "../model/profile";
import { nativeRoute, reviewRoute, sessionsRoute } from "../model/registry";
import type { NoticeArg, SessionPreviousAgent, SessionRow, ToolAccess } from "../protocol/types";
import {
  type AgentProfileBasis,
  agentBotsRefusedScreen,
  agentBotsScreen,
  agentCreationScreen,
  agentProfileScreen,
  agentSoulScreen,
  agentWithoutBotScreen,
  storedColors,
} from "./agentProfile";
import { hiddenAppIds, pickerBundles } from "./apps";
import { botAgents, botSettingsVerbs, settingsBots } from "./bots";
import antigravityMark from "./brands/antigravity.svg?raw";
import codexMark from "./brands/codex.svg?raw";
import cursorMark from "./brands/cursor.svg?raw";
import discordMark from "./brands/discord.svg?raw";
import geminiMark from "./brands/gemini.svg?raw";
import githubMark from "./brands/github.svg?raw";
import grokMark from "./brands/grok.svg?raw";
import jetbrainsMark from "./brands/jetbrains.svg?raw";
import neovimMark from "./brands/neovim.svg?raw";
import ollamaMark from "./brands/ollama.svg?raw";
import openrouterMark from "./brands/openrouter.svg?raw";
import slackMark from "./brands/slack.svg?raw";
import telegramMark from "./brands/telegram.svg?raw";
import vscodeMark from "./brands/vscode.svg?raw";
import xMark from "./brands/x.svg?raw";
import zedMark from "./brands/zed.svg?raw";
import { lineOf, replyTo } from "./calls";
import claudeBrandMark from "./claude-mark.svg?raw";
import { dayMs, daysAgo, fixtureNowMs, hourMs, minutesAgo, secondsAgo } from "./clock";
import { verb, verbParam } from "./daemonVerbs";
import {
  costCappedTurns,
  type FixtureFrame,
  interruptedTurns,
  mainSession,
  mainTurns,
  notifiedTurns,
  runningTurns,
  salonTurns,
  threadTurns,
  tokenCappedTurns,
} from "./events";
import {
  browseParams,
  browseReplies,
  galleryBundles,
  galleryView,
  triageParams,
  triageReplies,
  triageUnanswered,
  unreadMailReply,
} from "./gallery";
import { gatewayVerbs, settingsGatewayList } from "./gateways";
import {
  hostAccountsReply,
  hostCheckReply,
  hostDiscoverReply,
  hostKeyReply,
  hostPlacement,
  hostVerbs,
  plainHosts,
  ruledProjects,
  settingsHosts,
  settingsLocalHost,
  unreachableHosts,
  unruledProjects,
} from "./hosts";
import drivenPage from "./img/driven-page.png?inline";
import {
  agentlessRegistry,
  mcpAgents,
  mcpDiscovered,
  mcpNoWeightReplies,
  mcpProviderFiles,
  mcpRegistry,
  mcpSelfTools,
  mcpVerbs,
  mcpWeightReplies,
} from "./mcp";
import {
  emptyMemoryList,
  memoryHits,
  memoryVerbs,
  plainMemoryList,
  releaseSkill,
  settingsLearnedSkills,
  settingsMemoryList,
  settingsMemoryNote,
  settingsRecall,
  settingsSkillText,
} from "./memory";
import { noticeReplies, noticeVerbs, pastNoticesRead, quietOff, quietRead } from "./notices";
import {
  daemonVerbs,
  healthReply,
  type PageBasis,
  pageReplies,
  pageScreens,
  selfToolsHealth,
  worktree,
} from "./pages";
import {
  emptySkillDemo,
  readOnlySkillDemo,
  type SkillDemo,
  settledSkillDemo,
  skillReplies,
  skillVerbs,
  unreadableSkillDemo,
} from "./skills";
import { worktreeSessions, worktreesReplies } from "./worktrees";

export interface FixtureOutage {
  lostAtMs: number;
  nowMs: number;
}

interface FixtureScreenBase {
  replies: Record<string, string>;
  repliesOnceReleased?: Record<string, string>;
  unanswered?: readonly string[];
  refused?: readonly string[];
  events?: Record<string, FixtureFrame[]>;
  overlay?: FixtureOverlay;
  nowMs?: number;
  cuttable?: boolean;
  outage?: FixtureOutage;
  pinned?: readonly string[];
}

export type FixtureNavigation =
  | { kind: "section"; section: string }
  | { kind: "session"; session: string }
  | { kind: "view"; view: string; session?: string; params?: Record<string, string> }
  | { kind: "contributed"; view: string; params: Record<string, string> }
  | { kind: "subagents"; parent: string; focus: string; mode: "salon" | "fil" | "lignee" };

export type FixtureScreen = FixtureScreenBase & FixtureNavigation;

const connectedCode = 36;
const notLoggedInCode = 38;
const envMissingCode = 42;
const remedyRunCode = 43;
const interfaceCatalogCode = 111;
const textArgKind = 1;

const noDetail = "";
const legacyIssue = 277;

function notice(code: number, args: NoticeArg[] = []): string {
  return JSON.stringify({ code, args });
}

function commandRemedy(command: string): string {
  return notice(remedyRunCode, [{ kind: textArgKind, name: "Command", value: command }]);
}

interface CheckRow {
  group: string;
  name: string;
  account: string;
  display_name?: string;
  short_name?: string;
  thread_per_agent?: boolean;
  default: boolean;
  state: "ok" | "degraded" | "down" | "off";
  detail: string;
  remedy: string;
}

const backendNames: Record<string, string> = {
  claude: "Claude Code",
  codex: "Codex",
  cursor: "Cursor",
  ollama: "Ollama",
  antigravity: "Antigravity",
  grok: "Grok",
  gemini: "Gemini",
  openrouter: "OpenRouter",
};

const backendShortNames: Record<string, string> = { claude: "Claude" };

function backend(
  name: string,
  account: string,
  state: CheckRow["state"],
  detail: string,
  remedy = noDetail,
  isDefault = false,
): CheckRow {
  return {
    group: "backends",
    name,
    display_name: backendNames[name] ?? "",
    short_name: backendShortNames[name] ?? "",
    account,
    default: isDefault,
    state,
    detail,
    remedy,
  };
}

const healthChecks: CheckRow[] = [
  backend("claude", "", "ok", notice(connectedCode)),
  backend("claude", "Personnel", "ok", notice(connectedCode), noDetail, true),
  backend("claude", "VSK Studio", "ok", notice(connectedCode)),
  backend("claude", "key", "ok", notice(connectedCode)),
  backend("codex", "", "ok", notice(connectedCode)),
  backend("codex", "ChatGPT Plus", "ok", notice(connectedCode), noDetail, true),
  backend("codex", "API", "ok", notice(connectedCode)),
  backend("cursor", "", "degraded", notice(notLoggedInCode), commandRemedy("cursor-agent login")),
  backend("ollama", "", "ok", notice(connectedCode)),
  backend("antigravity", "", "ok", notice(notLoggedInCode)),
  backend("grok", "", "ok", notice(connectedCode)),
  backend("gemini", "", "off", noDetail),
  backend("openrouter", "", "off", noDetail),
];

const health = {
  pid: 4242,
  version: "0.23.0",
  socket: "",
  language: "fr",
  checks: healthChecks,
};

const unsetInstant = "0001-01-01T00:00:00Z";

function gateway(name: string, displayName: string, state: CheckRow["state"]): CheckRow {
  return {
    group: "gateways",
    name,
    display_name: displayName,
    account: "",
    default: false,
    state,
    detail: noDetail,
    remedy: noDetail,
  };
}

const settingsGateways = [
  gateway("discord", "Discord", "ok"),
  gateway("telegram", "Telegram", "ok"),
];

const threadHealth = {
  ...health,
  checks: [
    ...healthChecks,
    { ...gateway("discord", "Discord #protocole", "ok"), thread_per_agent: true },
  ],
};

const settingsHealth = { ...health, checks: [...healthChecks, ...settingsGateways] };

const followHealth = {
  ...health,
  checks: [
    ...healthChecks,
    { ...gateway("discord", "Discord #protocole", "ok"), thread_per_agent: true },
    gateway("telegram", "Telegram @herrscher_bot", "ok"),
  ],
};

const pairedDevices = [
  {
    id: "dev_01",
    name: "portable",
    role: "operator",
    status: "active",
    route: "tailnet",
    platform: "computer",
    login: "",
    node: "",
    lastSeen: unsetInstant,
    certificate: "valid",
    certExpiresAt: unsetInstant,
  },
  {
    id: "dev_02",
    name: "Pixel 9",
    role: "member",
    status: "active",
    route: "tailnet",
    platform: "phone",
    login: "",
    node: "",
    lastSeen: unsetInstant,
    certificate: "valid",
    certExpiresAt: unsetInstant,
  },
];

function usage(account: string, plan: string, usedPercent: number, projectCount?: number) {
  return {
    vendor: "claude",
    account,
    plan,
    status: "ready",
    limits: [{ window: "weekly", scope: "", usedPercent, resetsAt: unsetInstant }],
    ...(projectCount === undefined ? {} : { projectCount }),
  };
}

const claudeKeyFacts = { label: "Clé API facturée", authMode: "key" };

const accountRows = [
  {
    vendor: "claude",
    name: "Personnel",
    default: true,
    state: "connected",
    login: "sam@example.com",
  },
  { vendor: "claude", name: "VSK Studio", default: false, state: "connected", login: "" },
  { vendor: "claude", name: "key", default: false, state: "connected", login: "" },
];

const accountConnections = [
  {
    id: "claude:key",
    type: "claude",
    owner: "owner",
    source: "account",
    default: false,
    keyHint: "sk-ant…4f2a",
    keyStore: "vault",
  },
];

const usageLimits = {
  limits: [usage("Personnel", "Claude Max 20x", 62), usage("VSK Studio", "Claude Team", 18, 2)],
};

function model(id: string, label: string) {
  return {
    id,
    label,
    vendor: "claude",
    contextWindow: 200000,
    efforts: ["low", "medium", "high", "max"],
  };
}

const modelList = {
  models: [
    model("claude-opus-5-5", "Opus 5.5"),
    model("claude-sonnet-5-5", "Sonnet 5.5"),
    model("claude-haiku-5-5", "Haiku 5.5"),
    model("claude-fable-5-2", "Fable 5.2"),
  ],
};

const profileRevision = "0".repeat(64);

const maquetteProfile = {
  version: 1,
  theme: "dark",
  appearance: defaultAppearance,
  rail: { order: [] as string[], hidden: [], icons: {} as Record<string, string> },
};

const sessionStartedAt = "2026-12-15T08:00:00Z";

function sessionRow(
  name: string,
  parent: string,
  status: SessionRow["status"],
  cost: number,
  brief: string,
  previousAgents: SessionPreviousAgent[] = [],
): SessionRow & { usage: NonNullable<SessionRow["usage"]> } {
  return {
    id: name,
    incarnation: "i1",
    name,
    agent: "claude",
    project: "herrscher",
    repo: "herrscher",
    status,
    worktree: `/w/${name}`,
    gateways: [],
    host: "",
    branch: "",
    account: "",
    resumable: true,
    parent,
    brief,
    previousAgents,
    usage: {
      cost,
      tokens_in: 48000,
      tokens_out: 9200,
      turns: 12,
      cost_cap: 0,
      token_cap: 0,
      started_at: sessionStartedAt,
    },
  };
}

const sessionRows: SessionRow[] = [
  sessionRow(
    "refonte-api",
    "",
    "running",
    1.42,
    "Refonte de l'API des commandes : découper le module en services et garder la compatibilité des routes publiques.",
    [
      {
        name: "inventaire-web",
        status: "replied",
        ended_at: minutesAgo(3),
        duration_ms: 161000,
        cost: 0.31,
      },
      {
        name: "migration-commandes-historiques-2026-q4-relecture-finale",
        status: "interrupted",
        ended_at: minutesAgo(124),
        duration_ms: 42000,
        cost: 0.08,
      },
      { name: "sans-date", status: "open", ended_at: "", duration_ms: 0, cost: 0 },
    ],
  ),
  sessionRow(
    "schema-draft",
    "refonte-api",
    "running",
    0.31,
    "Propose le schéma de la table des commandes sans toucher aux migrations existantes, puis liste les index à créer pour les requêtes du tableau de bord des ventes.",
  ),
  sessionRow(
    "revue-schema",
    "refonte-api",
    "paused",
    0.12,
    "Relis le schéma proposé et signale les colonnes nullables suspectes.",
  ),
];

function brandBundle(kind: string, svg: string) {
  return {
    kind,
    declaration: {
      brand: `${kind}.svg`,
      rail: [],
      views: [],
      settings: [],
      panels: [],
      menus: [],
      palette: [],
      status: [],
      notices: [],
      widgets: [],
    },
    icons: { [`${kind}.svg`]: svg },
  };
}

const subagentProvider = brandBundle("claude", claudeBrandMark);

const hourlyCents = [34, 41, 31, 48, 55, 45, 65, 61, 52, 69, 78, 63];

const fleetUsage = {
  ...usageLimits,
  at: new Date(fixtureNowMs).toISOString(),
  spend: {
    cost: 6.42,
    unpriced: [],
    buckets: hourlyCents.map((cents, index) => ({
      start: minutesAgo((hourlyCents.length - 1 - index) * 60),
      cost: cents / 100,
    })),
    accounts: [
      { vendor: "claude", account: "", cost: 2.78 },
      { vendor: "codex", account: "ChatGPT Plus", cost: 3.05 },
      { vendor: "grok", account: "", cost: 0.31 },
      { vendor: "antigravity", account: "", cost: 0.2 },
      { vendor: "cursor", account: "", cost: 0.08 },
    ],
  },
};

const protocolProjects = [
  { name: "herrscher", abbrev: "HR", repos: [] },
  { name: "neublox", abbrev: "NB", repos: [] },
  { name: "vogt", abbrev: "VG", repos: [] },
  { name: "karamon", abbrev: "KM", repos: [] },
];

const fleetBrands = [
  subagentProvider,
  brandBundle("codex", codexMark),
  brandBundle("antigravity", antigravityMark),
  brandBundle("grok", grokMark),
  brandBundle("cursor", cursorMark),
  brandBundle("discord", discordMark),
  brandBundle("telegram", telegramMark),
];

const providerBrands = [
  ...fleetBrands,
  brandBundle("gemini", geminiMark),
  brandBundle("ollama", ollamaMark),
  brandBundle("openrouter", openrouterMark),
];

const [rose, amber, teal, fuchsia] = colorPresets;

const agentChoices = [
  { name: "Companion", tags: [], backend: "claude", color: rose, default: true },
  { name: "Rin", tags: [], backend: "claude", color: fuchsia },
  { name: "Neublox", tags: [], backend: "codex", color: teal },
  { name: "Pixel", tags: [], backend: "claude", color: amber },
  { name: "Veille", tags: [], backend: "claude", color: rose },
];

const localPerson = {
  name: "Shan",
  email: "",
  handle: "",
  person: "local",
  personName: "Shan",
  role: "owner",
  organisations: [],
};

const executionDefaults = {
  wait: "10m0s",
  wait_min: "1m0s",
  wait_max: "13m30s",
  mode: "accept-edits",
  session_cost: 5,
  session_cost_max: 1000,
  day_cost: 25,
  day_cost_max: 1000,
  subagents: true,
  subscriptions: true,
};

const mainFiles = ["core/contracts/schema.go", "core/contracts/schema_test.go", "docs/protocol.md"];

const quietDaemon = {
  [`session files --name=${mainSession} --json`]: JSON.stringify({
    files: mainFiles,
    truncated: false,
  }),
  "whoami --json": JSON.stringify(localPerson),
  "config get --key=accounts.fallback": "true",
  "health --json": JSON.stringify(health),
  "account list --json": JSON.stringify(accountRows),
  "connection list --json": JSON.stringify(accountConnections),
  "usage --json": JSON.stringify(usageLimits),
  "usage --range=24h --json": JSON.stringify(fleetUsage),
  "models list --json": JSON.stringify(modelList),
  "project list --json": JSON.stringify(protocolProjects),
  "agent list --json": JSON.stringify(agentChoices),
  "skill list --json": "[]",
  "mcp list --json": "[]",
  "host list --json": "[]",
  "schedule list --json": "[]",
  "commands --json": "[]",
  "approve list --json": "[]",
  "approve granted --json": JSON.stringify({ granted: 0 }),
  "approve defaults --json": JSON.stringify(executionDefaults),
  [quietRead]: JSON.stringify(quietOff),
  [pastNoticesRead]: "[]",
  "ui contributions --json": JSON.stringify(fleetBrands),
  "ui catalog --json": "[]",
  "ui apps list --json": "[]",
};

function openedSessionReplies(sessions: readonly { name: string }[]): Record<string, string> {
  return Object.fromEntries(
    sessions.flatMap(({ name }) => [
      [`session get-mode --name=${name}`, "accept-edits\n"],
      [`queue list --name=${name} --json`, "[]"],
      [`approve rules --session=${name} --json`, "[]"],
    ]),
  );
}

function sessionListReplies(rows: readonly SessionRow[]): Record<string, string> {
  return {
    ...openedSessionReplies(rows),
    "session list --json": JSON.stringify(rows),
    "session overview": JSON.stringify(rows.map(overviewOf)),
    "session info": JSON.stringify(rows.map(infoOf)),
    ...Object.fromEntries(
      rows.map((row) => [`session get-mode --name=${row.name}`, "accept-edits"]),
    ),
  };
}

function overviewOf(row: SessionRow) {
  return {
    name: row.name,
    state: row.status === "running" ? "working" : "idle",
    cost: row.usage?.cost ?? 0,
    last_ts: minutesAgo(4),
    vendor: row.agent,
  };
}

function infoOf(row: SessionRow) {
  return {
    Name: row.name,
    Model: "",
    Effort: "",
    Project: row.project,
    Dir: `/w/${row.name}`,
    ContextTokens: 0,
    ContextWindow: 0,
  };
}

function sessionReplies(
  profile: typeof maquetteProfile,
  rows: SessionRow[] = sessionRows,
): Record<string, string> {
  return {
    ...quietDaemon,
    "ui prefs get --revision --json": JSON.stringify({
      revision: profileRevision,
      profile,
    }),
    ...sessionListReplies(rows),
  };
}

const shellReplies = {
  ...quietDaemon,
  ...sessionListReplies([]),
  "ui prefs get --revision --json": JSON.stringify({
    revision: profileRevision,
    profile: maquetteProfile,
  }),
};

const settingsReplies = {
  ...shellReplies,
  "health --json": JSON.stringify(settingsHealth),
};

const executionRules = [
  { rule: "allow go test ./...", origin: "agreement", date: "2026-12-01T09:14:00Z" },
  { rule: "ask git push *", origin: "default", date: "" },
  { rule: "deny git push --force origin master", origin: "locked", date: "" },
  { rule: "deny rm -rf ~ /", origin: "locked", date: "" },
];

const executionSession = sessionRow("herrscher", "", "running", 0, "");

const herrscherRules = [
  { rule: "allow scripts/check.sh", origin: "manual", date: "2026-11-20T18:02:00Z" },
];

const executionMonthSpend = {
  spend: {
    cost: 80,
    unpriced: [],
    projects: [
      { project: "neublox", cost: 32, tokens: 0 },
      { project: "herrscher", cost: 28, tokens: 0 },
      { project: "vogt", cost: 12, tokens: 0 },
      { project: "karamon", cost: 8, tokens: 0 },
    ],
  },
};

const reviewedPullRequestTitle = "Schéma neutre du protocole client";

const validateHunk = [
  "@@ -41,18 +41,27 @@ func (s *Schema) Validate(msg Message) error {",
  ' \tif msg.Kind == "" {',
  " \t\treturn ErrMissingKind",
  " \t}",
  '-\tif s.legacy && msg.Kind == "status_v1" {',
  "-\t\treturn s.validateLegacy(msg)",
  "-\t}",
  "+\tspec, ok := s.kinds[msg.Kind]",
  "+\tif !ok {",
  '+\t\treturn fmt.Errorf("%w: %s", ErrUnknownKind, msg.Kind)',
  "+\t}",
  " \tfor _, field := range spec.Required {",
  " \t\tif _, ok := msg.Fields[field]; !ok {",
  "-\t\t\treturn ErrMissingField",
  "+\t\t\treturn &FieldError{Kind: msg.Kind, Field: field}",
  " \t\t}",
  " \t}",
  " \treturn nil",
  " }",
];

const loadHunk = [
  "@@ -88,9 +97,6 @@ func Load(path string) (*Schema, error) {",
  " \ts := &Schema{kinds: map[string]Spec{}}",
  '-\ts.legacy = os.Getenv("HERRSCHER_LEGACY") != ""',
  " \treturn s, s.load(path)",
];

const schemaHunks = [
  ...validateHunk,
  "+",
  "+func (e *FieldError) Unwrap() error { return ErrMissingField }",
  ...loadHunk,
];

const plainHunk = ["@@ -1,2 +1,2 @@", " one", "-two", "+changed"];

const schemaPath = "core/contracts/schema.go";

function reviewedFilePatch(path: string, schemaBody: readonly string[]): string {
  return [
    `diff --git a/${path} b/${path}`,
    "index 3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d..0a1b2c3d4e5f60718293a4b5c6d7e8f901234567 100644",
    `--- a/${path}`,
    `+++ b/${path}`,
    ...(path === schemaPath ? schemaBody : plainHunk),
    "",
  ].join("\n");
}

const reviewedFiles = [
  { path: schemaPath, added: 96, removed: 31 },
  { path: "core/contracts/schema_test.go", added: 10, removed: 3 },
  { path: "core/contracts/session.go", added: 22, removed: 14 },
  { path: "docs/protocol/inventory.md", added: 184, removed: 0 },
];

const reviewedChanges = {
  base: "main",
  head: "session/revue-desk",
  files: reviewedFiles.map((file) => ({
    path: file.path,
    oldPath: null,
    status: "modified",
    binary: false,
    added: file.added,
    removed: file.removed,
    patch: reviewedFilePatch(file.path, schemaHunks),
    truncated: false,
    fingerprint: "0a1b2c3d4e5f60718293a4b5c6d7e8f901234567",
  })),
  totals: {
    files: reviewedFiles.length,
    added: reviewedFiles.reduce((sum, file) => sum + file.added, 0),
    removed: reviewedFiles.reduce((sum, file) => sum + file.removed, 0),
  },
  truncated: false,
};

const reviewedGit = {
  branch: "session/revue-desk",
  base: "main",
  pushed: false,
  ahead: 0,
  unpushed: [],
};

const hourSeconds = hourMs / 1000;
const nowSeconds = fixtureNowMs / 1000;
const freeBranch = "fix/state-legacy";
const usedBranch = "feat/protocol-schema";

function localBranch(name: string, hoursAgo: number, more: object = {}) {
  return {
    name,
    lastCommit: nowSeconds - hoursAgo * hourSeconds,
    checkedOut: false,
    ahead: 0,
    behind: 0,
    merged: false,
    ...more,
  };
}

const branchChoices = {
  project: "herrscher",
  repo: "Herrscherd/herrscher",
  current: "",
  default: "origin/master",
  acceptsBranchName: true,
  fetchedAt: minutesAgo(3),
  checkedOut: [freeBranch, usedBranch],
  local: [
    localBranch(freeBranch, 50, { checkedOut: true, ahead: 2 }),
    localBranch(usedBranch, 1, { checkedOut: true, ahead: 3 }),
    localBranch("fix/sessions-announce", 3, { ahead: 2, behind: 5 }),
    localBranch("fix/learned-skills-native", 90, { merged: true }),
  ],
};

const branchesCommand = "worktree branches --project=herrscher --json";

const creationReplies: Record<string, string> = {
  [branchesCommand]: JSON.stringify(branchChoices),
  "forge issues --project=herrscher --json": JSON.stringify({
    issues: [
      {
        number: legacyIssue,
        title: "Fin du legacy dans le fichier d’état",
        branch: "fix/277-etat-legacy",
        tasks: { done: 2, total: 9 },
      },
      { number: 209, title: "Budget de jetons par tour" },
    ],
  }),
  "skill list --json": JSON.stringify([
    {
      name: "8axesreview",
      description: "Revue sur les huit axes avant fusion",
      origin: "installed",
      scope: "global",
    },
    {
      name: "pr-job",
      description: "Corriger dans un worktree et finir en PR",
      origin: "installed",
      scope: "global",
    },
  ]),
};

function hostAccountReplies(limits: readonly ReturnType<typeof usage>[]): Record<string, string> {
  const reply = (host: string, accounts: readonly object[]) => ({
    [`host accounts --name=${host} --json`]: JSON.stringify([{ host, accounts }]),
  });
  return {
    ...reply(
      "build1",
      limits.map(({ account, ...facts }) => ({
        ...accountRows.find((row) => row.name === account),
        keyHint: accountConnections.find(({ id }) => id === `claude:${account}`)?.keyHint,
        ...facts,
        name: account,
        state: "connected",
      })),
    ),
    ...reply("runner-eu", [
      { vendor: "claude", name: "Serveur", default: true, state: "connected" },
      { vendor: "claude", name: "Ancien", state: "disconnected" },
    ]),
  };
}

const newSessionReplies: Record<string, string> = {
  ...creationReplies,
  ...hostAccountReplies(usageLimits.limits),
  "project list --json": JSON.stringify([
    {
      name: "herrscher",
      abbrev: "HR",
      repos: [branchChoices.repo],
      reviewer: "Grok",
      finish: "pull-request",
    },
    { name: "neublox", abbrev: "NB", repos: [] },
    { name: "vogt", abbrev: "VG", repos: [] },
    { name: "karamon", abbrev: "KM", repos: [] },
  ]),
  "worktree list --json": JSON.stringify({
    worktrees: [
      worktree("state-legacy", branchChoices.repo, {
        session: null,
        branch: freeBranch,
        size: 1.2 * 1024 ** 3,
        freeSince: nowSeconds - 48 * hourSeconds,
      }),
      worktree(mainSession, branchChoices.repo, { branch: usedBranch }),
    ],
  }),
  "forge pulls --project=herrscher --json": JSON.stringify({
    pullRequests: [
      {
        number: 279,
        title: "Balayage de la machine à états",
        head: "fix/state-machine-sweep",
        author: "un contributeur",
      },
    ],
  }),
  "health --json": JSON.stringify({
    ...health,
    checks: [...healthChecks, gateway("discord", "Discord #state", "ok")],
  }),
};

const newSessionForm: SessionFormSeed = {
  project: "herrscher",
  prompt: `Supprime les trois modes legacy du fichier d’état, voir #${legacyIssue} @core/internal/state/`,
  model: { id: "claude-opus-5-5", vendor: "claude", effort: "high" },
  account: "Personnel",
  approvals: "accept-edits",
  host: "build1",
  costCap: "5",
  gateways: ["discord"],
  branchQuery: "fix/st",
};

const withoutAgents: Record<string, string> = { "agent list --json": "[]" };

function namedAgent(name: string, color: string | undefined, description: string) {
  return { name, tags: [], backend: "claude", color, description };
}

const sessionAgents: Record<string, string> = {
  "agent list --json": JSON.stringify([
    namedAgent(
      "Companion",
      storedColors.companion,
      "l’âme par défaut de herrscher, agenda et mails",
    ),
    namedAgent("Rin", fuchsia, "relectrice, Grok 4 et repli Sonnet"),
    namedAgent("Neublox", storedColors.neublox, "studio Roblox, MCP neublox"),
    namedAgent("Pixel", storedColors.pixel, "art génératif, banque d’images"),
  ]),
};

function provider(name: string, extra: Record<string, unknown> = {}) {
  return { ...backend(name, "", "ok", notice(connectedCode)), ...extra };
}

function claudeAccount(account: string, extra: Record<string, unknown>) {
  return { ...usage(account, "", 0), limits: [], ...extra };
}

const modelMenuLimits = [
  { ...usage("Personnel", "Claude Max", 62), authMode: "subscription" },
  {
    ...usage("VSK Studio", "Claude Team", 18, 2),
    authMode: "subscription",
    seat: "développeur",
  },
  claudeAccount("key", claudeKeyFacts),
  { ...usage("ChatGPT", "Plus", 12), vendor: "codex", authMode: "subscription" },
];

const modelMenuReplies: Record<string, string> = {
  ...hostAccountReplies(modelMenuLimits),
  "health --json": JSON.stringify({
    ...health,
    checks: [
      provider("claude"),
      provider("codex"),
      backend(
        "cursor",
        "",
        "degraded",
        notice(notLoggedInCode),
        commandRemedy("cursor-agent login"),
      ),
      provider("antigravity", { maker: "Google" }),
      provider("grok", { maker: "xAI" }),
      provider("gemini", { display_name: "Gemini CLI", access: "api" }),
      provider("ollama", { access: "local" }),
      provider("openrouter", { access: "key" }),
      gateway("discord", "Discord #state", "ok"),
    ],
  }),
  "usage --range=24h --json": JSON.stringify({
    ...fleetUsage,
    limits: modelMenuLimits,
  }),
  "models list --json": JSON.stringify({
    models: [
      {
        ...model("claude-opus-5-5", "Opus 5.5"),
        contextWindow: 1_000_000,
        description: "Le plus capable, raisonnement long",
      },
      {
        ...model("claude-sonnet-5-5", "Sonnet 5.5"),
        description: "Rapide et solide pour le code courant",
      },
      {
        ...model("claude-haiku-5-5", "Haiku 5.5"),
        description: "Sous-agents et tâches de fond",
        role: "subagents",
      },
    ],
  }),
  "ui contributions --json": JSON.stringify([...providerBrands, ...galleryBundles]),
};

interface CliFacts {
  command: string;
  version: string;
  path?: string;
  channel?: string;
  install?: string[];
}

interface ProviderFacts {
  display_name?: string;
  maker?: string;
  access?: "local" | "key";
  cli?: CliFacts;
  enabled?: boolean;
  login?: "connected" | "signed_out";
  waiting_session?: { session: string };
  address?: string;
  key_env?: string;
  subscriptions?: string[];
  login_site?: string;
}

function detected(
  check: CheckRow,
  { display_name, maker, access, cli, enabled, ...facts }: ProviderFacts,
) {
  return {
    ...check,
    ...(display_name === undefined ? {} : { display_name }),
    ...(maker === undefined ? {} : { maker }),
    ...(access === undefined ? {} : { access }),
    backend: {
      ...(cli === undefined ? {} : { cli: { path: "", origin: "default", install: [], ...cli } }),
      enabled: enabled ?? true,
      ...facts,
    },
  };
}

const providerChecks = [
  detected(backend("claude", "", "ok", notice(connectedCode)), {
    cli: { command: "claude", version: "2.4.1", path: "/home/sam/.local/bin/claude" },
    login: "connected",
  }),
  backend("claude", "Personnel", "ok", notice(connectedCode), noDetail, true),
  backend("claude", "VSK Studio", "ok", notice(connectedCode)),
  backend("claude", "key", "ok", notice(connectedCode)),
  detected(backend("codex", "", "ok", notice(connectedCode)), {
    cli: { command: "codex", version: "0.98.0", channel: "npm global" },
    login: "connected",
  }),
  backend("codex", "ChatGPT Plus", "ok", notice(connectedCode), noDetail, true),
  backend("codex", "API", "ok", notice(connectedCode)),
  detected(
    backend("cursor", "", "degraded", notice(notLoggedInCode), commandRemedy("cursor-agent login")),
    {
      display_name: "Cursor Agent",
      cli: { command: "cursor-agent", version: "2026.11.3" },
      login: "signed_out",
      waiting_session: { session: "karamon" },
    },
  ),
  detected(backend("ollama", "", "ok", notice(connectedCode)), { access: "local" }),
  detected(
    backend("antigravity", "", "off", notice(notLoggedInCode), commandRemedy("antigravity login")),
    { display_name: "Google Antigravity", maker: "Google", login: "signed_out" },
  ),
  detected(backend("grok", "", "ok", notice(connectedCode)), { maker: "xAI", access: "key" }),
  detected(backend("gemini", "", "off", noDetail), {
    display_name: "Gemini CLI",
    cli: {
      command: "gemini",
      version: "",
      install: ["npm", "install", "-g", "@google/gemini-cli"],
    },
  }),
  detected(
    backend(
      "openrouter",
      "",
      "off",
      notice(envMissingCode, [{ kind: textArgKind, name: "Name", value: "OPENROUTER_API_KEY" }]),
    ),
    { access: "key" },
  ),
];

const providerModels = [
  ...modelList.models.map((row) =>
    row.id === "claude-fable-5-2" ? { ...row, hidden: true, hiddenBy: "user" } : row,
  ),
  { ...model("qwen3-coder", "qwen3-coder"), vendor: "ollama", default: true },
  { ...model("devstral", "devstral"), vendor: "ollama" },
  { ...model("gpt-oss-120b", "gpt-oss-120b"), vendor: "ollama" },
  { ...model("grok-4", "Grok 4"), vendor: "grok" },
  { ...model("grok-code-fast", "grok-code-fast"), vendor: "grok" },
  ...Array.from({ length: 300 }, (_, index) => ({
    ...model(`openrouter/${index + 1}`, `Modèle ${index + 1}`),
    vendor: "openrouter",
  })),
];

const providerLimits = [
  {
    ...usage("Personnel", "Claude Max 20x", 62),
    authMode: "subscription",
    issuer: "claude.ai",
    renewedAt: daysAgo(2),
  },
  {
    ...usage("VSK Studio", "Claude Team", 18, 2),
    authMode: "subscription",
    seat: "développeur",
    projects: ["karamon", "neublox"],
  },
  claudeAccount("key", { ...claudeKeyFacts, issuer: "Console" }),
  { ...usage("ChatGPT Plus", "ChatGPT Plus", 12), vendor: "codex", authMode: "subscription" },
  { ...claudeAccount("API", { authMode: "key" }), vendor: "codex" },
];

const effortSettings = {
  plugin: "claude",
  settings: [
    {
      key: "effort",
      kind: "choice",
      label: "Effort",
      default: "medium",
      choices: ["low", "medium", "high", "max"].map((value) => ({ value, label: value })),
    },
  ],
};

const providersReplies: Record<string, string> = {
  ...settingsReplies,
  "health --json": JSON.stringify({
    ...health,
    checks: [...providerChecks, ...settingsGateways],
  }),
  "usage --json": JSON.stringify({ limits: providerLimits }),
  "usage --range=month --json": JSON.stringify({
    spend: {
      cost: 41.2,
      unpriced: [],
      accounts: [{ vendor: "claude", account: "key", cost: 41.2, tokens: 0 }],
    },
  }),
  "models list --all --json": JSON.stringify({ models: providerModels }),
  "env get --key=HERRSCHER_BACKEND": "HERRSCHER_BACKEND=claude",
  "env get --key=HERRSCHER_MODELS_HIDDEN": "HERRSCHER_MODELS_HIDDEN=claude-fable-5-2",
  "settings describe --plugin=claude --json": JSON.stringify(effortSettings),
  "settings get --plugin=claude --json": JSON.stringify({
    settings: [{ key: "effort", secret: false, set: true, value: "high" }],
  }),
  "ui contributions --json": JSON.stringify(providerBrands),
};

const rinProfile = {
  name: "Rin",
  description: "relit les PR, duo de Companion et Neublox",
  color: fuchsia,
  avatar: "",
  language: "",
  tags: ["relectrice"],
  backend: "claude",
  model: "",
  host: "",
  account: "",
  accountFallback: "on",
  fallbackVendor: "",
  fallbackModel: "",
  default: false,
  soul: "",
  reply: "mention",
  channels: ["discord"],
  tokens: { discord: true },
  contextDelta: "inherit",
  stablePrefix: "inherit",
};
const longReviewedBase =
  "release/2026.12-refonte-de-la-liste-des-fichiers-et-des-commentaires-en-ligne";
const longReviewedBranch =
  "session/revue-desk-correction-de-la-troncature-des-noms-de-branche-longs";

const footerBase = "master";
const footerBranch = "feat/protocol-schema";
const footerThread = {
  id: "footer-thread",
  path: "core/contracts/schema.go",
  line: 52,
  resolved: false,
  comments: [
    {
      author: "Toi",
      mine: true,
      body: "Garde le sentinel derrière `FieldError` pour que `errors.Is` marche encore côté passerelles.",
      createdAt: minutesAgo(0),
    },
  ],
};

const pullRequestHead = "43501bf516c56bea4fbdc1f4a85d19e855fe9e08";

function recordedPullRequestShow(checks: string, extra: Record<string, unknown> = {}): string {
  return JSON.stringify({
    recorded: true,
    number: 286,
    url: "https://github.com/Herrscherd/herrscher-desktop/pull/286",
    state: "open",
    draft: false,
    merge: "clean",
    checks,
    headSha: pullRequestHead,
    ...extra,
  });
}

const pullRequestStatus = JSON.stringify({
  title: reviewedPullRequestTitle,
  head: footerBranch,
  base: footerBase,
});

const recordedPullRequestReplies: Record<string, string> = {
  [`session pr show --name=${mainSession} --json`]: recordedPullRequestShow("passed"),
  [`session pr status --name=${mainSession} --json`]: pullRequestStatus,
  [`session pr checks --name=${mainSession} --json`]: JSON.stringify([
    {
      name: "ui",
      status: "completed",
      conclusion: "success",
      url: "https://github.com/Herrscherd/herrscher-desktop/actions",
    },
    {
      name: "rust",
      status: "completed",
      conclusion: "success",
      url: "https://github.com/Herrscherd/herrscher-desktop/actions",
    },
    {
      name: "fidelity",
      status: "completed",
      conclusion: "success",
      url: "https://github.com/Herrscherd/herrscher-desktop/actions",
    },
  ]),
};

const pendingPullRequestReplies: Record<string, string> = {
  [`session pr show --name=${mainSession} --json`]: recordedPullRequestShow("pending", {
    draft: true,
  }),
  [`session pr status --name=${mainSession} --json`]: pullRequestStatus,
  [`session pr checks --name=${mainSession} --json`]: JSON.stringify([
    {
      name: "lint et vet",
      status: "completed",
      conclusion: "success",
      url: "https://github.com/Herrscherd/herrscher-desktop/actions",
      durationSeconds: 62,
    },
    {
      name: "tests, ubuntu",
      status: "in_progress",
      conclusion: "",
      url: "https://github.com/Herrscherd/herrscher-desktop/actions",
    },
    {
      name: "release dry run",
      status: "queued",
      conclusion: "",
      url: "https://github.com/Herrscherd/herrscher-desktop/actions",
    },
  ]),
};

const reviewedCommits = {
  commits: [
    {
      sha: "7c3e91a0d4b2f6e8a1c5d9b3e7f0a2c4d6b8e0f1",
      shortSha: "7c3e91a",
      subject: "feat(protocole): schéma JSON des sessions",
      author: "Akayashuu",
      authoredAt: "2026-12-15T16:42:00Z",
    },
    {
      sha: "a4f2d8c1e9b30716f5d2a8e4c9b1f7d3a6e02c58",
      shortSha: "a4f2d8c",
      subject: "feat(protocole): versions sur les messages",
      author: "Akayashuu",
      authoredAt: "2026-12-15T15:10:00Z",
    },
    {
      sha: "d19b6e3f0a7c2854b8e1d4f9a63c0e7b5d2f1a96",
      shortSha: "d19b6e3",
      subject: "test(protocole): fixtures de compatibilité v1",
      author: "Akayashuu",
      authoredAt: "2026-12-15T11:37:00Z",
    },
    {
      sha: "3e8c0b5a7d1f94e62c0a8b7d5f3e1a9c4b6d2e07",
      shortSha: "3e8c0b5",
      subject: "refactor(protocole): types générés depuis le schéma",
      author: "Akayashuu",
      authoredAt: "2026-12-14T18:05:00Z",
    },
    {
      sha: "f6a1d9c4e2b07835a9d6c1f4e8b2a0d7c3e5f912",
      shortSha: "f6a1d9c",
      subject: "docs(protocole): décrire les champs obligatoires",
      author: "Akayashuu",
      authoredAt: "2026-12-14T14:23:00Z",
    },
    {
      sha: "b02e7c9d5a4f1386e0b7d2c8a5f9e3b1d4c6a738",
      shortSha: "b02e7c9",
      subject: "fix(protocole): accepter les champs inconnus",
      author: "Akayashuu",
      authoredAt: "2026-12-14T10:51:00Z",
    },
    {
      sha: "e5d3a8f1c6b29047d1e5a3c8f6b0d2e9a7c4f163",
      shortSha: "e5d3a8f",
      subject: "chore(protocole): retirer l’ancien parseur",
      author: "Akayashuu",
      authoredAt: "2026-12-13T17:08:00Z",
    },
  ],
  total: 7,
  truncated: false,
};

function protocolGitReplies(name: string): Record<string, string> {
  return {
    [`session pr show --name=${name} --json`]: JSON.stringify({ recorded: false }),
    [`session git --name=${name} --json`]: JSON.stringify({
      branch: "feat/protocol-schema",
      base: "master",
      pushed: false,
      ahead: 3,
      unpushed: reviewedCommits.commits.slice(0, 3).map(({ sha, subject }) => ({ sha, subject })),
    }),
    [`session changes --name=${name} --json --summary`]: JSON.stringify({
      base: "master",
      head: "feat/protocol-schema",
      files: [
        {
          path: "docs/protocol/inventory.md",
          oldPath: null,
          status: "added",
          binary: false,
          added: 184,
          removed: 0,
          patch: "",
          truncated: false,
          fingerprint: "",
        },
        {
          path: "core/contracts/schema.go",
          oldPath: null,
          status: "modified",
          binary: false,
          added: 96,
          removed: 31,
          patch: "",
          truncated: false,
          fingerprint: "",
        },
        {
          path: "core/contracts/session.go",
          oldPath: null,
          status: "modified",
          binary: false,
          added: 22,
          removed: 14,
          patch: "",
          truncated: false,
          fingerprint: "",
        },
        {
          path: "core/contracts/schema_test.go",
          oldPath: null,
          status: "modified",
          binary: false,
          added: 10,
          removed: 3,
          patch: "",
          truncated: false,
          fingerprint: "",
        },
      ],
      totals: { files: 4, added: 312, removed: 48 },
      truncated: false,
    }),
    [`session commits --name=${name} --json`]: JSON.stringify({ ...reviewedCommits, total: 7 }),
  };
}

interface FleetSession {
  name: string;
  brief: string;
  project: string;
  host: string;
  branch: string;
  model: string;
  cost: number;
  costCap?: number;
  state: "waiting" | "working" | "idle";
  activeSeconds: number;
  startedSeconds?: number;
  pullRequest?: number;
  draft?: boolean;
  checks?: "none" | "pending" | "passed" | "failed" | "action_required";
  issue?: { number: number; checked: number; total: number };
  gateways?: string[];
  parent?: string;
  agent?: string;
  task?: string;
  turns?: number;
  toolCalls?: number;
  messages?: number;
  lastReply?: string;
  lastReplySeconds?: number;
  contextTokens?: number;
  effort?: string;
  account?: string;
  previousAgents?: SessionPreviousAgent[];
  toolAccess?: ToolAccess;
  announced?: AnnouncedRow;
  pausedReason?: NonNullable<SessionRow["usage"]>["paused_reason"];
}

interface AnnouncedSurfaces {
  browser?: {
    url: string;
    driver?: "agent";
    gesture?: { gesture: "click" | "fill" | "open"; target: string };
    frame?: string;
    actions: readonly string[];
  };
  terminals?: {
    canOpen: boolean;
    items: readonly {
      id: string;
      title: string;
      driver?: "agent";
      running?: boolean;
      cursor?: boolean;
      output: string;
    }[];
  };
  files?: readonly string[];
  links?: readonly {
    kind: "issue" | "pullRequest" | "thread";
    label: string;
    url?: string;
    gateway?: string;
  }[];
  device?: { name: string; kind: "emulator" | "physical"; frame?: string };
}

interface AnnouncedRow {
  stoppedWithTurn?: true;
  turnStartedAt?: string;
  mcp?: object;
  taskDone?: boolean;
  role?: "review";
  openPullRequests?: number;
  activity?: string;
  previousAgentsTotal?: number;
  follows?: readonly { gateway: string; place?: string; threadCreatedAt?: string; level: string }[];
  surfaces?: AnnouncedSurfaces;
}

function fleetExtras(session: FleetSession): Pick<SessionRow, "pullRequest" | "issue"> {
  return {
    ...(session.pullRequest === undefined
      ? {}
      : {
          pullRequest: {
            number: session.pullRequest,
            state: "open",
            draft: session.draft ?? false,
            ...(session.checks === undefined ? {} : { checks: session.checks }),
          },
        }),
    ...(session.issue === undefined ? {} : { issue: session.issue }),
  };
}

function fleetRow(session: FleetSession): SessionRow {
  const row = sessionRow(
    session.name,
    session.parent ?? "",
    session.pausedReason === undefined ? "running" : "paused",
    session.cost,
    session.brief,
    session.previousAgents,
  );
  return {
    ...row,
    project: session.project,
    repo: session.project,
    host: session.host,
    branch: session.branch,
    gateways: session.gateways ?? [],
    agent: session.agent ?? row.agent,
    account: session.account ?? row.account,
    ...(session.task === undefined ? {} : { task: session.task }),
    ...(session.toolAccess === undefined ? {} : { toolAccess: session.toolAccess }),
    ...fleetExtras(session),
    ...session.announced,
    usage: {
      ...row.usage,
      ...(session.costCap === undefined ? {} : { cost_cap: session.costCap }),
      ...(session.pausedReason === undefined ? {} : { paused_reason: session.pausedReason }),
      ...(session.turns === undefined ? {} : { turns: session.turns }),
      ...(session.toolCalls === undefined ? {} : { tool_calls: session.toolCalls }),
      ...(session.messages === undefined ? {} : { messages: session.messages }),
      ...(session.lastReply === undefined ? {} : { last_reply: session.lastReply }),
      ...(session.lastReplySeconds === undefined
        ? {}
        : { last_reply_at: secondsAgo(session.lastReplySeconds) }),
      started_at: secondsAgo(session.startedSeconds ?? session.activeSeconds),
    },
  };
}

function fleetReading(session: FleetSession) {
  return {
    name: session.name,
    state: session.state,
    cost: session.cost,
    last_ts: secondsAgo(session.activeSeconds),
    vendor: session.agent ?? "claude",
  };
}

const contextWindow = 200_000;

function fleetInfo(session: FleetSession) {
  return {
    Name: session.name,
    Model: session.model,
    Effort: session.effort ?? "",
    Project: session.project,
    Dir: `/w/${session.name}`,
    ContextTokens: session.contextTokens ?? 0,
    ContextWindow: session.contextTokens === undefined ? 0 : contextWindow,
  };
}

const mainApprovals = [
  {
    id: "approbation-protocole",
    session: mainSession,
    tool: "Bash",
    subject: "go test ./core/contracts/... -run Schema",
    rule: "go test",
    age: 40_000_000_000,
  },
];

const galleryRailProfile = {
  ...maquetteProfile,
  rail: {
    order: ["native.sessions", "native.review", "editor", "native.fleet", "native.agents"],
    hidden: [],
    icons: { "native.firstRun": "blocks" },
  },
};

const protocolSessions: FleetSession[] = [
  {
    name: mainSession,
    brief:
      "Inventaire du protocole client : lister ce que chaque client lit, puis proposer le schéma JSON neutre.",
    task: "Inventaire du protocole client",
    project: "herrscher",
    host: "",
    branch: "feat/protocol-schema",
    model: "claude-opus-5-5",
    effort: "high",
    account: "Personnel",
    cost: 1.84,
    state: "idle",
    activeSeconds: 40,
    pullRequest: 286,
    checks: "passed",
    issue: { number: 276, checked: 3, total: 8 },
    gateways: ["discord"],
    previousAgents: [
      {
        name: "lecture-gateways",
        status: "replied",
        ended_at: secondsAgo(20 * hourSeconds),
        duration_ms: 161_000,
        cost: 0.12,
      },
    ],
  },
  {
    name: "inventaire-tui",
    brief: "lit les clients TUI et web",
    project: "herrscher",
    host: "",
    branch: "",
    model: "claude-sonnet-5-5",
    effort: "medium",
    cost: 0.31,
    state: "working",
    activeSeconds: 330,
    toolCalls: 3,
    contextTokens: 46_000,
    toolAccess: "read_only",
    parent: mainSession,
    announced: { activity: "lit web/" },
  },
  {
    name: "schema-draft",
    brief:
      "Propose le schéma JSON neutre à partir de l’inventaire, sans écrire de code tant que la liste n’est pas validée.",
    project: "herrscher",
    host: "",
    branch: "",
    model: "claude-opus-5-5",
    cost: 0.31,
    state: "waiting",
    activeSeconds: 150,
    parent: mainSession,
  },
  {
    name: "revue-schema",
    brief: "Relis le schéma proposé et signale les champs ambigus.",
    project: "herrscher",
    host: "",
    branch: "",
    model: "claude-haiku-5-5",
    cost: 0,
    state: "idle",
    activeSeconds: 10,
    turns: 0,
    parent: mainSession,
    announced: { role: "review", taskDone: true },
  },
  {
    name: "migration-etat-daemon",
    brief: "Migrer l’état legacy du daemon",
    task: "Migrer l’état legacy du daemon",
    agent: "codex",
    project: "herrscher",
    host: "build1",
    branch: "feat/state-format-v2",
    model: "gpt-5.5",
    cost: 2.1,
    state: "working",
    activeSeconds: 720,
    pullRequest: 279,
    checks: "passed",
    issue: { number: legacyIssue, checked: 1, total: 5 },
  },
  {
    name: "synchro-studio-roblox",
    brief: "Synchro du studio Roblox",
    task: "Synchro du studio Roblox",
    project: "neublox",
    host: "",
    branch: "feat/studio-sync",
    model: "claude-opus-5-5",
    cost: 0.62,
    state: "working",
    activeSeconds: 360,
    gateways: ["telegram"],
  },
  {
    name: "lecture-studio",
    brief: "Lis le code du plugin Studio",
    project: "neublox",
    host: "",
    branch: "",
    model: "claude-sonnet-5-5",
    cost: 0.08,
    state: "working",
    activeSeconds: 300,
    parent: "synchro-studio-roblox",
  },
  {
    name: "mesure-jetons-contexte",
    brief: "Mesure des jetons de contexte",
    task: "Mesure des jetons de contexte",
    agent: "grok",
    project: "herrscher",
    host: "",
    branch: "feat/context-budget",
    model: "grok-4",
    cost: 0.31,
    state: "idle",
    activeSeconds: 3180,
    issue: { number: 209, checked: 2, total: 4 },
    announced: { openPullRequests: 3 },
  },
  {
    name: "clippy-vogt-interface",
    brief: "Clippy sur vogt-interface",
    task: "Clippy sur vogt-interface",
    agent: "codex",
    project: "vogt",
    host: "build1",
    branch: "fix/clippy-generated",
    model: "gpt-5.5",
    cost: 0.95,
    state: "idle",
    activeSeconds: 3400,
    pullRequest: 284,
    checks: "failed",
    gateways: ["discord"],
  },
  {
    name: "premier-run-banc-memoire",
    brief: "Premier run du banc mémoire",
    task: "Premier run du banc mémoire",
    agent: "antigravity",
    project: "herrscher",
    host: "",
    branch: "feat/membench",
    model: "gemini-3-pro",
    cost: 0.2,
    state: "idle",
    activeSeconds: hourSeconds,
    pullRequest: 275,
    checks: "passed",
  },
  {
    name: "modeles-3d-chapeaux",
    brief: "Modèles 3D des chapeaux",
    task: "Modèles 3D des chapeaux",
    agent: "cursor",
    project: "karamon",
    host: "",
    branch: "main",
    model: "composer-2",
    cost: 0.08,
    state: "idle",
    activeSeconds: 18 * hourSeconds,
    announced: { openPullRequests: 2 },
  },
  {
    name: "historique-conversations",
    brief: "Historique des conversations",
    task: "Historique des conversations",
    project: "neublox",
    host: "",
    branch: "feat/history",
    model: "claude-opus-5-5",
    cost: 0.32,
    state: "idle",
    activeSeconds: 22 * hourSeconds,
    issue: { number: 41, checked: 0, total: 3 },
    gateways: ["discord"],
  },
];

const protocolPins = [mainSession, "migration-etat-daemon"];

const conversationPlace: Place = { route: sessionsRoute, session: mainSession };
const fleetPlace: Place = { route: nativeRoute("fleet"), session: null };

const newSessionOverlay = {
  newSession: true,
  form: newSessionForm,
  visited: [fleetPlace],
};

function fleetReplies(sessions: readonly FleetSession[]): Record<string, string> {
  return {
    ...openedSessionReplies(sessions),
    "session list --json": JSON.stringify(sessions.map(fleetRow)),
    "session overview": JSON.stringify(sessions.map(fleetReading)),
    "session info": JSON.stringify(sessions.map(fleetInfo)),
  };
}

function withDetails(details: Record<string, Partial<FleetSession>>): FleetSession[] {
  return protocolSessions.map((session) => ({ ...session, ...details[session.name] }));
}

const gibibyte = 1024 ** 3;

const protocolHosts = [
  {
    name: "local",
    local: true,
    load: 3.04,
    loadat: secondsAgo(20),
    cores: 8,
    memorybytes: 32 * gibibyte,
    memoryusedbytes: 20.48 * gibibyte,
    resourcesat: secondsAgo(20),
    sessions: 5,
  },
  {
    name: "build1",
    ssh: "build1",
    workspace: "",
    load: 5.68,
    loadat: secondsAgo(20),
    cores: 8,
    memorybytes: 64 * gibibyte,
    memoryusedbytes: 30.72 * gibibyte,
    resourcesat: secondsAgo(20),
    reachable: true,
    reachableat: secondsAgo(20),
    sessions: 2,
    keychanged: "",
    maxsessions: 0,
    whenfull: "refuse",
    projects: [],
    allprojects: true,
  },
  {
    name: "runner-eu",
    ssh: "runner-eu",
    workspace: "",
    keychanged: "",
    maxsessions: 0,
    whenfull: "refuse",
    projects: [],
    allprojects: true,
    ephemeral: true,
    hourlyprice: { amount: "0.31", currency: "USD" },
    startable: true,
  },
];

const spendStepSeconds = 40 * 60;
const spendToday = 6.42;
const spendYesterday = 7.04;
const todaySpendHeights = [32, 38, 29, 44, 51, 42, 60, 56, 48, 64, 72, 58];
const todayHeightTotal = todaySpendHeights.reduce((sum, height) => sum + height, 0);

const yesterdayBuckets = 13;
const nightBuckets = 11;

const spendCosts = [
  ...Array.from({ length: yesterdayBuckets }, () => spendYesterday / yesterdayBuckets),
  ...Array.from({ length: nightBuckets }, () => 0),
  ...todaySpendHeights.map((height) => (height * spendToday) / todayHeightTotal),
];

const protocolSpend = {
  cost: spendToday + spendYesterday,
  previousCost: 11.41,
  unpriced: [],
  buckets: spendCosts.map((cost, index) => ({
    start: secondsAgo((spendCosts.length - index) * spendStepSeconds),
    cost,
    vendor: index === spendCosts.length - 2 ? "claude" : "codex",
  })),
  accounts: [
    { vendor: "claude", account: "Personnel", cost: 6.34 },
    { vendor: "claude", account: "VSK Studio", cost: 2.78 },
    { vendor: "codex", account: "ChatGPT Plus", cost: 3.05 },
    { vendor: "grok", account: "clé xAI", cost: 0.84 },
    { vendor: "cursor", account: "", cost: 0.25 },
    { vendor: "antigravity", account: "", cost: 0.2 },
  ],
};

const protocolApprovals = [
  {
    id: "approbation-protocole",
    session: "schema-draft",
    tool: "Bash",
    subject: "go test ./core/contracts/... -run Schema",
    age: 40_000_000_000,
  },
  {
    id: "approbation-roblox",
    session: "lecture-studio",
    tool: "Bash",
    subject: "git push origin feat/studio-sync",
    age: 240_000_000_000,
  },
];

const protocolReplies: Record<string, string> = {
  ...sessionReplies(galleryRailProfile),
  ...fleetReplies(protocolSessions),
  "usage --range=24h --json": JSON.stringify({
    ...usageLimits,
    at: new Date(fixtureNowMs).toISOString(),
    spend: protocolSpend,
  }),
  "host list --json": JSON.stringify(protocolHosts),
  "health --json": JSON.stringify(threadHealth),
  "approve list --json": JSON.stringify([
    {
      id: "approbation-schema",
      session: "schema-draft",
      tool: "Bash",
      subject: "go test ./core/contracts/...",
      always_rule: "go test",
      age: 40_000_000_000,
    },
  ]),
  "session changes --name=inventaire-tui --json --summary": JSON.stringify({
    base: "master",
    head: "inventaire-tui",
    files: [],
    totals: { files: 7, added: 312, removed: 48 },
    truncated: false,
  }),
  "session git --name=inventaire-tui --json": JSON.stringify({
    branch: "session/inventaire-tui",
    base: "master",
    pushed: false,
    ahead: 2,
    unpushed: [
      { sha: "4f1c9a2e7b10", subject: "feat(protocole): inventaire des clients TUI" },
      { sha: "9d03be6a51c4", subject: "test(protocole): cas des clients web" },
    ],
  }),
  "ui contributions --json": JSON.stringify([...fleetBrands, ...galleryBundles]),
  ...unreadMailReply,
};

const threadDetails: Record<string, Partial<FleetSession>> = {
  [mainSession]: { state: "waiting", contextTokens: 82_000 },
  "inventaire-tui": {
    messages: 14,
    lastReply: "6 messages dans le TUI, 8 dans le web…",
    lastReplySeconds: 12,
  },
  "schema-draft": {
    activeSeconds: 300,
    messages: 5,
    lastReply: "J’attends la liste finale avant d’écrire le schéma.",
    lastReplySeconds: 120,
  },
};

const threadApprovals = [
  {
    id: "approbation-essais",
    session: mainSession,
    tool: "Bash",
    subject: "go test ./core/contracts/... -run Schema",
    always_rule: "go test",
    age: 40_000_000_000,
  },
  {
    id: "approbation-schema",
    session: "schema-draft",
    tool: "Bash",
    subject: "go test ./core/contracts/...",
    always_rule: "go test",
    age: 40_000_000_000,
  },
  ...protocolApprovals.filter(({ id }) => id === "approbation-roblox"),
];

const threadReplies: Record<string, string> = {
  ...protocolReplies,
  ...fleetReplies(withDetails(threadDetails)),
  "approve list --json": JSON.stringify(threadApprovals),
};

const lineageDetails: Record<string, Partial<FleetSession>> = {
  [mainSession]: { startedSeconds: 1100, announced: { previousAgentsTotal: 31 } },
  "migration-etat-daemon": { startedSeconds: 1500 },
  "inventaire-tui": {
    startedSeconds: 295,
    announced: { activity: "lit les clients TUI et web" },
  },
  "schema-draft": { startedSeconds: 150 },
};

const lineageReplies: Record<string, string> = {
  ...threadReplies,
  ...fleetReplies(
    withDetails(threadDetails).map((session) => ({ ...session, ...lineageDetails[session.name] })),
  ),
};

function reviewReplies(
  base: string,
  branch: string,
  threads: readonly unknown[] = [],
): Record<string, string> {
  return {
    ...protocolReplies,
    [`session changes --name=${mainSession} --json`]: JSON.stringify({
      ...reviewedChanges,
      base,
      headSha: pullRequestHead,
    }),
    [`session git --name=${mainSession} --json`]: JSON.stringify({ ...reviewedGit, base, branch }),
    [`session changes --name=${mainSession} --json --summary`]: JSON.stringify({
      base,
      head: reviewedChanges.head,
      files: [],
      totals: reviewedChanges.totals,
      truncated: false,
    }),
    [`session commits --name=${mainSession} --json`]: JSON.stringify(reviewedCommits),
    [`session pr show --name=${mainSession} --json`]: JSON.stringify({ recorded: false }),
    [`session pr comments --name=${mainSession} --json`]: JSON.stringify(threads),
  };
}

const reviewedNote = {
  path: "core/contracts/schema.go",
  line: 47,
  agent: "Claude",
  body: "Le chemin `status_v1` n’est lu que par le TUI, qui passe à `session.delta` dans le même commit. Rien d’autre ne l’appelle, vérifié sur les 14 fichiers clients.",
  createdAt: minutesAgo(3),
};

const changesReplies: Record<string, string> = {
  ...reviewReplies(footerBase, footerBranch, [footerThread]),
  [`session changes --name=${mainSession} --json`]: JSON.stringify({
    ...reviewedChanges,
    base: footerBase,
    headSha: pullRequestHead,
    notes: [reviewedNote],
    threads: [footerThread],
    preReview: {
      axes: reviewAxes.map((axis) => ({ axis, blocking: 0 })),
      check: { command: "scripts/check.sh", state: "passed" },
    },
  }),
  "agent list --json": JSON.stringify([
    ...agentChoices,
    { name: reviewedNote.agent, tags: [], backend: "claude", color: "" },
  ]),
  "ui contributions --json": JSON.stringify([...fleetBrands, ...galleryBundles]),
  ...unreadMailReply,
};

function withoutReply(replies: Record<string, string>, command: string): Record<string, string> {
  return Object.fromEntries(Object.entries(replies).filter(([key]) => key !== command));
}

interface InboxSession {
  name: string;
  task: string;
  project: string;
  row: Record<string, unknown>;
  pullRequest?: SessionRow["pullRequest"];
}

const inboxReviewer = "Grok 4";

const inboxSessions: InboxSession[] = [
  {
    name: mainSession,
    task: "Inventaire du protocole",
    project: "herrscher",
    pullRequest: { number: 286, state: "open", draft: false, checks: "passed" },
    row: {
      number: 286,
      title: reviewedPullRequestTitle,
      mine: true,
      added: 312,
      removed: 48,
      checks: "passed",
      awaitsUser: true,
    },
  },
  {
    name: "synchro-studio-roblox",
    task: "Synchro du studio",
    project: "neublox",
    pullRequest: { number: 41, state: "open", draft: false, checks: "pending" },
    row: {
      number: 41,
      title: "Synchro du studio Roblox",
      author: "un contributeur",
      mine: false,
      added: 88,
      removed: 12,
      checks: "pending",
      awaitsUser: true,
    },
  },
  {
    name: "clippy-vogt-interface",
    task: "Clippy sur vogt",
    project: "vogt",
    pullRequest: { number: 1042, state: "open", draft: false, checks: "failed" },
    row: {
      number: 1042,
      title: "Clippy sur vogt-interface",
      mine: true,
      added: 9,
      removed: 4,
      checks: "failed",
      awaitsUser: true,
    },
  },
  {
    name: "passerelle-telegram",
    task: "Passerelle Telegram",
    project: "herrscher",
    pullRequest: { number: 284, state: "open", draft: false, checks: "passed" },
    row: {
      number: 284,
      title: "Passerelle Telegram compilée",
      mine: false,
      checks: "passed",
      awaitsUser: false,
      review: { agent: inboxReviewer, state: "changes", remarks: 2, at: minutesAgo(40) },
    },
  },
  {
    name: "modeles-3d-chapeaux",
    task: "Modèles 3D des chapeaux",
    project: "karamon",
    row: {
      number: 17,
      title: "Modèles 3D des chapeaux",
      mine: false,
      checks: "passed",
      awaitsUser: false,
      review: { agent: inboxReviewer, state: "approved", remarks: 0, at: minutesAgo(90) },
    },
  },
];

const inboxRows: SessionRow[] = inboxSessions.map(({ name, task, project, pullRequest }) => ({
  ...sessionRow(name, "", "paused", 0, task),
  task,
  project,
  repo: project,
  ...(pullRequest === undefined ? {} : { pullRequest }),
}));

const reviewModeThreads = [
  {
    id: "remarque-bugs",
    path: schemaPath,
    line: 50,
    resolved: false,
    axis: "bugs",
    comments: [
      {
        author: inboxReviewer,
        reviewer: true,
        body: "`errors.Is(err, ErrMissingField)` ne marche plus côté passerelles : `FieldError` n’a pas de `Unwrap`.",
        createdAt: minutesAgo(4),
      },
    ],
  },
  {
    id: "remarque-qualite",
    path: "core/contracts/session.go",
    line: 2,
    resolved: false,
    axis: "quality",
    comments: [
      {
        author: inboxReviewer,
        reviewer: true,
        body: "`changed` ne dit pas ce qui change : nomme le champ d’après la valeur qu’il porte.",
        createdAt: minutesAgo(4),
      },
      {
        author: "Inventaire du protocole",
        body: "Le nom vient du fichier d’inventaire. `payload` te va ?",
        createdAt: minutesAgo(3),
      },
      {
        author: "Toi",
        body: "`payload` est déjà pris par le message.",
        createdAt: minutesAgo(3),
      },
      {
        author: "Inventaire du protocole",
        body: "Alors `fields`, comme dans le schéma.",
        createdAt: minutesAgo(2),
      },
      { author: "Toi", body: "D’accord pour `fields`.", createdAt: minutesAgo(1) },
    ],
  },
];

const reviewModeAxes = [
  { axis: "ci", remarks: 0 },
  { axis: "architecture", remarks: 0 },
  { axis: "performance", remarks: 0 },
  { axis: "quality", remarks: 1 },
  { axis: "security", remarks: 0 },
  { axis: "bugs", remarks: 1 },
  { axis: "comments", remarks: 0 },
  { axis: "docs", remarks: 0 },
];

const reviewModeVerdict = {
  agent: inboxReviewer,
  commit: pullRequestHead,
  state: "changes",
  remarks: 2,
  at: minutesAgo(4),
  axes: reviewModeAxes,
};

const advancedHead = "9e9c77d8f05393e469d0aa6d2e6122d15d5413a9";

const advancedInboxSessions = inboxSessions.map((entry) => ({
  ...entry,
  row: {
    ...entry.row,
    headSha: advancedHead,
    ...(entry.row.review === undefined
      ? {}
      : { review: { ...entry.row.review, commit: pullRequestHead } }),
  },
}));

function inboxReply(sessions: readonly InboxSession[]): string {
  return JSON.stringify(
    sessions.map(({ name, row }) => ({
      host: "",
      session: name,
      url: `https://github.com/Herrscherd/herrscher/pull/${row.number}`,
      draft: false,
      merge: "clean",
      author: "",
      latestReview: "",
      ...row,
    })),
  );
}

function reviewModeChanges(headSha: string): Record<string, string> {
  return {
    [`session changes --name=${mainSession} --json`]: JSON.stringify({
      ...reviewedChanges,
      base: footerBase,
      headSha,
      files: reviewedChanges.files.map((file) => ({
        ...file,
        patch: reviewedFilePatch(file.path, [...validateHunk, ...loadHunk]),
      })),
    }),
  };
}

function reviewModeReplies(
  threads: readonly unknown[] = reviewModeThreads,
): Record<string, string> {
  return {
    ...reviewReplies(footerBase, footerBranch, threads),
    ...recordedPullRequestReplies,
    ...sessionListReplies(inboxRows),
    "project list --json": JSON.stringify(protocolProjects),
    "agent list --json": JSON.stringify([
      { name: inboxReviewer, tags: [], backend: "grok", color: "", defaultReviewer: true },
      ...agentChoices,
    ]),
    "session pr inbox --json": inboxReply(inboxSessions),
    [`session pr show --name=${mainSession} --json`]: recordedPullRequestShow("passed", {
      approvalMerges: true,
      review: reviewModeVerdict,
    }),
    [`session pr reviewers --name=${mainSession} --json`]: JSON.stringify({
      known: true,
      reviewers: [],
    }),
    ...reviewModeChanges(pullRequestHead),
  };
}

const longAgeThread = {
  ...footerThread,
  line: 50,
  comments: [{ ...footerThread.comments[0], createdAt: minutesAgo(365 * 24 * 60) }],
};

const mainDetails: Record<string, Partial<FleetSession>> = {
  ...threadDetails,
  [mainSession]: { ...threadDetails[mainSession], costCap: 5, draft: true, checks: "pending" },
};

const followedDetails: Record<string, Partial<FleetSession>> = {
  ...mainDetails,
  [mainSession]: {
    ...mainDetails[mainSession],
    announced: {
      follows: [
        {
          gateway: "discord",
          place: "VSK Studio",
          threadCreatedAt: new Date(Date.UTC(2026, 11, 16, 14, 2)).toISOString(),
          level: "all",
        },
        { gateway: "telegram", level: "agreements" },
      ],
    },
  },
};

const forgeRepo = "Herrscherd/herrscher";

const sgr = (code: number, words: string) => `\u001b[${code}m${words}\u001b[0m`;

function linkedIssue(number: number) {
  return {
    kind: "issue" as const,
    label: `#${number}`,
    url: `https://github.com/${forgeRepo}/issues/${number}`,
  };
}

const schemaTestOutput = [
  `${sgr(90, "$")} go test ./core/contracts/... -run Schema`,
  sgr(2, "=== RUN   TestSchemaRoundTrip"),
  sgr(32, "--- PASS: TestSchemaRoundTrip (0.04s)"),
  sgr(2, "=== RUN   TestSchemaLegacyRejected"),
  sgr(32, "--- PASS: TestSchemaLegacyRejected (0.01s)"),
  "ok  \therrscher/core/contracts\t0.412s",
  sgr(90, "$ "),
].join("\n");

const surfacedDetails: Record<string, Partial<FleetSession>> = {
  ...mainDetails,
  [mainSession]: {
    ...mainDetails[mainSession],
    announced: {
      surfaces: {
        browser: {
          url: "http://localhost:5173/sessions/hr-286",
          driver: "agent",
          gesture: { gesture: "click", target: "Autoriser" },
          frame: drivenPage,
          actions: ["back", "reload", "inspect", "release"],
        },
        terminals: {
          canOpen: true,
          items: [
            { id: "t1", title: "go test", driver: "agent", cursor: true, output: schemaTestOutput },
            { id: "t2", title: "vite", running: true, output: "VITE v8.0.0  ready in 312 ms\n" },
            { id: "t3", title: "zsh", cursor: true, output: "$ " },
          ],
        },
        links: [
          linkedIssue(276),
          linkedIssue(277),
          { kind: "thread", label: "protocol-schema", gateway: "discord" },
          { kind: "thread", label: "revue-286", gateway: "discord" },
        ],
        device: { name: "Pixel 9", kind: "emulator" },
      },
    },
  },
};

const mainReplies: Record<string, string> = {
  ...threadReplies,
  ...fleetReplies(withDetails(mainDetails)),
  ...protocolGitReplies(mainSession),
  ...pendingPullRequestReplies,
};

const runningDetails: Record<string, Partial<FleetSession>> = {
  ...mainDetails,
  [mainSession]: {
    ...mainDetails[mainSession],
    state: "working",
    announced: { turnStartedAt: secondsAgo(192) },
  },
};

const sendNowParam = verbParam("now", "Send before the waiting messages", false);

const runningVerbs = [
  ...daemonVerbs,
  verb(["session", "send"], "Send a message to a session", [
    verbParam("name", "Session", true),
    verbParam("text", "Message", true),
    sendNowParam,
  ]),
  verb(["queue", "now"], "Send a waiting message right away", [
    verbParam("name", "Session", true),
    verbParam("id", "Waiting message", true),
  ]),
];

const waitingText = "Ajoute aussi un test qui casse si un client relit legacy.status_v1";

const waitingId = "attente-1";
const runningQueue = `queue list --name=${mainSession} --json`;
const runningRules = `approve rules --session=${mainSession} --json`;
const runningRule = "allow Bash(go test ./core/contracts/... -run Schema)";

const runningAnswers: Record<string, string> = {
  [`queue drop --name=${mainSession} --id=${waitingId}`]: "",
  [`queue now --name=${mainSession} --id=${waitingId}`]: "",
  [`approve rule --rm=${runningRule} --session=${mainSession}`]: "",
};

const runningReplies: Record<string, string> = {
  ...mainReplies,
  ...fleetReplies(withDetails(runningDetails)),
  "approve list --json": JSON.stringify(
    threadApprovals.filter(({ session }) => session !== mainSession),
  ),
  [runningRules]: JSON.stringify([
    {
      rule: runningRule,
      origin: "session",
      date: secondsAgo(38),
    },
  ]),
  [runningQueue]: JSON.stringify([
    {
      id: waitingId,
      author: "Shan",
      origin: "desktop",
      since: secondsAgo(20),
      preview: waitingText,
      text: waitingText,
      attachments: 0,
      kept: true,
    },
  ]),
  "commands --json": JSON.stringify(runningVerbs),
};

const movableHostDetails: Record<string, object> = {
  local: { maxsessions: 6 },
  build1: { maxsessions: 4 },
  "runner-eu": { startseconds: 40 },
};

const moveForecast = {
  session: mainSession,
  possible: true,
  afterTurn: true,
  uncommitted: { files: 3, bytes: 14 * 1024 },
  pendingApproval: true,
  agent: { name: "claude", installed: true, account: "Personnel", accountAvailable: true },
  awaited: { session: "inventaire-tui", seconds: 60 },
  resumesConversation: true,
};

function moveCheck(host: string): string {
  return `session move --name=${mainSession} --host=${host} --wait --check --json`;
}

const mentionPulls = [
  {
    number: 286,
    title: "Schéma neutre du protocole client",
    head: "feat/protocol-schema",
    state: "open",
    draft: true,
    checks: "pending",
    updatedAt: minutesAgo(20),
    sentInFull: true,
  },
  {
    number: 284,
    title: "Une session adoptée y est annoncée",
    head: "feat/adopt-announce",
    state: "merged",
    checks: "passed",
    updatedAt: daysAgo(1),
    sentInFull: true,
  },
  {
    number: 282,
    title: "Passerelle Matrix en plugin",
    head: "feat/matrix-plugin",
    state: "closed",
    checks: "failed",
    updatedAt: daysAgo(4),
    sentInFull: true,
  },
];

const mentionIssues = [
  {
    number: 283,
    title: "Notifications groupées par session",
    state: "open",
    assignedToYou: true,
    updatedAt: daysAgo(2),
  },
  {
    number: 281,
    title: "Budget de jetons par session",
    state: "closed",
    updatedAt: daysAgo(6),
  },
  {
    number: 128,
    title: "Reprise d’une session après redémarrage",
    state: "open",
    tasks: { done: 3, total: 5 },
    updatedAt: daysAgo(9),
  },
  {
    number: 97,
    title: "Reprise après une coupure du démon",
    state: "closed",
    updatedAt: daysAgo(30),
  },
].map((issue) => ({ ...issue, sentInFull: true }));

const mentionReplies: Record<string, string> = {
  ...mainReplies,
  [`session files --name=${mainSession} --limit=8 --json`]: JSON.stringify({
    files: mainFiles,
    truncated: false,
  }),
  [`session files --name=${mainSession} --limit=8 --query=sch --json`]: JSON.stringify({
    files: ["core/contracts/schema.go"],
    truncated: false,
  }),
  [`session files --name=${mainSession} --limit=8 --query=zzz --json`]: JSON.stringify({
    files: [],
    truncated: false,
  }),
  "project list --json": JSON.stringify(
    protocolProjects.map((project) =>
      project.name === "herrscher" ? { ...project, repos: [forgeRepo] } : project,
    ),
  ),
  "forge pulls --project=herrscher --json": JSON.stringify({ pullRequests: mentionPulls }),
  "forge issues --project=herrscher --json": JSON.stringify({ issues: mentionIssues }),
  "forge pulls --project=neublox --json": JSON.stringify({ pullRequests: [] }),
  "forge issues --project=neublox --json": JSON.stringify({
    issues: [
      { number: 12, title: "Synchronisation avec Studio", state: "open", updatedAt: daysAgo(3) },
    ],
  }),
};

const hostMoveReplies: Record<string, string> = {
  ...mainReplies,
  "host list --json": JSON.stringify(
    protocolHosts.map((host) => ({ ...host, ...movableHostDetails[host.name] })),
  ),
  [moveCheck("build1")]: JSON.stringify({ ...moveForecast, host: "build1" }),
  [moveCheck("runner-eu")]: JSON.stringify({
    session: mainSession,
    host: "runner-eu",
    possible: false,
    afterTurn: false,
    reason: "host.unreachable",
    message: "runner-eu ne répond pas.",
    uncommitted: moveForecast.uncommitted,
  }),
};

const pickerReplies: Record<string, string> = {
  ...mainReplies,
  "ui contributions --json": JSON.stringify([
    ...fleetBrands.filter(({ kind }) => !hiddenAppIds.includes(kind)),
    ...pickerBundles,
  ]),
  "ui prefs get --revision --json": JSON.stringify({
    revision: profileRevision,
    profile: {
      ...galleryRailProfile,
      rail: { ...galleryRailProfile.rail, hidden: hiddenAppIds },
    },
  }),
};

const unavailableGit = `session git --name=${mainSession} --json`;

const triageSession = "pixel";

function reviewedRow(name: string, number: number): SessionRow {
  return {
    ...sessionRow(name, "", "paused", 0, ""),
    pullRequest: { number, state: "open", draft: false, checks: "passed" },
  };
}

const galleryShellReplies = {
  ...shellReplies,
  "agent list --json": JSON.stringify([
    { name: "pixel", tags: [], backend: "claude", color: "" },
    { name: "Rin", tags: [], backend: "codex", color: "" },
  ]),
  "ui prefs get --revision --json": JSON.stringify({
    revision: profileRevision,
    profile: galleryRailProfile,
  }),
  "session list --json": JSON.stringify([
    reviewedRow("refonte-api", 286),
    reviewedRow("inventaire-protocole", 291),
    reviewedRow("synchro-studio-roblox", 294),
    sessionRow(triageSession, "", "paused", 0.42, "Trier le lot dice"),
  ]),
  "session overview": "[]",
  "session info": JSON.stringify([
    {
      Name: triageSession,
      Model: "claude-sonnet-5-5",
      Effort: "",
      Project: "enderbot",
      Dir: `/w/${triageSession}`,
      ContextTokens: 0,
      ContextWindow: 0,
    },
  ]),
  "approve list --json": JSON.stringify(mainApprovals),
  "ui contributions --json": JSON.stringify([subagentProvider, ...galleryBundles]),
};

const pageBasis: PageBasis = {
  replies: { ...shellReplies, ...fleetReplies(protocolSessions) },
  health,
  agents: agentChoices,
  agentProfile: rinProfile,
  sessionListReplies,
  connected: notice(connectedCode),
  interfaceRejected: notice(interfaceCatalogCode),
};

const telegramSettings = {
  plugin: "telegram",
  settings: [
    { key: "chats", kind: "text", label: "chats autorisés" },
    { key: "token", kind: "secret", label: "jeton", secret: true },
  ],
};

const discordSettings = {
  plugin: "discord",
  settings: [{ key: "token", kind: "secret", label: "jeton", secret: true }],
};

const fleetScreenReplies: Record<string, string> = {
  ...protocolReplies,
  "models list --json": JSON.stringify({
    models: [
      ...modelList.models,
      { ...model("gpt-5.5", "gpt-5.5"), vendor: "codex" },
      { ...model("grok-4", "Grok 4"), vendor: "grok" },
      { ...model("gemini-3-pro", "Gemini 3 Pro"), vendor: "antigravity" },
      { ...model("composer-2", "composer-2"), vendor: "cursor" },
    ],
  }),
  "approve list --json": JSON.stringify(protocolApprovals),
  "approve granted --json": JSON.stringify({ granted: 14, remote: 7 }),
};

const readNotifications = [
  `pullRequestMerged:${mainSession}:284`,
  "processKilled:clippy-vogt-interface:2",
  "fleet:1:127:worktree-pr|4",
];

function botSettingsScreen(listed: object): FixtureScreen {
  return {
    kind: "section",
    section: "bots",
    replies: {
      ...pageReplies({ ...pageBasis, replies: shellReplies }),
      "health --json": healthReply(pageBasis, settingsGateways),
      "commands --json": JSON.stringify([...daemonVerbs, ...botSettingsVerbs]),
      "ui contributions --json": JSON.stringify([...fleetBrands, brandBundle("x", xMark)]),
      "agent list --json": JSON.stringify(botAgents),
      "models list --json": JSON.stringify({
        models: [...modelList.models, { ...model("grok-4", "Grok 4"), vendor: "grok" }],
      }),
      ...replyTo(botListCall, listed),
    },
  };
}

function gatewaySettingsScreen(gateways: object[], listed: object | null): FixtureScreen {
  return {
    kind: "section",
    section: "passerelles",
    replies: {
      ...pageReplies({ ...pageBasis, replies: shellReplies }),
      "health --json": healthReply(pageBasis, gateways),
      "commands --json": JSON.stringify(
        listed === null ? daemonVerbs : [...daemonVerbs, ...gatewayVerbs],
      ),
      "ui contributions --json": JSON.stringify(fleetBrands),
      "device list --json": JSON.stringify({ devices: pairedDevices }),
      ...(listed === null ? {} : replyTo(gatewayListCall, listed)),
    },
  };
}

const mcpPlugins = {
  ...replyTo(mcpDiscoverCall, mcpDiscovered),
  ...replyTo(mcpProvidersCall, mcpProviderFiles),
};

function mcpSettingsScreen(
  registry: object[],
  plugins: Record<string, string> | null,
): FixtureScreen {
  return {
    kind: "section",
    section: "mcp",
    replies: {
      ...pageReplies({ ...pageBasis, replies: shellReplies }),
      "agent list --json": JSON.stringify(mcpAgents),
      "health --json": healthReply(pageBasis, settingsGateways, mcpSelfTools),
      "commands --json": JSON.stringify(
        plugins === null ? daemonVerbs : [...daemonVerbs, ...mcpVerbs],
      ),
      "ui contributions --json": JSON.stringify(fleetBrands),
      "mcp list --json": JSON.stringify(registry),
      ...mcpWeightReplies,
      ...plugins,
    },
  };
}

interface HostSettingsDemo {
  hosts?: object[];
  projects?: object[];
  verbs?: object[];
}

const hostedSession = "catalogue-hotes";

function hostSettingsScreen({
  hosts = settingsHosts,
  projects = ruledProjects,
  verbs = hostVerbs,
}: HostSettingsDemo = {}): FixtureScreen {
  return {
    kind: "section",
    section: "hosts",
    replies: {
      ...pageReplies({ ...pageBasis, replies: shellReplies }),
      ...sessionListReplies([sessionRow(hostedSession, "", "running", 0, "")]),
      [`session move --name=${hostedSession} --host=build1 --wait --check --json`]: JSON.stringify({
        ...moveForecast,
        host: "build1",
      }),
      "health --json": healthReply(pageBasis, settingsGateways),
      "commands --json": JSON.stringify([...daemonVerbs, ...verbs]),
      "ui contributions --json": JSON.stringify(fleetBrands),
      "host list --json": JSON.stringify(hosts),
      "project list --json": JSON.stringify(projects),
      ...(verbs.length === 0 ? {} : { "host placement --json": JSON.stringify(hostPlacement) }),
      "host discover --json": JSON.stringify(hostDiscoverReply),
      "host accounts --name=build1 --json": JSON.stringify(hostAccountsReply),
      "host add --name=build2 --ssh=deploy@build2 --workspace=/srv/herrscher --allow-project=herrscher":
        hostKeyReply,
      "host check --name=build1": hostCheckReply,
    },
  };
}

interface MemorySettingsDemo {
  list?: object;
  learned?: object[];
  verbs?: object[];
}

function memorySettingsScreen({
  list = settingsMemoryList,
  learned = settingsLearnedSkills,
  verbs = memoryVerbs,
}: MemorySettingsDemo = {}): FixtureScreen {
  return {
    kind: "section",
    section: "memory",
    replies: {
      ...pageReplies({ ...pageBasis, replies: shellReplies }),
      "health --json": healthReply(pageBasis, settingsGateways),
      "commands --json": JSON.stringify([...daemonVerbs, ...verbs]),
      "ui contributions --json": JSON.stringify(fleetBrands),
      "env get --key=TERMINAL_LEARN": "TERMINAL_LEARN=true",
      "memory list --json": JSON.stringify(list),
      "memory search --text=commentaire": memoryHits,
      "memory search --text=introuvable": "",
      "memory locate --key=domain/note-1 --json": JSON.stringify({
        File: "memoire/domain/note-1.md",
      }),
      "skill list --json": JSON.stringify(learned),
      ...(verbs.length === 0
        ? {}
        : {
            "memory recall --json": JSON.stringify(settingsRecall),
            [`memory show --key=${settingsMemoryNote.key} --json`]:
              JSON.stringify(settingsMemoryNote),
            [`skill read --key=${releaseSkill} --json`]: JSON.stringify(settingsSkillText),
          }),
    },
  };
}

interface PrivacySettingsDemo {
  shares?: unknown[];
  journal?: unknown[];
  refused?: readonly string[];
}

const maquettePrivacySettings = {
  sessions: "me",
  commandlog: false,
  pcaccess: "ask",
  pcopen: [{ name: "alex", minutes: 30 }],
  publiclinks: 0,
};

const maquettePrivacyShares = [
  {
    id: "session-inventaire",
    kind: "session",
    name: "Inventaire du protocole client",
    level: "lire",
    target: { name: "alex", kind: "person", members: null },
    since: new Date(2026, 11, 15, 9, 0).toISOString(),
  },
  {
    id: "projet-neublox",
    kind: "project",
    name: "neublox",
    level: "lire",
    target: { name: "VSK", kind: "team", members: null },
    since: new Date(2026, 11, 3, 9, 0).toISOString(),
  },
  {
    id: "connexion-github",
    kind: "connection",
    name: "Connexion GitHub",
    brand: "github",
    level: "use",
    target: { name: "VSK", kind: "team", members: 4 },
    since: new Date(2026, 10, 12, 9, 0).toISOString(),
  },
];

const maquettePrivacyJournal = [
  {
    time: new Date(2026, 11, 16, 14, 2).toISOString(),
    person: "alex",
    kind: "person",
    event: "session_opened",
    subject: "Inventaire du protocole client",
    minutes: null,
  },
  {
    time: new Date(2026, 11, 16, 13, 40).toISOString(),
    person: "alex",
    kind: "person",
    event: "pc_granted",
    subject: "",
    minutes: 30,
  },
  {
    time: new Date(2026, 11, 15, 18, 0).toISOString(),
    person: "VSK",
    kind: "team",
    event: "project_read",
    subject: "neublox",
    minutes: null,
  },
];

const privacyCommands = [
  "privacy show --json",
  "privacy shares --json",
  "privacy journal --json",
  "connection list --shared --json",
  "connection list --json",
];

function privacyReplies(shares: unknown[], journal: unknown[]): Record<string, string> {
  return {
    "privacy show --json": JSON.stringify(maquettePrivacySettings),
    "privacy shares --json": JSON.stringify(shares),
    "privacy journal --json": JSON.stringify(journal),
  };
}

function privacySettingsScreen({
  shares = maquettePrivacyShares,
  journal = maquettePrivacyJournal,
  refused = [],
}: PrivacySettingsDemo = {}): FixtureScreen {
  return {
    kind: "section",
    section: "privacy",
    refused,
    replies: {
      ...pageReplies({ ...pageBasis, replies: shellReplies }),
      "health --json": healthReply(pageBasis, settingsGateways),
      "commands --json": JSON.stringify(daemonVerbs),
      "ui contributions --json": JSON.stringify([
        ...fleetBrands,
        brandBundle("github", githubMark),
      ]),
      ...privacyReplies(shares, journal),
    },
  };
}

const maquetteEditors = [
  {
    id: "vscode",
    name: "VS Code",
    state: "installed",
    default: true,
    extension: { name: "herrscher", version: "0.4.2" },
    capabilities: ["panel", "diffs", "approvals"],
  },
  {
    id: "cursor",
    name: "Cursor",
    state: "installed",
    default: false,
    detectedin: "~/.cursor",
    extension: { name: "herrscher", version: "0.4.2" },
    capabilities: ["panel", "diffs", "approvals"],
  },
  { id: "zed", name: "Zed", state: "connected", default: false, protocol: "ACP" },
  {
    id: "jetbrains",
    name: "JetBrains",
    state: "missing",
    default: false,
    detectedin: null,
    products: ["GoLand", "RustRover"],
  },
  { id: "neovim", name: "Neovim", state: "manual", default: false, snippet: "herrscher.nvim" },
];

const maquetteEditorSettings = {
  openwith: "vscode",
  worktreewindow: true,
  selection: "Ctrl+Maj+H",
  inlinediffs: true,
  approvals: true,
  mcpserver: false,
};

function editorsSettingsScreen(): FixtureScreen {
  return {
    kind: "section",
    section: "editors",
    replies: {
      ...pageReplies({ ...pageBasis, replies: shellReplies }),
      "health --json": healthReply(pageBasis, settingsGateways),
      "commands --json": JSON.stringify(daemonVerbs),
      "ui contributions --json": JSON.stringify([
        ...fleetBrands,
        brandBundle("jetbrains", jetbrainsMark),
        brandBundle("neovim", neovimMark),
        brandBundle("vscode", vscodeMark),
        brandBundle("zed", zedMark),
      ]),
      "editor list --json": JSON.stringify(maquetteEditors),
      "editor detect --json": JSON.stringify(maquetteEditors),
      "editor settings --json": JSON.stringify(maquetteEditorSettings),
    },
  };
}

const maquetteSurfaceSettings = {
  browser: {
    engine: "chromium",
    engines: [{ id: "chromium", name: "Chromium intégré, profil isolé" }],
    drive: "ask",
    domains: ["localhost", "*.herrscher.dev"],
    captures: true,
  },
  terminal: {
    shell: "zsh",
    shells: ["zsh", "bash"],
    agenttabs: true,
    longcommand: { backgroundafterseconds: 120 },
  },
};

const maquetteSurfaceDevices = [
  {
    id: "pixel9",
    name: "Pixel 9",
    kind: "phone",
    state: "paired",
    transport: "adb",
    capabilities: ["captures", "input"],
  },
  {
    id: "android-emulator",
    name: "Émulateur Android",
    kind: "emulator",
    state: "available",
    host: "build1",
  },
];

function surfacesSettingsScreen(): FixtureScreen {
  return {
    kind: "section",
    section: "surfaces",
    replies: {
      ...pageReplies({ ...pageBasis, replies: shellReplies }),
      "health --json": healthReply(pageBasis, settingsGateways),
      "commands --json": JSON.stringify(daemonVerbs),
      "surface settings --json": JSON.stringify(maquetteSurfaceSettings),
      "surface device list --json": JSON.stringify(maquetteSurfaceDevices),
    },
  };
}

function skillSettingsScreen(demo: SkillDemo = {}): FixtureScreen {
  return {
    kind: "section",
    section: "skills",
    replies: {
      ...pageReplies({ ...pageBasis, replies: shellReplies }),
      "health --json": healthReply(pageBasis, settingsGateways),
      "commands --json": JSON.stringify(
        demo.projected === false ? daemonVerbs : [...daemonVerbs, ...skillVerbs],
      ),
      "ui contributions --json": JSON.stringify(fleetBrands),
      ...skillReplies(demo),
    },
  };
}

const daemonGone = { "session list --json": "" };

const sessionToolWrites = Object.fromEntries(
  ["disable", "enable"].map((verb) => [`mcp ${verb} --name=github --session=${mainSession}`, ""]),
);

const wantedCalendar = { server: "google-calendar", action: "lire ton agenda" };

interface SessionToolsDemo {
  agent?: string;
  mcp?: object | null;
  registry?: readonly object[];
  selfTools?: object;
}

function sessionToolsScreen({
  agent,
  mcp = { off: [], wanted: wantedCalendar },
  registry = agentlessRegistry,
  selfTools = mcpSelfTools,
}: SessionToolsDemo = {}): FixtureScreen {
  const details = {
    ...mainDetails,
    [mainSession]: {
      ...mainDetails[mainSession],
      ...(agent === undefined ? {} : { agent }),
      ...(mcp === null ? {} : { announced: { mcp } }),
    },
  };
  return {
    kind: "session",
    session: mainSession,
    pinned: protocolPins,
    overlay: { sessionTools: true, visited: [fleetPlace] },
    events: mainTurns,
    replies: {
      ...mainReplies,
      ...fleetReplies(withDetails(details)),
      "health --json": selfToolsHealth(threadHealth, selfTools),
      "commands --json": JSON.stringify([...daemonVerbs, ...mcpVerbs]),
      "mcp list --json": JSON.stringify(registry),
      ...mcpWeightReplies,
      ...(mcp === null ? sessionToolWrites : {}),
    },
  };
}

function noticeSettingsScreen(
  replies: Record<string, string>,
  verbs: object[] = [],
  { refused = [], gateways = settingsGateways }: { refused?: string[]; gateways?: object[] } = {},
): FixtureScreen {
  return {
    kind: "section",
    section: "notifications",
    refused,
    replies: {
      ...pageReplies({ ...pageBasis, replies: shellReplies }),
      "health --json": healthReply(pageBasis, gateways),
      "commands --json": JSON.stringify([...daemonVerbs, ...verbs]),
      "ui contributions --json": JSON.stringify(fleetBrands),
      ...replies,
    },
  };
}

function worktreesScreen(replies: Record<string, string>): FixtureScreen {
  return {
    kind: "section",
    section: "worktrees",
    replies: {
      ...pageReplies({ ...pageBasis, replies: shellReplies }),
      "health --json": healthReply(pageBasis, settingsGateways),
      ...sessionListReplies(
        worktreeSessions.map((session) => ({
          ...sessionRow(session.name, "", "running", 0, ""),
          ...session,
        })),
      ),
      ...replies,
    },
  };
}

const agentsHealth = {
  ...health,
  checks: [
    ...healthChecks.filter((check) => check.name !== "grok" && check.name !== "cursor"),
    provider("grok", { maker: "xAI" }),
    gateway("discord", "Discord", "ok"),
    { ...gateway("telegram", "Telegram", "ok"), account: "@pixel_bot" },
  ],
};

const agentsBasis: AgentProfileBasis = {
  sessionReplies: (rows) => sessionReplies(galleryRailProfile, rows),
  sessionOf: (name, agent, pullRequest) => ({
    ...(pullRequest === null
      ? sessionRow(name, "", "paused", 0, "")
      : reviewedRow(name, pullRequest)),
    agent,
  }),
  profile: rinProfile,
  color: fuchsia ?? "",
  person: localPerson,
  health: agentsHealth,
  approvals: mainApprovals,
  contributions: [...fleetBrands, ...galleryBundles],
  replies: {
    ...unreadMailReply,
    "models list --json": JSON.stringify({
      models: [
        model("claude-sonnet-5-5", "Sonnet 5.5"),
        { ...model("grok-4", "Grok 4"), vendor: "grok" },
      ],
    }),
  },
};

const agentBotsBasis: AgentProfileBasis = {
  ...agentsBasis,
  health: { ...agentsHealth, checks: [...agentsHealth.checks, gateway("slack", "Slack", "ok")] },
  contributions: [...agentsBasis.contributions, brandBundle("slack", slackMark)],
};

function unpulledDetail(detail: Partial<FleetSession> | undefined): Partial<FleetSession> {
  const { pullRequest: _pullRequest, ...rest } = detail ?? {};
  return rest;
}

const connectionChecks = [
  detected(backend("claude", "", "off", notice(notLoggedInCode), commandRemedy("claude login")), {
    display_name: "Claude Code",
    maker: "Claude",
    cli: { command: "claude", version: "2.4.1", path: "/home/sam/.local/bin/claude" },
    login: "signed_out",
    key_env: "ANTHROPIC_API_KEY",
    subscriptions: ["Pro", "Max", "Team"],
    login_site: "claude.ai",
  }),
  detected(backend("codex", "", "off", noDetail), {
    cli: { command: "codex", version: "", install: ["npm", "i", "-g", "@openai/codex"] },
  }),
  detected(
    backend("cursor", "", "off", notice(notLoggedInCode), commandRemedy("cursor-agent login")),
    {
      display_name: "Cursor Agent",
      cli: { command: "cursor-agent", version: "", path: "/home/sam/.local/bin/cursor-agent" },
      login: "signed_out",
    },
  ),
  detected(backend("ollama", "", "ok", notice(connectedCode)), {
    display_name: "Ollama",
    access: "local",
    address: "localhost:11434",
  }),
  detected(
    backend("antigravity", "", "off", notice(notLoggedInCode), commandRemedy("antigravity login")),
    {
      display_name: "Google Antigravity",
      maker: "Google",
      cli: { command: "antigravity", version: "1.4.0", path: "/home/sam/.local/bin/antigravity" },
      login: "signed_out",
    },
  ),
  detected(backend("grok", "", "off", noDetail), {
    display_name: "Grok CLI",
    cli: { command: "grok", version: "", install: ["npm", "install", "-g", "@xai/grok-cli"] },
    subscriptions: ["xAI", "SuperGrok"],
  }),
  detected(backend("gemini", "", "off", noDetail), {
    display_name: "Gemini CLI",
    cli: {
      command: "gemini",
      version: "",
      install: ["npm", "install", "-g", "@google/gemini-cli"],
    },
  }),
];

const codexInstall = {
  provider: "codex",
  state: "running",
  command: "npm install -g @openai/codex@0.98.0",
  percent: 68,
  lines: [
    { text: "added 1 package in 3s" },
    { text: "vérification de la signature… ok", tone: "ok" },
    { text: "téléchargement du binaire codex-x86_64-linux, 41 Mo sur 60" },
  ],
};

const providerConnectionVerbs = [
  verb(["provider", "installs"], "lister les installations de CLI"),
  verb(["provider", "install"], "installer le CLI d’un provider", [
    verbParam("name", "nom du provider", true),
  ]),
  verb(["provider", "login"], "connecter un provider par le navigateur", [
    verbParam("name", "nom du provider", true),
  ]),
];

const connectionHealth = {
  ...health,
  checks: [
    { ...gateway("daemon", "", "ok"), group: "core", detail: notice(connectedCode) },
    ...connectionChecks,
    gateway("discord", "Discord", "off"),
    gateway("telegram", "Telegram", "off"),
  ],
};

const connectedClaude = detected(backend("claude", "", "ok", notice(connectedCode)), {
  display_name: "Claude Code",
  maker: "Claude",
  cli: { command: "claude", version: "2.4.1", path: "/home/sam/.local/bin/claude" },
  login: "connected",
});

const installedCodex = detected(
  backend("codex", "", "off", notice(notLoggedInCode), commandRemedy("codex login")),
  {
    cli: { command: "codex", version: "0.98.0", path: "/home/sam/.local/bin/codex" },
    login: "signed_out",
  },
);

const connectionReplies: Record<string, string> = {
  ...pageReplies(pageBasis),
  "health --json": JSON.stringify(connectionHealth),
  "project list --json": "[]",
  "models list --all --json": JSON.stringify({
    models: providerModels.filter((row) => row.vendor === "ollama"),
  }),
  "commands --json": JSON.stringify([...daemonVerbs, ...providerConnectionVerbs]),
  "provider installs --json": JSON.stringify([codexInstall]),
  "ui contributions --json": JSON.stringify(providerBrands),
};

const connectionScreen = {
  kind: "view",
  view: "firstRun",
  overlay: { firstRunStep: "providers" },
  replies: connectionReplies,
} as const satisfies FixtureScreen;

const runningScreen = {
  kind: "session",
  session: mainSession,
  pinned: protocolPins,
  overlay: { visited: [fleetPlace] },
  events: runningTurns,
  replies: runningReplies,
} satisfies FixtureScreen;

const codexAccount = "ChatGPT Plus";

const sparedEngineLimits = {
  limits: [...usageLimits.limits, { ...usage(codexAccount, "ChatGPT Plus", 24), vendor: "codex" }],
};

const resumingSwitchVerb = verb(
  ["session", "switch"],
  "Move a session to another engine, keeping its thread",
  [
    verbParam("name", "Session", true),
    verbParam("vendor", "Engine", true),
    verbParam("resume", "Resume the interrupted turn", false),
  ],
);

const stoppedWithTurn: Partial<FleetSession> = {
  state: "idle",
  announced: { stoppedWithTurn: true },
};

const costCappedSession: Partial<FleetSession> = {
  ...mainDetails[mainSession],
  state: "idle",
  cost: 5,
  pausedReason: "cost",
};

function cappedDetails(capped: Partial<FleetSession>): Record<string, Partial<FleetSession>> {
  return {
    ...mainDetails,
    [mainSession]: capped,
    "inventaire-tui": stoppedWithTurn,
    "schema-draft": stoppedWithTurn,
  };
}

const costCappedReplies: Record<string, string> = {
  ...mainReplies,
  ...fleetReplies(withDetails(cappedDetails(costCappedSession))),
  "approve list --json": JSON.stringify(
    threadApprovals.filter(({ id }) => id === "approbation-roblox"),
  ),
  "usage --range=24h --json": JSON.stringify({
    ...fleetUsage,
    ...sparedEngineLimits,
  }),
  "account list --json": JSON.stringify([
    ...accountRows,
    { vendor: "codex", name: codexAccount, default: true, state: "connected", login: "" },
  ]),
  "commands --json": JSON.stringify([...daemonVerbs, resumingSwitchVerb]),
};

const costCappedScreen = {
  kind: "session",
  session: mainSession,
  pinned: protocolPins,
  overlay: { visited: [fleetPlace] },
  events: costCappedTurns,
  replies: costCappedReplies,
} satisfies FixtureScreen;

const resumedDetails = withDetails({
  ...mainDetails,
  [mainSession]: { ...mainDetails[mainSession], state: "working", cost: 5, costCap: 10 },
});

const costCapAnswers: Record<string, string> = {
  [`session set-budget --name=${mainSession} --cost-cap=10`]: "",
  [`session send --name=${mainSession} --text=Reprends le tour là où il s’est arrêté.`]: "",
  [`session switch --name=${mainSession} --vendor=codex --resume=true`]: "",
  [`session archive --name=${mainSession}`]: "",
};

const lastStateMs = Date.parse("2026-12-16T14:09:00Z");
const lostAtMs = lastStateMs + 5000;
const heldText = "Garde approval.request tel quel, change seulement le nom du champ";

const openedBeforeCut = {
  ...runningScreen,
  events: interruptedTurns,
  replies: { ...runningReplies, [runningRules]: "[]", [runningQueue]: "[]" },
} satisfies FixtureScreen;

export const fixtureScreens: Record<string, FixtureScreen> = {
  EtatHorsLigne: {
    ...openedBeforeCut,
    nowMs: lastStateMs,
    overlay: {
      visited: [fleetPlace],
      held: [{ session: mainSession, text: heldText, attached: [] }],
    },
    outage: { lostAtMs, nowMs: lostAtMs + 38_000 },
  },
  EtatHorsLigneCoupure: {
    ...openedBeforeCut,
    cuttable: true,
    replies: {
      ...openedBeforeCut.replies,
      [`session send --name=${mainSession} --text=${heldText}`]: "",
    },
  },
  EtatEnCours: runningScreen,
  EtatEnCoursAccepte: {
    ...runningScreen,
    replies: { ...runningReplies, ...runningAnswers },
    repliesOnceReleased: { [runningQueue]: "[]", [runningRules]: "[]" },
  },
  EtatEnCoursSansCommande: {
    ...runningScreen,
    replies: { ...runningReplies, "commands --json": JSON.stringify(daemonVerbs) },
  },
  EtatErreur: costCappedScreen,
  EtatErreurReleve: {
    ...costCappedScreen,
    replies: { ...costCappedReplies, ...costCapAnswers },
    repliesOnceReleased: fleetReplies(resumedDetails),
  },
  EtatErreurEncoreArretee: {
    ...costCappedScreen,
    replies: { ...costCappedReplies, ...costCapAnswers },
  },
  EtatErreurSansBascule: {
    ...costCappedScreen,
    replies: { ...costCappedReplies, "commands --json": JSON.stringify(daemonVerbs) },
  },
  EtatErreurSansMoteur: {
    ...costCappedScreen,
    replies: { ...costCappedReplies, "usage --json": JSON.stringify(usageLimits) },
  },
  EtatErreurJetons: {
    ...costCappedScreen,
    events: tokenCappedTurns,
    replies: {
      ...costCappedReplies,
      ...fleetReplies(
        withDetails(cappedDetails({ ...costCappedSession, cost: 1.84, pausedReason: "tokens" })),
      ),
    },
  },
  EtatErreurCoupure: { ...costCappedScreen, cuttable: true },
  SessionSuivre: {
    kind: "session",
    session: mainSession,
    pinned: protocolPins,
    overlay: { follow: true, visited: [fleetPlace] },
    events: mainTurns,
    replies: {
      ...mainReplies,
      ...fleetReplies(withDetails(followedDetails)),
      "health --json": JSON.stringify(followHealth),
      "device list --json": JSON.stringify({ devices: pairedDevices, linkSeconds: dayMs / 1000 }),
    },
  },
  MainHote: {
    kind: "session",
    session: mainSession,
    pinned: protocolPins,
    overlay: { hostMove: true, visited: [fleetPlace] },
    events: mainTurns,
    replies: hostMoveReplies,
  },
  MainSurfaces: {
    kind: "session",
    session: mainSession,
    pinned: protocolPins,
    overlay: { surfaceMenu: true, visited: [fleetPlace] },
    events: mainTurns,
    replies: { ...mainReplies, ...fleetReplies(withDetails(surfacedDetails)) },
  },
  MCPSession: sessionToolsScreen(),
  MCPSessionVide: sessionToolsScreen({
    mcp: { off: [] },
    registry: [],
    selfTools: { ...mcpSelfTools, default_use: false },
  }),
  MCPSessionErreur: { ...sessionToolsScreen(), refused: ["mcp list --json"] },
  MCPSessionHorsLigne: { ...sessionToolsScreen(), repliesOnceReleased: daemonGone },
  MCPSessionSansDetail: sessionToolsScreen({ mcp: null }),
  MCPSessionAgent: sessionToolsScreen({ agent: "Companion" }),
  MainFichiers: {
    kind: "session",
    session: mainSession,
    pinned: protocolPins,
    overlay: {
      surfacePanel: { session: mainSession, opened: ["files"] },
      visited: [fleetPlace],
    },
    events: mainTurns,
    replies: { ...mainReplies, ...fleetReplies(withDetails(surfacedDetails)) },
  },
  MainPanneaux: {
    kind: "session",
    session: mainSession,
    pinned: protocolPins,
    overlay: {
      surfacePanel: {
        session: mainSession,
        opened: ["browser", "diff", "pullRequest", "browser", "terminal"],
      },
      visited: [fleetPlace],
    },
    events: mainTurns,
    replies: { ...mainReplies, ...fleetReplies(withDetails(surfacedDetails)) },
  },
  MainMention: {
    kind: "session",
    session: mainSession,
    pinned: protocolPins,
    overlay: { mention: "#97 est terminé ou pas ? Et la PR #28", visited: [fleetPlace] },
    events: mainTurns,
    replies: mentionReplies,
  },
  SurfacePicker: {
    kind: "session",
    session: mainSession,
    pinned: protocolPins,
    overlay: { surfaces: true, visited: [fleetPlace] },
    events: mainTurns,
    replies: pickerReplies,
  },
  NouvelleSession: {
    kind: "session",
    session: mainSession,
    pinned: protocolPins,
    overlay: newSessionOverlay,
    events: mainTurns,
    replies: { ...mainReplies, ...newSessionReplies, ...sessionAgents },
  },
  NouvelleSessionModele: {
    kind: "session",
    session: mainSession,
    pinned: protocolPins,
    overlay: { ...newSessionOverlay, modelMenu: true },
    events: mainTurns,
    replies: { ...mainReplies, ...newSessionReplies, ...withoutAgents, ...modelMenuReplies },
  },
  NouvelleSessionAgent: {
    kind: "session",
    session: mainSession,
    pinned: protocolPins,
    overlay: { ...newSessionOverlay, agentMenu: true },
    events: mainTurns,
    replies: { ...mainReplies, ...newSessionReplies, ...sessionAgents },
  },
  NouvelleSessionBranche: {
    kind: "session",
    session: mainSession,
    pinned: protocolPins,
    overlay: { ...newSessionOverlay, branch: true },
    events: mainTurns,
    replies: { ...mainReplies, ...newSessionReplies, ...withoutAgents },
  },
  NouvelleSessionBrancheNonAnnoncee: {
    kind: "session",
    session: mainSession,
    pinned: protocolPins,
    overlay: { newSession: true, branch: true, form: newSessionForm },
    events: mainTurns,
    replies: {
      ...mainReplies,
      ...newSessionReplies,
      [branchesCommand]: JSON.stringify({ ...branchChoices, acceptsBranchName: undefined }),
    },
  },
  NouvelleSessionVide: {
    kind: "session",
    session: mainSession,
    pinned: protocolPins,
    overlay: { newSession: true },
    events: mainTurns,
    replies: { ...mainReplies, ...newSessionReplies, ...sessionAgents, ...modelMenuReplies },
  },
  NouvelleSessionSansProjet: {
    kind: "session",
    session: mainSession,
    pinned: protocolPins,
    overlay: { newSession: true, branch: true },
    events: mainTurns,
    replies: mainReplies,
  },
  AgentProfil: agentProfileScreen(agentsBasis),
  ModeAgents: agentSoulScreen(agentsBasis),
  AgentNouveau: agentCreationScreen(agentsBasis),
  AgentBots: agentBotsScreen(agentBotsBasis),
  AgentBotsVide: agentWithoutBotScreen(agentBotsBasis),
  AgentBotsRefuse: agentBotsRefusedScreen(agentBotsBasis),
  ReglagesProviders: {
    kind: "section",
    section: "providers",
    replies: providersReplies,
  },
  ReglagesExecution: {
    kind: "section",
    section: "approvals",
    replies: {
      ...pageReplies({ ...pageBasis, replies: shellReplies }),
      "health --json": healthReply(pageBasis, settingsGateways),
      "approve rules --json": JSON.stringify(executionRules),
      "usage --range=month --json": JSON.stringify(executionMonthSpend),
      ...sessionListReplies([executionSession]),
      "approve rules --session=herrscher --json": JSON.stringify(herrscherRules),
    },
  },
  ReglagesBots: botSettingsScreen(settingsBots),
  ReglagesBotsVide: botSettingsScreen({ bots: [] }),
  ReglagesBotsRefuse: {
    ...botSettingsScreen(settingsBots),
    refused: [lineOf(botListCall)],
  },
  ReglagesPasserelles: gatewaySettingsScreen(settingsGateways, settingsGatewayList),
  ReglagesPasserellesVide: gatewaySettingsScreen([], { gateways: [] }),
  ReglagesPasserellesSansCommande: gatewaySettingsScreen(settingsGateways, null),
  ReglagesPasserellesRefuse: {
    ...gatewaySettingsScreen(settingsGateways, settingsGatewayList),
    refused: [lineOf(gatewayListCall)],
  },
  ReglagesPasserellesHorsLigne: {
    ...gatewaySettingsScreen(settingsGateways, settingsGatewayList),
    repliesOnceReleased: daemonGone,
  },
  ReglagesHotes: hostSettingsScreen(),
  ReglagesHotesVide: hostSettingsScreen({ hosts: [settingsLocalHost], projects: unruledProjects }),
  ReglagesHotesSansCommande: hostSettingsScreen({
    hosts: plainHosts,
    projects: unruledProjects,
    verbs: [],
  }),
  ReglagesHotesInjoignable: hostSettingsScreen({ hosts: unreachableHosts }),
  ReglagesHotesRefuse: { ...hostSettingsScreen(), refused: ["host list --json"] },
  ReglagesHotesHorsLigne: {
    ...hostSettingsScreen(),
    repliesOnceReleased: daemonGone,
  },
  ReglagesMemoire: memorySettingsScreen(),
  ReglagesMemoireVide: memorySettingsScreen({ list: emptyMemoryList, learned: [] }),
  ReglagesMemoireSansCommande: memorySettingsScreen({ list: plainMemoryList, verbs: [] }),
  ReglagesMemoireRefuse: { ...memorySettingsScreen(), refused: ["memory list --json"] },
  ReglagesMemoireHorsLigne: {
    ...memorySettingsScreen(),
    repliesOnceReleased: daemonGone,
  },
  ReglagesConfidentialite: privacySettingsScreen(),
  ReglagesConfidentialiteVide: privacySettingsScreen({ shares: [], journal: [] }),
  ReglagesConfidentialiteRefuse: privacySettingsScreen({ refused: privacyCommands }),
  ReglagesEditeurs: editorsSettingsScreen(),
  ReglagesSurfaces: surfacesSettingsScreen(),
  ReglagesSurfacesRefuse: { ...surfacesSettingsScreen(), refused: ["surface set --drive=always"] },
  ReglagesMCP: mcpSettingsScreen(mcpRegistry, mcpPlugins),
  ReglagesMCPVide: mcpSettingsScreen([], {
    ...mcpNoWeightReplies,
    ...replyTo(mcpDiscoverCall, []),
    ...replyTo(mcpProvidersCall, []),
  }),
  ReglagesMCPSansCommande: mcpSettingsScreen(mcpRegistry, null),
  ReglagesMCPRefuse: {
    ...mcpSettingsScreen(mcpRegistry, mcpPlugins),
    refused: ["mcp list --json"],
  },
  ReglagesMCPHorsLigne: {
    ...mcpSettingsScreen(mcpRegistry, mcpPlugins),
    repliesOnceReleased: daemonGone,
  },
  ReglagesSkills: skillSettingsScreen(),
  ReglagesSkillsVide: skillSettingsScreen(emptySkillDemo),
  ReglagesSkillsSansProposition: skillSettingsScreen(settledSkillDemo),
  ReglagesSkillsLectureSeule: skillSettingsScreen(readOnlySkillDemo),
  ReglagesSkillsIllisible: skillSettingsScreen(unreadableSkillDemo),
  ReglagesSkillsRefuse: { ...skillSettingsScreen(), refused: ["skill list --json"] },
  ReglagesSkillsHorsLigne: { ...skillSettingsScreen(), repliesOnceReleased: daemonGone },
  ReglagesNotifications: noticeSettingsScreen(noticeReplies, noticeVerbs),
  ReglagesNotificationsHorsLigne: {
    ...noticeSettingsScreen(noticeReplies, noticeVerbs),
    repliesOnceReleased: daemonGone,
  },
  ReglagesNotificationsSansCommande: noticeSettingsScreen({
    [quietRead]: JSON.stringify(quietOff),
  }),
  ReglagesNotificationsVide: noticeSettingsScreen(noticeReplies, noticeVerbs, { gateways: [] }),
  ReglagesNotificationsRefuse: noticeSettingsScreen(noticeReplies, noticeVerbs, {
    refused: Object.keys(noticeReplies),
  }),
  ReglagesWorktrees: worktreesScreen(worktreesReplies),
  ReglagesWorktreesVide: worktreesScreen({
    ...worktreesReplies,
    "worktree list --json": JSON.stringify({ worktrees: [] }),
  }),
  ReglagesWorktreesRefuses: {
    ...worktreesScreen(worktreesReplies),
    refused: ["worktree list --json"],
  },
  ReviewLongBranch: {
    kind: "session",
    session: mainSession,
    replies: reviewReplies(longReviewedBase, longReviewedBranch),
  },
  Changements: {
    kind: "view",
    view: "review",
    params: reviewRoute("changes").params,
    session: mainSession,
    overlay: { visited: [conversationPlace] },
    pinned: protocolPins,
    replies: changesReplies,
  },
  ChangementsPr: {
    kind: "view",
    view: "review",
    params: reviewRoute("changes").params,
    session: mainSession,
    overlay: { visited: [conversationPlace] },
    pinned: protocolPins,
    replies: { ...changesReplies, ...recordedPullRequestReplies },
  },
  ChangementsSansPr: {
    kind: "view",
    view: "review",
    params: reviewRoute("changes").params,
    session: mainSession,
    overlay: { visited: [conversationPlace] },
    pinned: protocolPins,
    replies: {
      ...changesReplies,
      ...fleetReplies(
        withDetails({ ...mainDetails, [mainSession]: unpulledDetail(mainDetails[mainSession]) }),
      ),
    },
  },
  ModeRevue: {
    kind: "view",
    view: "review",
    params: reviewRoute("revue").params,
    session: mainSession,
    replies: reviewModeReplies(),
  },
  ModeRevueAgeLong: {
    kind: "view",
    view: "review",
    params: reviewRoute("revue").params,
    session: mainSession,
    replies: reviewModeReplies([longAgeThread]),
  },
  ModeRevueTeteAvancee: {
    kind: "view",
    view: "review",
    params: reviewRoute("revue").params,
    session: mainSession,
    replies: {
      ...reviewModeReplies(),
      [`session pr show --name=${mainSession} --json`]: recordedPullRequestShow("passed", {
        approvalMerges: true,
        headSha: advancedHead,
        review: reviewModeVerdict,
      }),
      "session pr inbox --json": inboxReply(advancedInboxSessions),
    },
  },
  ModeRevueDiffRemplace: {
    kind: "view",
    view: "review",
    params: reviewRoute("revue").params,
    session: mainSession,
    replies: reviewModeReplies(),
    repliesOnceReleased: {
      ...reviewModeChanges(advancedHead),
      [`session pr show --name=${mainSession} --json`]: recordedPullRequestShow("passed", {
        headSha: advancedHead,
      }),
    },
  },
  ModeRevuePullRequestRemplacee: {
    kind: "view",
    view: "review",
    params: reviewRoute("revue").params,
    session: mainSession,
    replies: {
      ...reviewModeReplies(),
      [`session pr reviewers --name=${mainSession} --json`]: JSON.stringify({
        known: true,
        reviewers: [{ state: "approved", self: true, stale: false }],
      }),
    },
    repliesOnceReleased: {
      [`session pr show --name=${mainSession} --json`]: recordedPullRequestShow("passed", {
        number: 291,
        url: "https://github.com/Herrscherd/herrscher-desktop/pull/291",
      }),
    },
  },
  ReviewGitUnavailable: {
    kind: "session",
    session: mainSession,
    refused: [unavailableGit],
    replies: withoutReply(reviewReplies(reviewedChanges.base, reviewedGit.branch), unavailableGit),
  },
  Flotte: {
    kind: "view",
    view: "fleet",
    overlay: { visited: [conversationPlace] },
    pinned: protocolPins,
    replies: fleetScreenReplies,
  },
  Notifications: {
    kind: "session",
    session: mainSession,
    pinned: protocolPins,
    overlay: {
      visited: [fleetPlace],
      notifications: { read: readNotifications, toastLeft: 62 },
    },
    events: notifiedTurns,
    replies: {
      ...mainReplies,
      ...reviewModeChanges(pullRequestHead),
      [`session pr comments --name=${mainSession} --json`]: "[]",
      "health --json": JSON.stringify(followHealth),
      "project list --json": JSON.stringify(
        protocolProjects.map((project) =>
          project.name === "herrscher" ? { ...project, repos: [branchChoices.repo] } : project,
        ),
      ),
      "approve list --json": JSON.stringify([
        ...threadApprovals,
        ...protocolApprovals.filter(({ id }) => id === "approbation-roblox"),
      ]),
      "ui contributions --json": JSON.stringify([
        ...fleetBrands,
        ...galleryBundles,
        brandBundle("github", githubMark),
      ]),
    },
  },
  Palette: {
    kind: "view",
    view: "fleet",
    session: mainSession,
    overlay: { palette: { query: "tele" }, visited: [conversationPlace] },
    pinned: protocolPins,
    replies: {
      ...fleetScreenReplies,
      ...fleetReplies(
        withDetails({
          [mainSession]: { announced: { follows: [{ gateway: "telegram", level: "agreements" }] } },
        }),
      ),
      ...creationReplies,
      "commands --json": JSON.stringify(daemonVerbs),
      "health --json": JSON.stringify(followHealth),
      "settings describe --plugin=discord --json": JSON.stringify(discordSettings),
      "settings describe --plugin=telegram --json": JSON.stringify(telegramSettings),
    },
  },
  SessionSousAgents: {
    kind: "session",
    session: "refonte-api",
    replies: { ...sessionReplies(maquetteProfile), ...protocolGitReplies("refonte-api") },
  },
  SessionSousAgentDetail: {
    kind: "session",
    session: "schema-draft",
    replies: { ...sessionReplies(maquetteProfile), ...protocolGitReplies("schema-draft") },
  },
  SessionSousAgentsClair: {
    kind: "session",
    session: "refonte-api",
    replies: {
      ...sessionReplies({ ...maquetteProfile, theme: "light" }),
      ...protocolGitReplies("refonte-api"),
    },
  },
  SubagentsSalon: {
    kind: "subagents",
    parent: mainSession,
    focus: "",
    mode: "salon",
    overlay: { visited: [conversationPlace] },
    events: salonTurns,
    pinned: protocolPins,
    replies: {
      ...protocolReplies,
      "session send --name=schema-draft --text=@schema-draft @inventaire-tui relisez": "",
    },
  },
  SubagentsFil: {
    kind: "subagents",
    parent: mainSession,
    focus: "inventaire-tui",
    mode: "fil",
    overlay: { visited: [conversationPlace] },
    events: threadTurns,
    pinned: protocolPins,
    replies: threadReplies,
  },
  SubagentsLignee: {
    kind: "subagents",
    parent: mainSession,
    focus: "inventaire-tui",
    mode: "lignee",
    overlay: { visited: [conversationPlace] },
    events: threadTurns,
    pinned: protocolPins,
    replies: lineageReplies,
  },
  SessionMemoire: {
    kind: "session",
    session: mainSession,
    overlay: { visited: [fleetPlace] },
    pinned: protocolPins,
    events: mainTurns,
    replies: mainReplies,
  },
  ModeImages: {
    kind: "contributed",
    view: galleryView,
    params: browseParams,
    replies: { ...galleryShellReplies, ...browseReplies },
  },
  ImagesTri: {
    kind: "contributed",
    view: galleryView,
    params: triageParams,
    replies: { ...galleryShellReplies, ...triageReplies },
    unanswered: triageUnanswered,
  },
  ...pageScreens(pageBasis),
  Connexion: connectionScreen,
  ConnexionDepuisLeDebut: { ...connectionScreen, overlay: { firstRunStep: "daemon" } },
  ConnexionACopier: {
    ...connectionScreen,
    replies: { ...connectionReplies, "commands --json": JSON.stringify(daemonVerbs) },
  },
  ConnexionAboutie: {
    ...connectionScreen,
    repliesOnceReleased: {
      "provider installs --json": JSON.stringify([
        { ...codexInstall, state: "done", percent: 100 },
      ]),
      "health --json": JSON.stringify({
        ...connectionHealth,
        checks: connectionHealth.checks.map((check) =>
          check.name === "codex" ? installedCodex : check,
        ),
      }),
    },
  },
  ConnexionARelancer: {
    ...connectionScreen,
    replies: {
      ...connectionReplies,
      "provider installs --json": "[]",
      "provider login --name=claude": "",
    },
    repliesOnceReleased: {
      "health --json": JSON.stringify({
        ...connectionHealth,
        checks: connectionHealth.checks.map((check) =>
          check.name === "claude" ? connectedClaude : check,
        ),
      }),
    },
  },
  ConnexionSansMesure: {
    ...connectionScreen,
    replies: {
      ...connectionReplies,
      "provider installs --json": JSON.stringify([
        { provider: "codex", state: "running", command: codexInstall.command },
        {
          provider: "grok",
          state: "failed",
          command: "npm install -g @xai/grok-cli",
          lines: [{ text: "npm error <b>EACCES</b>: permission denied" }],
        },
      ]),
    },
  },
  ConnexionRefusee: {
    ...connectionScreen,
    refused: [
      "provider install --name=grok",
      "provider login --name=claude",
      "config set --key=backends.ollama.enabled --value=false",
    ],
  },
  ConnexionMuette: { ...connectionScreen, unanswered: ["health --json"] },
};
