import { colorPresets } from "../model/agentFields";
import type { FixtureOverlay } from "../model/fixtureOverlay";
import type { Place } from "../model/navigation.svelte";
import { defaultAppearance } from "../model/profile";
import { reviewRoute, sessionsRoute } from "../model/registry";
import type { NoticeArg, SessionPreviousAgent, SessionRow } from "../protocol/types";
import antigravityMark from "./brands/antigravity.svg?raw";
import codexMark from "./brands/codex.svg?raw";
import cursorMark from "./brands/cursor.svg?raw";
import discordMark from "./brands/discord.svg?raw";
import grokMark from "./brands/grok.svg?raw";
import telegramMark from "./brands/telegram.svg?raw";
import claudeBrandMark from "./claude-mark.svg?raw";
import { fixtureNowMs, minutesAgo, secondsAgo } from "./clock";
import gatewayContributions from "./contributions.json";
import { type FixtureFrame, salonTurns } from "./events";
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

import { pageScreens } from "./pages";

interface FixtureScreenBase {
  replies: Record<string, string>;
  unanswered?: readonly string[];
  refused?: readonly string[];
  events?: Record<string, FixtureFrame[]>;
  overlay?: FixtureOverlay;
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
const remedyRunCode = 43;
const interfaceCatalogCode = 111;
const textArgKind = 1;

const noDetail = "";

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
  backend("claude", "Clé API facturée", "ok", notice(connectedCode)),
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

const health = { pid: 4242, version: "0.23.0", socket: "", checks: healthChecks };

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

const followHealth = {
  ...health,
  checks: [
    ...healthChecks,
    gateway("discord", "Discord #protocole", "ok"),
    gateway("telegram", "Telegram @herrscher_bot", "off"),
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

function usageRow(row: SessionRow, usage: Partial<SessionRow["usage"] & object>): SessionRow {
  return { ...row, usage: { ...row.usage, ...usage } };
}

const memorySessionRows: SessionRow[] = sessionRows.map((row) =>
  row.name === "refonte-api"
    ? {
        ...usageRow(row, { cost: 1.84, cost_cap: 5 }),
        branch: "feat/protocol-schema",
        host: "local",
        account: "Personnel",
        pullRequest: { number: 286, state: "open", draft: true, checks: "pending" },
        issue: { number: 276, checked: 3, total: 8 },
      }
    : row,
);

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

const fleetProjects = ["herrscher", "neublox", "vogt", "karamon"].map((name) => ({
  name,
  abbrev: "",
  repos: [],
}));

const fleetBrands = [
  subagentProvider,
  brandBundle("codex", codexMark),
  brandBundle("antigravity", antigravityMark),
  brandBundle("grok", grokMark),
  brandBundle("cursor", cursorMark),
  brandBundle("discord", discordMark),
  brandBundle("telegram", telegramMark),
];

const [rose, amber, teal, fuchsia] = colorPresets;

const agentChoices = [
  { name: "Companion", tags: [], backend: "claude", color: rose },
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

const quietDaemon = {
  "whoami --json": JSON.stringify(localPerson),
  "config get --key=accounts.fallback": "true",
  "health --json": JSON.stringify(health),
  "usage --json": JSON.stringify(usageLimits),
  "usage --range=24h --json": JSON.stringify(fleetUsage),
  "models list --json": JSON.stringify(modelList),
  "project list --json": JSON.stringify(fleetProjects),
  "agent list --json": JSON.stringify(agentChoices),
  "skill list --json": "[]",
  "mcp list --json": "[]",
  "host list --json": "[]",
  "schedule list --json": "[]",
  "approve list --json": "[]",
  "approve granted --json": JSON.stringify({ granted: 0 }),
  "ui contributions --json": JSON.stringify(fleetBrands),
  "ui catalog --json": "[]",
  "ui apps list --json": "[]",
};

function sessionListReplies(rows: readonly SessionRow[]): Record<string, string> {
  return {
    "session list --json": JSON.stringify(rows),
    "session overview": JSON.stringify(rows.map(overviewOf)),
    "session info": JSON.stringify(rows.map(infoOf)),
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

const executionRules = [
  { rule: "allow go test ./...", origin: "agreement", date: "2026-12-01T09:14:00Z" },
  { rule: "ask git push *", origin: "default", date: "" },
  { rule: "deny git push --force origin master", origin: "locked", date: "" },
  { rule: "deny rm -rf ~ /", origin: "locked", date: "" },
];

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

const reviewedSession = "inventaire-protocole";
const reviewedPullRequestTitle = "Schéma neutre du protocole client";

const reviewedSessions: SessionRow[] = [
  {
    id: reviewedSession,
    incarnation: "i1",
    name: reviewedSession,
    agent: "claude",
    project: "herrscher",
    repo: "herrscher",
    status: "running",
    worktree: "",
    host: "",
    branch: "session/revue-desk",
    account: "Personnel",
    gateways: [],
    resumable: true,
    task: "Inventaire du protocole client",
    parent: "",
  },
];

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

const followedSession = {
  ...sessionRow("inventaire-protocole", "", "running", 0.38, "Inventaire du protocole client"),
  gateways: ["discord"],
};

const branchChoices = {
  project: "herrscher",
  repo: "Herrscherd/herrscher",
  current: "",
  default: "origin/master",
  checkedOut: ["feat/protocol-schema"],
  local: [
    {
      name: "feat/protocol-schema",
      lastCommit: 1797391494,
      checkedOut: true,
      ahead: 3,
      behind: 0,
      merged: false,
    },
    {
      name: "fix/state-legacy",
      lastCommit: 1797200000,
      checkedOut: false,
      ahead: 2,
      behind: 0,
      merged: false,
    },
    {
      name: "fix/sessions-announce",
      lastCommit: fixtureNowMs / 1000 - 3 * 3600,
      checkedOut: false,
      ahead: 2,
      behind: 5,
      merged: false,
    },
    {
      name: "fix/learned-skills-native",
      lastCommit: 1797100000,
      checkedOut: false,
      ahead: 0,
      behind: 0,
      merged: true,
    },
  ],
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
      body: "Garde le sentinel derrière FieldError pour que errors.Is marche encore côté passerelles.",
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
  [`session pr show --name=${reviewedSession} --json`]: recordedPullRequestShow("passed"),
  [`session pr status --name=${reviewedSession} --json`]: pullRequestStatus,
  [`session pr checks --name=${reviewedSession} --json`]: JSON.stringify([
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
  [`session pr show --name=${reviewedSession} --json`]: recordedPullRequestShow("pending"),
  [`session pr status --name=${reviewedSession} --json`]: pullRequestStatus,
  [`session pr checks --name=${reviewedSession} --json`]: JSON.stringify([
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

const memoryPullRequestReplies = Object.fromEntries(
  Object.entries(pendingPullRequestReplies).map(([key, reply]) => [
    key.replace(`--name=${reviewedSession}`, "--name=refonte-api"),
    reply,
  ]),
);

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

const followedSessionReplies = {
  ...sessionReplies(maquetteProfile),
  ...sessionListReplies([followedSession]),
  ...protocolGitReplies(followedSession.name),
};

const followedMainSession = {
  ...sessionRow(
    "hr-286",
    "",
    "running",
    0.48,
    "Suivi sur le protocole : schéma des messages et tests de contrat.",
  ),
  gateways: ["discord"],
};

const followedMainReplies = {
  ...sessionReplies(maquetteProfile),
  ...sessionListReplies([followedMainSession]),
  ...protocolGitReplies(followedMainSession.name),
  "health --json": JSON.stringify(followHealth),
  "device list --json": JSON.stringify({ devices: pairedDevices }),
  "ui contributions --json": JSON.stringify(gatewayContributions),
};

function reviewReplies(
  base: string,
  branch: string,
  gitAvailable = true,
  threads: readonly unknown[] = [],
): Record<string, string> {
  return {
    ...shellReplies,
    ...sessionListReplies(reviewedSessions),
    [`session changes --name=${reviewedSession} --json`]: JSON.stringify({
      ...reviewedChanges,
      base,
      headSha: pullRequestHead,
    }),
    ...(gitAvailable
      ? {
          [`session git --name=${reviewedSession} --json`]: JSON.stringify({
            ...reviewedGit,
            base,
            branch,
          }),
        }
      : {}),
    [`session changes --name=${reviewedSession} --json --summary`]: JSON.stringify({
      base,
      head: reviewedChanges.head,
      files: [],
      totals: reviewedChanges.totals,
      truncated: false,
    }),
    [`session commits --name=${reviewedSession} --json`]: JSON.stringify(reviewedCommits),
    [`session pr show --name=${reviewedSession} --json`]: JSON.stringify({ recorded: false }),
    [`session pr comments --name=${reviewedSession} --json`]: JSON.stringify(threads),
    "approve list --json": "[]",
    "host list --json": "[]",
    "schedule list --json": "[]",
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
  state: "waiting" | "working" | "idle";
  activeSeconds: number;
  pullRequest?: number;
  checks?: "none" | "pending" | "passed" | "failed" | "action_required";
  issue?: { number: number; checked: number; total: number };
  gateways?: string[];
  parent?: string;
  agent?: string;
  task?: string;
  turns?: number;
  toolCalls?: number;
  contextTokens?: number;
  effort?: string;
  account?: string;
  previousAgents?: SessionPreviousAgent[];
  announced?: AnnouncedRow;
}

interface AnnouncedRow {
  taskDone?: boolean;
  role?: "review";
  openPullRequests?: number;
  activity?: string;
}

const fleetSessions: FleetSession[] = [
  {
    name: "inventaire-protocole",
    brief: "Inventaire du protocole client",
    project: "herrscher",
    host: "local",
    branch: "feat/protocol-schema",
    model: "claude-opus-5-5",
    cost: 1.84,
    state: "waiting",
    activeSeconds: 40,
    pullRequest: 286,
    checks: "passed",
    issue: { number: 276, checked: 3, total: 8 },
    gateways: ["discord"],
  },
  {
    name: "schema-draft",
    brief: "Brouillon du schéma",
    project: "herrscher",
    host: "local",
    branch: "",
    model: "claude-opus-5-5",
    cost: 0.21,
    state: "waiting",
    activeSeconds: 180,
    parent: "inventaire-protocole",
  },
  {
    name: "inventaire-tui",
    brief: "Inventaire de la TUI",
    project: "herrscher",
    host: "local",
    branch: "",
    model: "claude-opus-5-5",
    cost: 0.17,
    state: "working",
    activeSeconds: 540,
    parent: "inventaire-protocole",
  },
  {
    name: "migration-etat-daemon",
    agent: "codex",
    pullRequest: 279,
    brief: "Migrer l’état legacy du daemon",
    project: "herrscher",
    host: "build1",
    branch: "feat/state-format-v2",
    model: "gpt-5.5",
    cost: 2.1,
    state: "working",
    activeSeconds: 720,
  },
  {
    name: "synchro-studio-roblox",
    gateways: ["telegram"],
    brief: "Synchro du studio Roblox",
    project: "neublox",
    host: "local",
    branch: "feat/studio-sync",
    model: "claude-opus-5-5",
    cost: 0.62,
    state: "waiting",
    activeSeconds: 360,
  },
  {
    name: "mesure-jetons-contexte",
    agent: "grok",
    brief: "Mesure des jetons de contexte",
    project: "herrscher",
    host: "local",
    branch: "feat/context-budget",
    model: "grok-4",
    cost: 0.31,
    state: "idle",
    activeSeconds: 3180,
  },
  {
    name: "clippy-vogt-interface",
    agent: "codex",
    pullRequest: 284,
    checks: "failed",
    gateways: ["discord"],
    brief: "Clippy sur vogt-interface",
    project: "vogt",
    host: "build1",
    branch: "fix/clippy-generated",
    model: "gpt-5.5",
    cost: 0.95,
    state: "idle",
    activeSeconds: 0,
  },
  {
    name: "premier-run-banc-memoire",
    agent: "antigravity",
    pullRequest: 275,
    brief: "Premier run du banc mémoire",
    project: "herrscher",
    host: "local",
    branch: "feat/membench",
    model: "gemini-3-pro",
    cost: 0.2,
    state: "idle",
    activeSeconds: 3600,
  },
  {
    name: "modeles-3d-chapeaux",
    agent: "cursor",
    brief: "Modèles 3D des chapeaux",
    project: "karamon",
    host: "local",
    branch: "main",
    model: "composer-2",
    cost: 0.08,
    state: "idle",
    activeSeconds: 50400,
  },
  {
    name: "historique-conversations",
    gateways: ["discord"],
    brief: "Historique des conversations",
    project: "neublox",
    host: "local",
    branch: "feat/history",
    model: "claude-opus-5-5",
    cost: 0.32,
    state: "idle",
    activeSeconds: 86_400,
  },
];

function fleetExtras(session: FleetSession): Pick<SessionRow, "pullRequest" | "issue"> {
  return {
    ...(session.pullRequest === undefined
      ? {}
      : {
          pullRequest: {
            number: session.pullRequest,
            state: "open",
            draft: false,
            ...(session.checks === undefined ? {} : { checks: session.checks }),
          },
        }),
    ...(session.issue === undefined ? {} : { issue: session.issue }),
  };
}

type SecondsAgo = (seconds: number) => string;

function fleetRow(session: FleetSession, ago: SecondsAgo): SessionRow {
  const row = sessionRow(
    session.name,
    session.parent ?? "",
    "running",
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
    ...fleetExtras(session),
    ...session.announced,
    usage: {
      ...row.usage,
      ...(session.turns === undefined ? {} : { turns: session.turns }),
      ...(session.toolCalls === undefined ? {} : { tool_calls: session.toolCalls }),
      started_at: ago(session.activeSeconds),
    },
  };
}

function fleetReading(session: FleetSession, ago: SecondsAgo) {
  return {
    name: session.name,
    state: session.state,
    cost: session.cost,
    last_ts: ago(session.activeSeconds),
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

const fleetSessionRows = fleetSessions.map((session) => fleetRow(session, secondsAgo));

const fleetOverview = fleetSessions.map((session) => fleetReading(session, secondsAgo));

const fleetSessionInfos = fleetSessions.map(fleetInfo);

const fleetApprovals = [
  {
    id: "approbation-protocole",
    session: "inventaire-protocole",
    tool: "Bash",
    subject: "go test ./core/contracts/... -run Schema",
    age: 40_000_000_000,
  },
  {
    id: "approbation-roblox",
    session: "synchro-studio-roblox",
    tool: "Bash",
    subject: "git push origin feat/studio-sync",
    age: 240_000_000_000,
  },
];

const fleetHosts = [
  {
    name: "build1",
    ssh: "build1",
    workspace: "",
    load: 5.68,
    loadat: minutesAgo(0),
    cores: 8,
    memorybytes: 64 * 1024 ** 3,
    keychanged: "",
    maxsessions: 0,
    whenfull: "refuse",
    projects: [],
    allprojects: true,
  },
];

const reviewFleetRows = fleetSessionRows.map((row) => ({ ...row, task: row.brief }));

const galleryRailProfile = {
  ...maquetteProfile,
  rail: {
    order: ["native.sessions", "native.review", "editor", "native.fleet", "native.agents"],
    hidden: [],
    icons: { "native.firstRun": "blocks" },
  },
};

const protocolNowMs = Date.parse("2026-12-16T14:08:40Z");

function protocolSecondsAgo(seconds: number): string {
  return new Date(protocolNowMs - seconds * 1000).toISOString();
}

const hourSeconds = 3600;

const protocolSessions: FleetSession[] = [
  {
    name: "protocole-client",
    brief:
      "Inventaire du protocole client : lister ce que chaque client lit, puis proposer le schéma JSON neutre.",
    task: "Inventaire du protocole client",
    project: "herrscher",
    host: "",
    branch: "feat/protocol-schema",
    model: "claude-opus-5-5",
    effort: "high",
    account: "Personnel",
    cost: 1.42,
    state: "working",
    activeSeconds: 40,
    pullRequest: 286,
    checks: "passed",
    issue: { number: 276, checked: 3, total: 8 },
    gateways: ["discord"],
    previousAgents: [
      {
        name: "lecture-gateways",
        status: "replied",
        ended_at: protocolSecondsAgo(20 * hourSeconds),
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
    parent: "protocole-client",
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
    parent: "protocole-client",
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
    parent: "protocole-client",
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
    issue: { number: 277, checked: 1, total: 5 },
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

const protocolProjects = [
  { name: "herrscher", abbrev: "HR", repos: [] },
  { name: "neublox", abbrev: "NB", repos: [] },
  { name: "vogt", abbrev: "VG", repos: [] },
  { name: "karamon", abbrev: "KM", repos: [] },
];

const conversationPlace: Place = { route: sessionsRoute, session: "protocole-client" };
const protocolPins = ["protocole-client", "migration-etat-daemon"];

const protocolSpendBuckets = [
  { start: "2026-12-16T09:00:00Z", cost: 1.12 },
  { start: "2026-12-16T10:00:00Z", cost: 0.94 },
  { start: "2026-12-16T13:00:00Z", cost: 1.98 },
  { start: "2026-12-16T14:00:00Z", cost: 2.38 },
];

const protocolReplies: Record<string, string> = {
  ...sessionReplies(
    galleryRailProfile,
    protocolSessions.map((session) => fleetRow(session, protocolSecondsAgo)),
  ),
  "session overview": JSON.stringify(
    protocolSessions.map((session) => fleetReading(session, protocolSecondsAgo)),
  ),
  "session info": JSON.stringify(protocolSessions.map(fleetInfo)),
  "usage --range=24h --json": JSON.stringify({
    ...fleetUsage,
    at: new Date(protocolNowMs).toISOString(),
    spend: { ...fleetUsage.spend, buckets: protocolSpendBuckets },
  }),
  "project list --json": JSON.stringify(protocolProjects),
  "host list --json": JSON.stringify(fleetHosts),
  "schedule list --json": "[]",
  "health --json": JSON.stringify({
    ...health,
    checks: [
      ...healthChecks,
      { ...gateway("discord", "Discord #protocole", "ok"), thread_per_agent: true },
    ],
  }),
  "approve list --json": JSON.stringify([
    {
      id: "approbation-schema",
      session: "schema-draft",
      tool: "Bash",
      subject: "go test ./core/contracts/...",
      age: 40_000_000_000,
    },
  ]),
  "session changes --name=inventaire-tui --json": JSON.stringify({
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

function reviewSidebarReplies(
  rows: readonly unknown[],
  overviews: readonly unknown[],
): Record<string, string> {
  return {
    "session list --json": JSON.stringify(rows),
    "session overview": JSON.stringify(overviews),
    "session info": JSON.stringify(fleetSessionInfos),
    "usage --range=24h --json": JSON.stringify(fleetUsage),
    "project list --json": JSON.stringify(fleetProjects),
  };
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
    name: reviewedSession,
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

function reviewModeReplies(
  threads: readonly unknown[] = reviewModeThreads,
): Record<string, string> {
  return {
    ...reviewReplies(footerBase, footerBranch, true, threads),
    ...recordedPullRequestReplies,
    ...sessionListReplies(inboxRows),
    "ui prefs get --revision --json": JSON.stringify({
      revision: profileRevision,
      profile: galleryRailProfile,
    }),
    "ui contributions --json": JSON.stringify([...fleetBrands, ...galleryBundles]),
    ...unreadMailReply,
    "project list --json": JSON.stringify(protocolProjects),
    "agent list --json": JSON.stringify([
      { name: inboxReviewer, tags: [], backend: "grok", color: "", defaultReviewer: true },
      ...agentChoices,
    ]),
    "approve list --json": JSON.stringify(fleetApprovals.slice(0, 1)),
    "session pr inbox --json": inboxReply(inboxSessions),
    [`session pr show --name=${reviewedSession} --json`]: recordedPullRequestShow("passed", {
      approvalMerges: true,
      review: reviewModeVerdict,
    }),
    [`session pr reviewers --name=${reviewedSession} --json`]: JSON.stringify({
      known: true,
      reviewers: [],
    }),
    [`session changes --name=${reviewedSession} --json`]: JSON.stringify({
      ...reviewedChanges,
      base: footerBase,
      headSha: pullRequestHead,
      files: reviewedChanges.files.map((file) => ({
        ...file,
        patch: reviewedFilePatch(file.path, [...validateHunk, ...loadHunk]),
      })),
    }),
  };
}

const longAgeThread = {
  ...footerThread,
  line: 50,
  comments: [{ ...footerThread.comments[0], createdAt: minutesAgo(365 * 24 * 60) }],
};

const memoryTurns: Record<string, FixtureFrame[]> = {
  "refonte-api": [
    { t: "human", who: "Shan", text: "Résume le protocole client.", attachments: [] },
    { t: "chunk", text: "Je lis le protocole et je reviens avec le résumé." },
    {
      t: "reply",
      text: "",
      done: true,
      outcome: "",
      cost: 1.84,
      injected: [
        { part: "skills", tokens: 40, items: 5 },
        { part: "memory", tokens: 2100, items: 12 },
      ],
    },
  ],
};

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
  "approve list --json": JSON.stringify(fleetApprovals.slice(0, 1)),
  "ui contributions --json": JSON.stringify([subagentProvider, ...galleryBundles]),
};

export const fixtureScreens: Record<string, FixtureScreen> = {
  EtatEnCours: {
    kind: "session",
    session: reviewedSession,
    replies: {
      ...followedSessionReplies,
      ...sessionListReplies([
        {
          ...followedSession,
          pullRequest: { number: 286, state: "open", draft: false, checks: "pending" },
          issue: { number: 276, checked: 3, total: 8 },
        },
      ]),
      ...pendingPullRequestReplies,
    },
  },
  SessionSuivre: {
    kind: "session",
    session: followedMainSession.name,
    overlay: { follow: true },
    replies: followedMainReplies,
  },
  SurfacePicker: {
    kind: "session",
    session: "inventaire-protocole",
    overlay: { surfaces: true },
    replies: followedSessionReplies,
  },
  NouvelleSessionBranche: {
    kind: "session",
    session: "inventaire-protocole",
    overlay: { newSession: true, branch: true, project: "herrscher" },
    replies: {
      ...followedSessionReplies,
      "worktree branches --project=herrscher --json": JSON.stringify(branchChoices),
    },
  },
  NouvelleSessionSansProjet: {
    kind: "session",
    session: "inventaire-protocole",
    overlay: { newSession: true, branch: true },
    replies: followedSessionReplies,
  },
  AgentProfil: {
    kind: "view",
    view: "agents",
    overlay: { agent: "Rin" },
    replies: {
      ...sessionReplies(maquetteProfile),
      "agent list --json": JSON.stringify(agentChoices),
      "agent show --name=Rin --json": JSON.stringify(rinProfile),
    },
  },
  ReglagesProviders: {
    kind: "section",
    section: "providers",
    replies: {
      ...shellReplies,
    },
  },
  ReglagesExecution: {
    kind: "section",
    section: "approvals",
    replies: {
      ...shellReplies,
      "approve defaults --json": JSON.stringify(executionDefaults),
      "approve rules --json": JSON.stringify(executionRules),
      "approve rules --session=herrscher --json": JSON.stringify(herrscherRules),
      "usage --range=month --json": JSON.stringify(executionMonthSpend),
      ...sessionListReplies(
        reviewedSessions
          .slice(0, 1)
          .map((row) => ({ ...row, name: "herrscher", project: "herrscher", task: "" })),
      ),
    },
  },
  ReviewLongBranch: {
    kind: "session",
    session: reviewedSession,
    replies: reviewReplies(longReviewedBase, longReviewedBranch),
  },
  ReviewFooter: {
    kind: "view",
    view: "review",
    params: reviewRoute("changes").params,
    session: reviewedSession,
    replies: {
      ...reviewReplies(footerBase, footerBranch, true, [footerThread]),
      ...reviewSidebarReplies(reviewFleetRows, fleetOverview),
      "ui contributions --json": JSON.stringify(fleetBrands),
    },
  },
  ModeRevue: {
    kind: "view",
    view: "review",
    params: reviewRoute("revue").params,
    session: reviewedSession,
    replies: reviewModeReplies(),
  },
  ModeRevueAgeLong: {
    kind: "view",
    view: "review",
    params: reviewRoute("revue").params,
    session: reviewedSession,
    replies: reviewModeReplies([longAgeThread]),
  },
  ModeRevueTeteAvancee: {
    kind: "view",
    view: "review",
    params: reviewRoute("revue").params,
    session: reviewedSession,
    replies: {
      ...reviewModeReplies(),
      [`session pr show --name=${reviewedSession} --json`]: recordedPullRequestShow("passed", {
        approvalMerges: true,
        headSha: advancedHead,
        review: reviewModeVerdict,
      }),
      "session pr inbox --json": inboxReply(advancedInboxSessions),
    },
  },
  ReviewGitUnavailable: {
    kind: "session",
    session: reviewedSession,
    refused: [`session git --name=${reviewedSession} --json`],
    replies: reviewReplies(reviewedChanges.base, reviewedGit.branch, false),
  },
  ReviewOpen: {
    kind: "view",
    view: "review",
    params: reviewRoute("changes").params,
    session: reviewedSession,
    replies: {
      ...reviewReplies(reviewedChanges.base, reviewedGit.branch, true, [footerThread]),
      ...reviewSidebarReplies(reviewFleetRows, fleetOverview),
      "ui contributions --json": JSON.stringify(fleetBrands),
    },
  },
  Flotte: {
    kind: "view",
    view: "fleet",
    replies: {
      ...shellReplies,
      "session list --json": JSON.stringify(fleetSessionRows),
      "session overview": JSON.stringify(fleetOverview),
      "session info": JSON.stringify(fleetSessionInfos),
      "usage --range=24h --json": JSON.stringify(fleetUsage),
      "host list --json": JSON.stringify(fleetHosts),
      "schedule list --json": "[]",
      "approve list --json": JSON.stringify(fleetApprovals),
      "approve granted --json": JSON.stringify({ granted: 14 }),
      "ui contributions --json": JSON.stringify(fleetBrands),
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
    parent: "protocole-client",
    focus: "",
    mode: "salon",
    overlay: { visited: [conversationPlace] },
    events: salonTurns,
    pinned: protocolPins,
    replies: protocolReplies,
  },
  SubagentsFil: {
    kind: "subagents",
    parent: "protocole-client",
    focus: "inventaire-tui",
    mode: "fil",
    overlay: { visited: [conversationPlace] },
    events: salonTurns,
    pinned: protocolPins,
    replies: protocolReplies,
  },
  SubagentsLignee: {
    kind: "subagents",
    parent: "protocole-client",
    focus: "inventaire-tui",
    mode: "lignee",
    overlay: { visited: [conversationPlace] },
    events: salonTurns,
    pinned: protocolPins,
    replies: protocolReplies,
  },
  SessionMemoire: {
    kind: "session",
    session: "refonte-api",
    events: memoryTurns,
    replies: {
      ...sessionReplies(maquetteProfile, memorySessionRows),
      ...memoryPullRequestReplies,
      ...protocolGitReplies("refonte-api"),
      "session info": JSON.stringify([
        {
          Name: "refonte-api",
          Model: "claude-opus-5-5",
          Effort: "high",
          Project: "herrscher",
          Dir: "/w/refonte-api",
          ContextTokens: 0,
          ContextWindow: 0,
        },
      ]),
    },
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
  ...pageScreens({
    replies: { ...shellReplies, ...sessionListReplies(reviewedSessions) },
    health,
    agents: agentChoices,
    agentProfile: rinProfile,
    sessionListReplies,
    connected: notice(connectedCode),
    interfaceRejected: notice(interfaceCatalogCode),
  }),
};
