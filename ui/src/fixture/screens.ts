import { defaultAppearance } from "../model/profile";

interface SettingsFixture {
  section: string;
  replies: Record<string, string>;
}

interface NativeViewFixture {
  view: string;
  replies: Record<string, string>;
}

export type FixtureScreen = SettingsFixture | NativeViewFixture;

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

const buildHost = {
  name: "build1",
  ssh: "deploy@build1",
  workspace: "/srv/herrscher",
  load: 2.4,
  loadat: "2026-12-15T08:00:00Z",
  cores: 8,
  memorybytes: 34_359_738_368,
  memoryusedbytes: 16_492_674_416,
  maxsessions: 4,
  reachable: true,
  reachableat: "2026-12-15T08:00:00Z",
};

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
  Flotte: {
    view: "fleet",
    replies: {
      "health --json": JSON.stringify(health),
      "session list --json": "[]",
      "session overview": "[]",
      "session info": "[]",
      "approve list --json": "[]",
      "approve granted --json": JSON.stringify({ granted: 14 }),
      "host list --json": JSON.stringify([buildHost]),
      "schedule list --json": "[]",
      "project list --json": "[]",
      "usage --range 24h --json": JSON.stringify(usageLimits),
    },
  },
};
