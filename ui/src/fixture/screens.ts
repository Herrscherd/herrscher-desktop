import { colorPresets } from "../model/agentFields";
import type { FixtureOverlay } from "../model/fixtureOverlay";
import { defaultAppearance } from "../model/profile";

interface FixtureScreenBase {
  replies: Record<string, string>;
  overlay?: FixtureOverlay;
}

export type FixtureNavigation =
  | { kind: "section"; section: string }
  | { kind: "session"; session: string }
  | { kind: "view"; view: string };

export type FixtureScreen = FixtureScreenBase & FixtureNavigation;

interface NoticeArg {
  kind: 1;
  name: string;
  value: string;
}

const connectedCode = 36;
const notLoggedInCode = 38;
const remedyRunCode = 43;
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
  default: boolean;
  state: "ok" | "degraded" | "down" | "off";
  detail: string;
  remedy: string;
}

function backend(
  name: string,
  account: string,
  state: CheckRow["state"],
  detail: string,
  remedy = noDetail,
  isDefault = false,
): CheckRow {
  return { group: "backends", name, account, default: isDefault, state, detail, remedy };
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

function usage(account: string, plan: string, usedPercent: number) {
  return {
    vendor: "claude",
    account,
    plan,
    status: "ready",
    limits: [{ window: "weekly", scope: "", usedPercent, resetsAt: unsetInstant }],
  };
}

const usageLimits = {
  limits: [usage("Personnel", "Claude Max 20x", 62), usage("VSK Studio", "Claude Team", 18)],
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
  rail: { order: [], hidden: [], icons: {} },
};

const sessionStartedAt = "2026-12-15T08:00:00Z";
const minuteMs = 60_000;

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * minuteMs).toISOString();
}

function sessionRow(
  name: string,
  parent: string,
  status: string,
  cost: number,
  brief: string,
  previousAgents: unknown[] = [],
) {
  return {
    id: name,
    incarnation: "i1",
    name,
    agent: "claude",
    project: "herrscher",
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

const sessionRows = [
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
      { name: "sans-date", status: "open", ended_at: null, duration_ms: 0, cost: 0 },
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

function sessionReplies(profile: typeof maquetteProfile): Record<string, string> {
  return {
    "ui prefs get --revision --json": JSON.stringify({
      revision: profileRevision,
      profile,
    }),
    "session list --json": JSON.stringify(sessionRows),
    "config get --key=accounts.fallback": "true",
    "health --json": JSON.stringify(health),
    "usage --json": JSON.stringify(usageLimits),
    "models list --json": JSON.stringify(modelList),
  };
}

const shellReplies = {
  "ui prefs get --revision --json": JSON.stringify({
    revision: profileRevision,
    profile: maquetteProfile,
  }),
  "config get --key=accounts.fallback": "true",
  "health --json": JSON.stringify(health),
  "usage --json": JSON.stringify(usageLimits),
  "models list --json": JSON.stringify(modelList),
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

const reviewedSession = "revue-desk";

const reviewedSessions = [
  {
    name: reviewedSession,
    agent: "claude",
    project: "herrscher",
    status: "running",
    worktree: "",
    host: "",
    branch: "session/revue-desk",
    account: "Personnel",
    gateways: [],
    task: "Annuler un fichier depuis la revue",
    parent: "",
    usage: null,
  },
];

const discardedPatch = [
  "diff --git a/src/app.txt b/src/app.txt",
  "index 3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d..0a1b2c3d4e5f60718293a4b5c6d7e8f901234567 100644",
  "--- a/src/app.txt",
  "+++ b/src/app.txt",
  "@@ -1,2 +1,2 @@",
  " one",
  "-two",
  "+changed",
  "",
].join("\n");

const reviewedChanges = {
  base: "main",
  head: "session/revue-desk",
  files: [
    {
      path: "src/app.txt",
      oldPath: null,
      status: "modified",
      binary: false,
      added: 1,
      removed: 1,
      patch: discardedPatch,
      truncated: false,
      fingerprint: "0a1b2c3d4e5f60718293a4b5c6d7e8f901234567",
    },
  ],
  totals: { files: 1, added: 1, removed: 1 },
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

const followedSessionReplies = {
  ...sessionReplies(maquetteProfile),
  "session list --json": JSON.stringify([followedSession]),
};

const branchChoices = {
  project: "herrscher",
  current: "master",
  default: "master",
  checkedOut: ["master", "feat/protocol-schema"],
};

const [rose, amber, teal, fuchsia] = colorPresets;

const agentChoices = [
  { name: "Companion", tags: [], backend: "claude", color: rose },
  { name: "Rin", tags: [], backend: "claude", color: fuchsia },
  { name: "Neublox", tags: [], backend: "codex", color: teal },
  { name: "Pixel", tags: [], backend: "claude", color: amber },
  { name: "Veille", tags: [], backend: "claude", color: rose },
];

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

function reviewReplies(base: string, branch: string, gitAvailable = true): Record<string, string> {
  return {
    ...shellReplies,
    "session list --json": JSON.stringify(reviewedSessions),
    [`session changes --name=${reviewedSession} --json`]: JSON.stringify({
      ...reviewedChanges,
      base,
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
    [`session pr show --name=${reviewedSession} --json`]: JSON.stringify({ recorded: false }),
    [`session pr comments --name=${reviewedSession} --json`]: "[]",
    "approve list --json": "[]",
    "host list --json": "[]",
    "schedule list --json": "[]",
  };
}

export const fixtureScreens: Record<string, FixtureScreen> = {
  SessionSuivre: {
    kind: "session",
    session: "inventaire-protocole",
    overlay: { follow: true },
    replies: followedSessionReplies,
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
    overlay: { newSession: true, branch: true },
    replies: {
      ...followedSessionReplies,
      "worktree branches --project=herrscher --json": JSON.stringify(branchChoices),
    },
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
      "session list --json": "[]",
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
      "usage --range=24h": JSON.stringify({ spend: { cost: 6.42, unpriced: [] } }),
      "usage --range=month": JSON.stringify(executionMonthSpend),
      "session list --json": JSON.stringify([
        { ...reviewedSessions[0], name: "herrscher", project: "herrscher", task: "" },
      ]),
    },
  },
  ReviewDiscard: {
    kind: "section",
    section: "sessions",
    replies: reviewReplies(reviewedChanges.base, reviewedGit.branch),
  },
  ReviewLongBranch: {
    kind: "session",
    session: reviewedSession,
    replies: reviewReplies(longReviewedBase, longReviewedBranch),
  },
  ReviewGitUnavailable: {
    kind: "session",
    session: reviewedSession,
    replies: reviewReplies(reviewedChanges.base, reviewedGit.branch, false),
  },
  Flotte: {
    kind: "view",
    view: "fleet",
    replies: {
      ...shellReplies,
      "session list --json": JSON.stringify(sessionRows),
      "usage --range 24h --json": JSON.stringify(usageLimits),
      "host list --json": "[]",
      "schedule list --json": "[]",
      "approve list --json": "[]",
    },
  },
  SessionSousAgents: {
    kind: "session",
    session: "refonte-api",
    replies: sessionReplies(maquetteProfile),
  },
  SessionSousAgentDetail: {
    kind: "session",
    session: "schema-draft",
    replies: sessionReplies(maquetteProfile),
  },
  SessionSousAgentsClair: {
    kind: "session",
    session: "refonte-api",
    replies: sessionReplies({ ...maquetteProfile, theme: "light" }),
  },
};
