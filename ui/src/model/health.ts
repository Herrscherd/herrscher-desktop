import type { MessageKey, MessageParams } from "../i18n";
import { decodeJson, isRow, positiveNumber, text } from "./wire";

export const healthStates = ["ok", "degraded", "down", "off"] as const;
export type HealthState = (typeof healthStates)[number];

export const healthGroups = [
  "core",
  "gateways",
  "backends",
  "compaction",
  "memory",
  "keys",
  "forge",
] as const;
export type HealthGroup = (typeof healthGroups)[number];

const textArgKind = 1;
const remedyRunCode = 43;

export interface NoticeArg {
  name: string;
  value: string;
}

export interface Notice {
  code: number;
  args: NoticeArg[];
}

export interface ForgeQuota {
  remaining: number;
  reset: string;
}

export interface ForgeState {
  login: string;
  repo: string;
  quota: ForgeQuota | null;
}

export interface HealthCheck {
  group: HealthGroup;
  name: string;
  account: string;
  isDefault: boolean;
  state: HealthState;
  latencyNs: number;
  detail: Notice | null;
  remedy: Notice | null;
  forge: ForgeState | null;
}

export interface HealthDaemon {
  pid: number;
  started: string;
  version: string;
  socket: string;
}

export interface HealthSnapshot {
  daemon: HealthDaemon;
  probedAt: string;
  checks: HealthCheck[];
}

function oneOf<T extends string>(value: string, allowed: readonly T[]): T | null {
  return (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

export function parseNotice(value: string): Notice | null {
  if (value === "") {
    return null;
  }
  const decoded = decodeJson(value);
  if (!isRow(decoded) || typeof decoded.code !== "number" || !Number.isInteger(decoded.code)) {
    return null;
  }
  const args: NoticeArg[] = [];
  for (const arg of Array.isArray(decoded.args) ? decoded.args : []) {
    if (!isRow(arg) || arg.kind !== textArgKind) {
      continue;
    }
    const name = text(arg, "name");
    if (name !== "" && typeof arg.value === "string") {
      args.push({ name, value: arg.value });
    }
  }
  return { code: decoded.code, args };
}

function parseQuota(value: unknown): ForgeQuota | null {
  if (!isRow(value) || typeof value.remaining !== "number" || !Number.isFinite(value.remaining)) {
    return null;
  }
  return { remaining: value.remaining, reset: text(value, "reset") };
}

function parseForge(value: unknown): ForgeState | null {
  if (!isRow(value)) {
    return null;
  }
  return {
    login: text(value, "login"),
    repo: text(value, "repo"),
    quota: parseQuota(value.quota),
  };
}

function parseCheck(value: unknown): HealthCheck | null {
  if (!isRow(value)) {
    return null;
  }
  const group = oneOf(text(value, "group"), healthGroups);
  const state = oneOf(text(value, "state"), healthStates);
  const name = text(value, "name");
  if (group === null || state === null || name === "") {
    return null;
  }
  return {
    group,
    name,
    account: text(value, "account"),
    isDefault: value.default === true,
    state,
    latencyNs: positiveNumber(value, "latency_ns"),
    detail: parseNotice(text(value, "detail")),
    remedy: parseNotice(text(value, "remedy")),
    forge: parseForge(value.forge),
  };
}

export function parseHealth(json: string): HealthSnapshot | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded.checks)) {
    return null;
  }
  const checks: HealthCheck[] = [];
  for (const row of decoded.checks) {
    const check = parseCheck(row);
    if (check !== null) {
      checks.push(check);
    }
  }
  return {
    daemon: {
      pid: typeof decoded.pid === "number" ? decoded.pid : 0,
      started: text(decoded, "started"),
      version: text(decoded, "version"),
      socket: text(decoded, "socket"),
    },
    probedAt: text(decoded, "probed_at"),
    checks,
  };
}

export interface NoticeLook {
  key: MessageKey;
  params: MessageParams;
}

interface KnownNotice {
  key: MessageKey;
  args: readonly string[];
}

const knownNotices = new Map<number, KnownNotice>([
  [36, { key: "health.notice.connected", args: [] }],
  [37, { key: "health.notice.signedInAs", args: ["Name"] }],
  [38, { key: "health.notice.notLoggedIn", args: [] }],
  [39, { key: "health.notice.rateLimited", args: [] }],
  [40, { key: "health.notice.credentialsRefused", args: [] }],
  [41, { key: "health.notice.unreachable", args: ["Reason"] }],
  [42, { key: "health.notice.envMissing", args: ["Name"] }],
  [43, { key: "health.notice.remedyRun", args: [] }],
  [44, { key: "health.notice.remedyEnvRestart", args: ["Name"] }],
]);

export function noticeLook(notice: Notice): NoticeLook {
  const known = knownNotices.get(notice.code);
  const params: MessageParams = {};
  for (const argName of known?.args ?? []) {
    const arg = notice.args.find((candidate) => candidate.name === argName);
    if (arg === undefined) {
      return unknownNoticeLook(notice.code);
    }
    params[argName.toLowerCase()] = arg.value;
  }
  if (known === undefined) {
    return unknownNoticeLook(notice.code);
  }
  return { key: known.key, params };
}

function unknownNoticeLook(code: number): NoticeLook {
  return { key: "health.notice.unknown", params: { code } };
}

export function remedyCommand(remedy: Notice): string | null {
  if (remedy.code !== remedyRunCode) {
    return null;
  }
  return remedy.args.find((arg) => arg.name === "Command")?.value ?? null;
}

export type StateTone = "ok" | "warn" | "err" | "idle";

export interface StateLook {
  key: MessageKey;
  tone: StateTone;
}

const stateLooks: Record<HealthState, StateLook> = {
  ok: { key: "firstRun.state.ok", tone: "ok" },
  degraded: { key: "firstRun.state.degraded", tone: "warn" },
  down: { key: "firstRun.state.down", tone: "err" },
  off: { key: "firstRun.state.off", tone: "idle" },
};

export function stateLook(state: HealthState): StateLook {
  return stateLooks[state];
}
