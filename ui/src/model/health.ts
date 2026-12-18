import type { MessageKey, MessageParams, Translate } from "../i18n";
import { type SelfToolsCheck, selfToolsCheckOf } from "./mcp";
import { vendorHealthGroup, vendorLabel } from "./vendors";
import { decodeJson, isRow, text } from "./wire";

export const healthStates = ["ok", "degraded", "down", "off"] as const;
export type HealthState = (typeof healthStates)[number];

export const healthGroups = [
  "core",
  "gateways",
  vendorHealthGroup,
  "compaction",
  "memory",
  "keys",
  "interfaces",
  "forge",
  "plugins",
] as const;
export type HealthGroup = (typeof healthGroups)[number];

const pluginsGroup: HealthGroup = "plugins";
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

export interface HealthCheck {
  group: HealthGroup;
  name: string;
  displayName: string;
  account: string;
  isDefault: boolean;
  state: HealthState;
  detail: Notice | null;
  remedy: Notice | null;
}

export function identityLabel(
  identity: { name: string; displayName: string },
  translate: Translate,
): string {
  return identity.displayName !== "" ? identity.displayName : vendorLabel(identity.name, translate);
}

export interface HealthDaemon {
  pid: number;
  version: string;
  socket: string;
}

export interface HealthSnapshot {
  daemon: HealthDaemon;
  checks: HealthCheck[];
  selfTools: SelfToolsCheck | null;
}

export function oneOf<T extends string>(value: string, allowed: readonly T[]): T | null {
  return (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

export function checkReady(state: HealthState): boolean {
  return state === "ok";
}

export function parseNotice(value: string): Notice | null {
  return value === "" ? null : noticeOfRow(decodeJson(value));
}

export function noticeOfRow(decoded: unknown): Notice | null {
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

function parseCheck(value: unknown): HealthCheck | null {
  if (!isRow(value)) {
    return null;
  }
  const group = oneOf(text(value, "group"), healthGroups) ?? pluginsGroup;
  const state = oneOf(text(value, "state"), healthStates);
  const name = text(value, "name");
  if (state === null || name === "") {
    return null;
  }
  return {
    group,
    name,
    displayName: text(value, "display_name"),
    account: text(value, "account"),
    isDefault: value.default === true,
    state,
    detail: parseNotice(text(value, "detail")),
    remedy: parseNotice(text(value, "remedy")),
  };
}

export interface KindCheck {
  name: string;
  displayName: string;
  state: HealthState;
  detail: Notice | null;
  remedy: Notice | null;
}

export function kindsOfGroup(snapshot: HealthSnapshot, group: HealthGroup): KindCheck[] {
  return kindsOf(snapshot.checks.filter((check) => check.group === group));
}

function kindsOf(checks: HealthCheck[]): KindCheck[] {
  const byName = new Map<string, KindCheck>();
  for (const check of checks) {
    const current = byName.get(check.name);
    if (current === undefined || (!checkReady(current.state) && checkReady(check.state))) {
      byName.set(check.name, {
        name: check.name,
        displayName: check.displayName,
        state: check.state,
        detail: check.detail,
        remedy: check.remedy,
      });
    }
  }
  return [...byName.values()];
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
      version: text(decoded, "version"),
      socket: text(decoded, "socket"),
    },
    checks,
    selfTools: selfToolsCheckOf(decoded.checks),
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
  [106, { key: "agents.notice.vendorDown", args: ["Vendor", "Model"] }],
  [107, { key: "agents.notice.fallbackDown", args: ["Vendor", "FallbackVendor"] }],
  [108, { key: "health.notice.interfaceDeclaration", args: [] }],
  [109, { key: "health.notice.interfaceIcon", args: [] }],
  [110, { key: "health.notice.interfaceText", args: [] }],
  [111, { key: "health.notice.interfaceCatalog", args: [] }],
  [112, { key: "health.notice.interfaceVerb", args: [] }],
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
  ok: { key: "health.state.ok", tone: "ok" },
  degraded: { key: "health.state.degraded", tone: "warn" },
  down: { key: "health.state.down", tone: "err" },
  off: { key: "health.state.off", tone: "idle" },
};

export function stateLook(state: HealthState): StateLook {
  return stateLooks[state];
}

export function stateChipTone(tone: StateTone): "neutral" | "ok" | "warn" | "err" {
  return tone === "idle" ? "neutral" : tone;
}

export const healthGroupLooks = {
  core: "health.group.core",
  gateways: "health.group.gateways",
  [vendorHealthGroup]: "health.group.backends",
  compaction: "health.group.compaction",
  memory: "health.group.memory",
  keys: "health.group.keys",
  plugins: "health.group.plugins",
  interfaces: "health.group.interfaces",
  forge: "health.group.forge",
} as const satisfies Record<HealthGroup, MessageKey>;

export interface GroupChecks {
  group: HealthGroup;
  checks: HealthCheck[];
}

export function checksByGroup(snapshot: HealthSnapshot): GroupChecks[] {
  return healthGroups.flatMap((group) => {
    const checks = snapshot.checks.filter((check) => check.group === group);
    return checks.length === 0 ? [] : [{ group, checks }];
  });
}

export type Verdict = "healthy" | "degraded";

const attentionStates: readonly HealthState[] = ["degraded", "down"];

export function snapshotVerdict(snapshot: HealthSnapshot): Verdict {
  return snapshot.checks.some((check) => attentionStates.includes(check.state))
    ? "degraded"
    : "healthy";
}

export interface VerdictLook {
  key: MessageKey;
  tone: "ok" | "warn";
}

const verdictLooks: Record<Verdict, VerdictLook> = {
  healthy: { key: "health.verdict.healthy", tone: "ok" },
  degraded: { key: "health.verdict.degraded", tone: "warn" },
};

export function verdictLook(verdict: Verdict): VerdictLook {
  return verdictLooks[verdict];
}

export function defaultAccountOf(snapshot: HealthSnapshot | null, vendor: string): string {
  return (
    snapshot?.checks.find(
      (check) => check.group === vendorHealthGroup && check.name === vendor && check.isDefault,
    )?.account ?? ""
  );
}
