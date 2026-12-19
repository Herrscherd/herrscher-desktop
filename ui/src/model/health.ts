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

export const knownNotices = new Map<number, KnownNotice>([
  [1, { key: "session.notice.notFound", args: ["Name"] }],
  [2, { key: "session.notice.exists", args: ["Name"] }],
  [3, { key: "agent.notice.unknown", args: ["Name"] }],
  [4, { key: "session.notice.created", args: ["Name"] }],
  [5, { key: "session.notice.closed", args: ["Name"] }],
  [6, { key: "internal.notice.unexpected", args: ["Detail"] }],
  [7, { key: "setting.notice.invalid", args: ["Setting", "Value"] }],
  [8, { key: "setting.notice.missing", args: ["Settings"] }],
  [9, { key: "node.notice.merged", args: [] }],
  [10, { key: "compact.notice.unavailable", args: ["Reason"] }],
  [11, { key: "compaction.notice.done", args: [] }],
  [12, { key: "address.notice.plaintextRefused", args: ["Address"] }],
  [13, { key: "compact.notice.timeoutInvalid", args: [] }],
  [14, { key: "compact.notice.instructionRefused", args: [] }],
  [15, { key: "compact.notice.noThread", args: [] }],
  [16, { key: "session.notice.limit", args: ["Count"] }],
  [17, { key: "home.notice.missing", args: [] }],
  [18, { key: "host.notice.noneRegistered", args: [] }],
  [19, { key: "service.notice.controlUnavailable", args: [] }],
  [20, { key: "model.notice.required", args: [] }],
  [21, { key: "cmd.notice.explicitRefused", args: [] }],
  [22, { key: "value.notice.invalid", args: ["Field", "Value"] }],
  [23, { key: "agent.notice.sharedRefused", args: ["Agent"] }],
  [24, { key: "approval.notice.modeUnknown", args: ["Mode", "Modes"] }],
  [25, { key: "agent.notice.exists", args: ["Name"] }],
  [26, { key: "agent.notice.invalidName", args: ["Name"] }],
  [27, { key: "agent.notice.notFound", args: ["Name"] }],
  [28, { key: "home.notice.typeUnsupported", args: ["Type"] }],
  [29, { key: "entity.notice.notFound", args: ["Kind", "Name"] }],
  [30, { key: "entity.notice.unknown", args: ["Kind", "Name"] }],
  [31, { key: "schedule.notice.notFound", args: ["Name"] }],
  [32, { key: "channel.notice.kindUnder", args: ["Channel", "Kind", "Kinds"] }],
  [33, { key: "channel.notice.kindHome", args: ["Channel", "Kind", "Kinds"] }],
  [34, { key: "value.notice.invalidHint", args: ["Field", "Hint", "Value"] }],
  [35, { key: "session.notice.closeDirty", args: ["Name"] }],
  [36, { key: "health.notice.connected", args: [] }],
  [37, { key: "health.notice.signedInAs", args: ["Name"] }],
  [38, { key: "health.notice.notLoggedIn", args: [] }],
  [39, { key: "health.notice.rateLimited", args: [] }],
  [40, { key: "health.notice.credentialsRefused", args: [] }],
  [41, { key: "health.notice.unreachable", args: ["Reason"] }],
  [42, { key: "health.notice.envMissing", args: ["Name"] }],
  [43, { key: "health.notice.remedyRun", args: ["Command"] }],
  [44, { key: "health.notice.remedyEnvRestart", args: ["Name"] }],
  [45, { key: "account.notice.fallback", args: ["From", "To"] }],
  [46, { key: "account.notice.noQuota", args: ["Account", "Backend"] }],
  [47, { key: "turn.notice.interrupted", args: [] }],
  [48, { key: "session.notice.resumeLost", args: [] }],
  [49, { key: "health.notice.repoAccessUnreadable", args: ["Reason", "Repo"] }],
  [50, { key: "project.notice.notFound", args: ["Name"] }],
  [51, { key: "project.notice.exists", args: ["Name"] }],
  [52, { key: "repo.notice.notInProject", args: ["Project", "Repo"] }],
  [53, { key: "repo.notice.ambiguous", args: ["Project", "Repos"] }],
  [54, { key: "repo.notice.notFound", args: ["Name"] }],
  [55, { key: "turn.notice.mcpSigninRequired", args: ["Command", "Name"] }],
  [56, { key: "turn.notice.mcpSigninExpired", args: ["Names"] }],
  [57, { key: "turn.notice.tokenCeiling", args: ["Margin", "Spent"] }],
  [58, { key: "connector.notice.signIn", args: ["Family", "Instance", "Kind", "Link"] }],
  [59, { key: "connector.notice.signInOauth", args: ["Family", "Instance", "Kind", "Link"] }],
  [60, { key: "connector.notice.signInLinkStays", args: ["Family", "Instance"] }],
  [61, { key: "connector.notice.reconnect", args: ["Family", "Instance", "Kind"] }],
  [62, { key: "session.notice.prMerged", args: ["Name", "Number"] }],
  [63, { key: "session.notice.prClosed", args: ["Name", "Number"] }],
  [64, { key: "session.notice.prepareFailed", args: ["Detail", "Name"] }],
  [65, { key: "session.notice.launchFailed", args: ["Detail", "Name"] }],
  [66, { key: "selftools.notice.refused", args: ["Detail", "Subject"] }],
  [67, { key: "selftools.notice.ranAsked", args: ["Subject"] }],
  [68, { key: "selftools.notice.ranSteward", args: ["Subject"] }],
  [69, { key: "selftools.notice.ranDirect", args: ["Subject"] }],
  [70, { key: "selftools.notice.failedAsked", args: ["Detail", "Subject"] }],
  [71, { key: "selftools.notice.failedSteward", args: ["Detail", "Subject"] }],
  [72, { key: "selftools.notice.failedDirect", args: ["Detail", "Subject"] }],
  [73, { key: "daemon.notice.envRequested", args: ["Key", "Reason"] }],
  [74, { key: "connector.notice.linkUnrecorded", args: [] }],
  [75, { key: "operator.notice.ledgerUnreadable", args: ["Family"] }],
  [76, { key: "connector.notice.addRequested", args: ["Command", "Family", "Instance", "Kind"] }],
  [77, { key: "daemon.notice.restartResumed", args: [] }],
  [
    78,
    {
      key: "session.notice.banner.worktree",
      args: ["Branch", "Command", "Name", "Path", "Project", "Repo"],
    },
  ],
  [
    79,
    {
      key: "session.notice.banner.worktreeModel",
      args: ["Branch", "Command", "Model", "Name", "Path", "Project", "Repo"],
    },
  ],
  [80, { key: "session.notice.banner.shared", args: ["Command", "Name", "Project", "Repo"] }],
  [
    81,
    {
      key: "session.notice.banner.sharedModel",
      args: ["Command", "Model", "Name", "Project", "Repo"],
    },
  ],
  [82, { key: "session.notice.banner.notGit", args: ["Command", "Name", "Project", "Repo"] }],
  [
    83,
    {
      key: "session.notice.banner.notGitModel",
      args: ["Command", "Model", "Name", "Project", "Repo"],
    },
  ],
  [84, { key: "session.notice.mcpProfile", args: ["Dropped", "Kept", "Role"] }],
  [85, { key: "session.notice.mcpProfile.keptNone", args: ["Dropped", "Role"] }],
  [86, { key: "session.notice.mcpProfile.droppedNone", args: ["Kept", "Role"] }],
  [87, { key: "session.notice.mcpProfile.none", args: ["Role"] }],
  [88, { key: "session.notice.baseIgnored", args: ["Ref"] }],
  [89, { key: "session.notice.baseIgnoredShared", args: ["Ref"] }],
  [90, { key: "session.notice.workdirGone", args: ["Detail", "Name"] }],
  [
    91,
    { key: "session.notice.banner.noRepoWorktree", args: ["Branch", "Command", "Name", "Path"] },
  ],
  [
    92,
    {
      key: "session.notice.banner.noRepoWorktreeModel",
      args: ["Branch", "Command", "Model", "Name", "Path"],
    },
  ],
  [93, { key: "session.notice.banner.noRepoShared", args: ["Command", "Name"] }],
  [94, { key: "session.notice.banner.noRepoSharedModel", args: ["Command", "Model", "Name"] }],
  [95, { key: "session.notice.banner.noRepoNotGit", args: ["Command", "Name"] }],
  [96, { key: "session.notice.banner.noRepoNotGitModel", args: ["Command", "Model", "Name"] }],
  [97, { key: "connector.notice.notice", args: ["Text"] }],
  [98, { key: "connector.notice.withdrawStuck", args: ["Family", "Instance"] }],
  [99, { key: "operator.notice.postUndrawn", args: ["Family"] }],
  [100, { key: "memory.notice.restored", args: ["Key"] }],
  [101, { key: "skill.notice.approved", args: ["Key"] }],
  [102, { key: "skill.notice.revoked", args: ["Key"] }],
  [103, { key: "project.notice.noRepo", args: ["Name"] }],
  [104, { key: "session.notice.projectSet", args: ["Name", "Project"] }],
  [105, { key: "session.notice.accessRefused", args: ["Reason"] }],
  [106, { key: "agents.notice.vendorDown", args: ["Model", "Vendor"] }],
  [107, { key: "agents.notice.fallbackDown", args: ["FallbackVendor", "Vendor"] }],
  [108, { key: "health.notice.interfaceDeclaration", args: [] }],
  [109, { key: "health.notice.interfaceIcon", args: [] }],
  [110, { key: "health.notice.interfaceText", args: [] }],
  [111, { key: "health.notice.interfaceCatalog", args: [] }],
  [112, { key: "health.notice.interfaceVerb", args: [] }],
  [113, { key: "approval.notice.requestNotWaiting", args: ["Request"] }],
  [114, { key: "session.notice.choiceRefused", args: ["Name"] }],
  [115, { key: "session.notice.notCheckpointable", args: ["Name"] }],
  [116, { key: "approval.notice.pickMalformed", args: ["Name"] }],
  [117, { key: "approval.notice.pickNotOwned", args: ["Name"] }],
  [118, { key: "approve.notice.askUnauthenticated", args: ["Name"] }],
  [119, { key: "mcp.notice.headerUnauthenticated", args: ["Name"] }],
  [120, { key: "mcp.notice.headerNotYours", args: ["Name"] }],
  [121, { key: "mcp.notice.headerUnavailable", args: ["Name"] }],
  [122, { key: "mcp.notice.headerInsecure", args: ["Name"] }],
  [123, { key: "account.notice.tokenRefused", args: ["Command", "Name"] }],
  [124, { key: "account.notice.tokenExhausted", args: ["Name"] }],
  [125, { key: "notifications.fleet.hostOffline.detail", args: ["Host"] }],
  [126, { key: "notifications.fleet.quotaLow.detail", args: ["Account", "Backend", "Percent"] }],
  [127, { key: "notifications.fleet.skillPending.detail", args: ["Key"] }],
  [128, { key: "notifications.fleet.checksRed.detail", args: ["Name", "Number"] }],
  [129, { key: "mcp.import_tracked", args: ["From"] }],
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
