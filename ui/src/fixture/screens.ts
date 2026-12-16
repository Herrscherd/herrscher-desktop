import { defaultAppearance } from "../model/profile";
import { type FixtureFrame, salonTurns } from "./events";
import claudeBrandMark from "./icons/claude.svg?raw";

interface FixtureScreenBase {
  replies: Record<string, string>;
  events?: Record<string, FixtureFrame[]>;
}

export type FixtureNavigation =
  | { kind: "section"; section: string }
  | { kind: "session"; session: string }
  | { kind: "view"; view: string; session?: string }
  | { kind: "subagents"; parent: string; focus: string; mode: "salon" | "fil" | "lignee" };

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

const minuteMs = 60_000;

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * minuteMs).toISOString();
}

const buildHost = {
  name: "build1",
  ssh: "deploy@build1",
  workspace: "/srv/herrscher",
  load: 2.4,
  loadat: minutesAgo(2 * 24 * 60),
  cores: 8,
  memorybytes: 68_719_476_736,
  memoryusedbytes: 32_985_348_833,
  maxsessions: 4,
  reachable: true,
  reachableat: minutesAgo(3 * 24 * 60),
  resourcesat: minutesAgo(3 * 24 * 60),
};

const profileRevision = "0".repeat(64);

const maquetteProfile = {
  version: 1,
  theme: "dark",
  appearance: defaultAppearance,
  rail: { order: [], hidden: [], icons: {} },
};

const sessionStartedAt = "2026-12-15T08:00:00Z";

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

const protocolRows = [
  sessionRow(
    "protocole-client",
    "",
    "running",
    1.42,
    "Inventaire du protocole client : lister ce que chaque client lit, puis proposer le schéma JSON neutre.",
  ),
  sessionRow(
    "inventaire-tui",
    "protocole-client",
    "running",
    0.42,
    "Lit le client TUI et liste chaque message du protocole qu'il consomme, avec le fichier et la ligne.",
  ),
  sessionRow(
    "schema-draft",
    "protocole-client",
    "running",
    0.31,
    "Propose le schéma JSON neutre à partir de l'inventaire, sans écrire de code tant que la liste n'est pas validée.",
  ),
  sessionRow(
    "revue-schema",
    "protocole-client",
    "paused",
    0.12,
    "Relis le schéma proposé et signale les champs ambigus.",
  ),
];

const subagentProvider = {
  kind: "claude",
  declaration: {
    brand: "claude.svg",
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
  icons: { "claude.svg": claudeBrandMark },
};

function subagentReplies(profile: typeof maquetteProfile): Record<string, string> {
  return {
    ...sessionReplies(profile, protocolRows),
    "ui contributions --json": JSON.stringify([subagentProvider]),
  };
}

function sessionReplies(
  profile: typeof maquetteProfile,
  rows: unknown[] = sessionRows,
): Record<string, string> {
  return {
    "ui prefs get --revision --json": JSON.stringify({
      revision: profileRevision,
      profile,
    }),
    "session list --json": JSON.stringify(rows),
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
  ReviewOpen: {
    kind: "view",
    view: "review",
    session: reviewedSession,
    replies: reviewReplies(reviewedChanges.base, reviewedGit.branch),
  },
  Flotte: {
    kind: "view",
    view: "fleet",
    replies: {
      ...shellReplies,
      "session list --json": JSON.stringify(sessionRows),
      "usage --range 24h --json": JSON.stringify(usageLimits),
      "host list --json": JSON.stringify([buildHost]),
      "schedule list --json": "[]",
      "approve list --json": "[]",
      "approve granted --json": JSON.stringify({ granted: 14 }),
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
  SubagentsSalon: {
    kind: "subagents",
    parent: "protocole-client",
    focus: "",
    mode: "salon",
    events: salonTurns,
    replies: subagentReplies(maquetteProfile),
  },
  SubagentsFil: {
    kind: "subagents",
    parent: "protocole-client",
    focus: "inventaire-tui",
    mode: "fil",
    events: salonTurns,
    replies: subagentReplies(maquetteProfile),
  },
  SubagentsLignee: {
    kind: "subagents",
    parent: "protocole-client",
    focus: "inventaire-tui",
    mode: "lignee",
    replies: subagentReplies(maquetteProfile),
  },
};
