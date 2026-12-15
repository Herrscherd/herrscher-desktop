import { defaultAppearance } from "../model/profile";

export interface FixtureScreen {
  section: string;
  replies: Record<string, string>;
  view?: string;
  session?: string;
}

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

const reviewSession = "demo";

const reviewSessions = [
  {
    name: reviewSession,
    agent: "claude",
    project: "herrscher",
    status: "running",
    worktree: "",
    host: "",
    branch: "fix/review-narrow-layout",
    account: "",
    gateways: [],
    task: "",
    parent: "",
    usage: null,
  },
];

const reviewChanges = {
  base: "master",
  head: "3f2a9c1d7e4b8a60",
  files: [
    {
      path: "ui/src/features/ReviewView.svelte",
      oldPath: null,
      status: "modified",
      binary: false,
      added: 4,
      removed: 1,
      patch:
        "@@ -10,3 +10,6 @@ export function fileLabel\n const name = 1;\n-const old = 2;\n+const next = 2;\n+const more = 3;\n const last = 4;",
      truncated: false,
    },
    {
      path: "ui/src/model/layout.ts",
      oldPath: null,
      status: "added",
      binary: false,
      added: 2,
      removed: 0,
      patch: "@@ -0,0 +1,2 @@\n+export const narrow = 640;\n+export const wide = 1100;",
      truncated: false,
    },
  ],
  totals: { files: 2, added: 6, removed: 1 },
  truncated: false,
};

const reviewThreads = [
  {
    id: "thread-1",
    path: "ui/src/features/ReviewView.svelte",
    line: 12,
    resolved: false,
    comments: [
      {
        author: "relecteur",
        body: "Le nom de cette variable n'est plus utilisé.",
        createdAt: "2020-01-01T00:00:00Z",
      },
      {
        author: "auteur",
        body: "Bien vu, je la supprime dans le prochain commit.",
        createdAt: "2020-01-02T09:00:00Z",
      },
      {
        author: "relecteur",
        body: "Et la constante `old` ? Elle semble aussi morte après ce changement.",
        createdAt: "2020-01-03T14:30:00Z",
      },
      {
        author: "auteur",
        body: "Oui, les deux sont supprimées. Le reste du patch ne change pas.",
        createdAt: "2020-01-04T08:15:00Z",
      },
      {
        author: "relecteur",
        body: "Parfait, je relance la revue sur ce fichier.",
        createdAt: "2020-01-05T16:45:00Z",
      },
    ],
  },
];

function reviewReplies(theme: string): Record<string, string> {
  return {
    "ui prefs get --revision --json": JSON.stringify({
      revision: profileRevision,
      profile: { ...maquetteProfile, theme },
    }),
    "session list --json": JSON.stringify(reviewSessions),
    "session changes --name=demo --json": JSON.stringify(reviewChanges),
    "session pr comments --name=demo --json": JSON.stringify(reviewThreads),
    "session pr show --name=demo --json": JSON.stringify({ recorded: false }),
  };
}

export const fixtureScreens: Record<string, FixtureScreen> = {
  ReglagesProviders: {
    section: "providers",
    replies: {
      "ui prefs get --revision --json": JSON.stringify({
        revision: profileRevision,
        profile: maquetteProfile,
      }),
      "session list --json": "[]",
      "config get --key=accounts.fallback": "true",
      "health --json": JSON.stringify(health),
      "usage --json": JSON.stringify(usageLimits),
      "models list --json": JSON.stringify(modelList),
    },
  },
  Revue: {
    section: "",
    view: "review",
    session: reviewSession,
    replies: reviewReplies("dark"),
  },
  RevueClair: {
    section: "",
    view: "review",
    session: reviewSession,
    replies: reviewReplies("light"),
  },
};
