import type { MessageKey, MessageParams } from "../i18n";
import { NoticeParams } from "../protocol/constants";
import { tolerates } from "../protocol/guard";
import type * as Wire from "../protocol/types";
import { validateNotice, validateNoticeArg } from "../protocol/validators";
import { type DaemonLanguage, daemonLanguageOf } from "./daemonLanguage";
import { type SelfToolsCheck, selfToolsCheckOf } from "./mcp";
import { vendorHealthGroup } from "./vendors";
import { decodeJson, isRow, type Row, text, textList } from "./wire";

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
const notLoggedInCode = 38;
const credentialsRefusedCode = 40;
const loginMissingCodes: readonly number[] = [notLoggedInCode, credentialsRefusedCode];
const envMissingCode = 42;
const signedOutLogin = "signed_out";

export type NoticeArg = Pick<Wire.NoticeArg, "name"> & { value: string };

export type Notice = Pick<Wire.Notice, "code"> & { args: NoticeArg[] };

const providerAccesses = ["api", "local", "key"] as const;
export type ProviderAccess = (typeof providerAccesses)[number];

export interface BackendCli {
  command: string;
  version: string;
  path: string;
  install: string[];
  channel?: string;
}

export interface BackendFacts {
  maker?: string;
  access?: ProviderAccess;
  cli?: BackendCli;
  enabled?: boolean;
  signedOut?: true;
  waitingSession?: string;
  address?: string;
  keyVariable?: string;
  subscriptions?: string[];
  loginSite?: string;
}

export interface HealthCheck extends BackendFacts {
  group: HealthGroup;
  name: string;
  displayName: string;
  shortName?: string;
  threadPerAgent?: boolean;
  account: string;
  isDefault: boolean;
  state: HealthState;
  detail: Notice | null;
  remedy: Notice | null;
}

export function identityLabel(identity: { name: string; displayName: string }): string {
  return identity.displayName !== "" ? identity.displayName : identity.name;
}

export interface HealthDaemon {
  pid: number;
  version: string;
  socket: string;
  language?: DaemonLanguage;
}

export interface HealthSnapshot {
  daemon: HealthDaemon;
  checks: HealthCheck[];
  selfTools: SelfToolsCheck | null;
}

export interface DaemonFact {
  label: MessageKey;
  value: string;
}

const releasedVersion = /^v?(\d+\.\d+)\.\d+$/;

export function shortVersion(version: string): string {
  return releasedVersion.exec(version)?.[1] ?? version;
}

export function daemonFacts(daemon: HealthDaemon): DaemonFact[] {
  const facts: DaemonFact[] = [
    { label: "health.daemon.version", value: daemon.version },
    { label: "health.daemon.socket", value: daemon.socket },
  ];
  return facts.filter((fact) => fact.value !== "");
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
  if (!isRow(decoded)) {
    return null;
  }
  const args = Array.isArray(decoded.args) ? decoded.args.flatMap(textArgOf) : [];
  const notice = { ...decoded, args };
  return tolerates(validateNotice, notice) && notice.code !== undefined
    ? { code: notice.code, args }
    : null;
}

function textArgOf(arg: unknown): NoticeArg[] {
  if (!tolerates(validateNoticeArg, arg)) {
    return [];
  }
  const name = arg.name ?? "";
  if (arg.kind !== textArgKind || name === "" || typeof arg.value !== "string") {
    return [];
  }
  return [{ name, value: arg.value }];
}

function announcedOf(value: Row): Pick<HealthCheck, "shortName" | "threadPerAgent"> {
  const shortName = text(value, "short_name");
  return {
    ...(shortName === "" ? {} : { shortName }),
    ...(value.thread_per_agent === true ? { threadPerAgent: true } : {}),
  };
}

function cliOf(value: unknown): BackendCli | null {
  if (!isRow(value)) {
    return null;
  }
  const command = text(value, "command");
  const channel = text(value, "channel");
  return command === ""
    ? null
    : {
        command,
        version: text(value, "version"),
        path: text(value, "path"),
        install: textList(value, "install"),
        ...(channel === "" ? {} : { channel }),
      };
}

function backendFactsOf(value: Row): BackendFacts {
  const maker = text(value, "maker");
  const access = oneOf(text(value, "access"), providerAccesses);
  const backend = isRow(value.backend) ? value.backend : {};
  const cli = cliOf(backend.cli);
  const waitingSession = isRow(backend.waiting_session)
    ? text(backend.waiting_session, "session")
    : "";
  const address = text(backend, "address");
  const keyVariable = text(backend, "key_env");
  const subscriptions = textList(backend, "subscriptions");
  const loginSite = text(backend, "login_site");
  return {
    ...(maker === "" ? {} : { maker }),
    ...(access === null ? {} : { access }),
    ...(cli === null ? {} : { cli }),
    ...(typeof backend.enabled === "boolean" ? { enabled: backend.enabled } : {}),
    ...(text(backend, "login") === signedOutLogin ? { signedOut: true } : {}),
    ...(waitingSession === "" ? {} : { waitingSession }),
    ...(address === "" ? {} : { address }),
    ...(keyVariable === "" ? {} : { keyVariable }),
    ...(subscriptions.length === 0 ? {} : { subscriptions }),
    ...(loginSite === "" ? {} : { loginSite }),
  };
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
    ...announcedOf(value),
    ...backendFactsOf(value),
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
  maker?: string;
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
        ...(check.maker === undefined ? {} : { maker: check.maker }),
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
  const language = daemonLanguageOf(text(decoded, "language"));
  return {
    daemon: {
      pid: typeof decoded.pid === "number" ? decoded.pid : 0,
      version: text(decoded, "version"),
      socket: text(decoded, "socket"),
      ...(language === null ? {} : { language }),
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

const noticeKeys = new Map<number, MessageKey>([
  [1, "session.notice.notFound"],
  [2, "session.notice.exists"],
  [3, "agent.notice.unknown"],
  [4, "session.notice.created"],
  [5, "session.notice.closed"],
  [6, "internal.notice.unexpected"],
  [7, "setting.notice.invalid"],
  [8, "setting.notice.missing"],
  [9, "node.notice.merged"],
  [10, "compact.notice.unavailable"],
  [11, "compaction.notice.done"],
  [12, "address.notice.plaintextRefused"],
  [13, "compact.notice.timeoutInvalid"],
  [14, "compact.notice.instructionRefused"],
  [15, "compact.notice.noThread"],
  [16, "session.notice.limit"],
  [17, "home.notice.missing"],
  [18, "host.notice.noneRegistered"],
  [19, "service.notice.controlUnavailable"],
  [20, "model.notice.required"],
  [21, "cmd.notice.explicitRefused"],
  [22, "value.notice.invalid"],
  [23, "agent.notice.sharedRefused"],
  [24, "approval.notice.modeUnknown"],
  [25, "agent.notice.exists"],
  [26, "agent.notice.invalidName"],
  [27, "agent.notice.notFound"],
  [28, "home.notice.typeUnsupported"],
  [29, "entity.notice.notFound"],
  [30, "entity.notice.unknown"],
  [31, "schedule.notice.notFound"],
  [32, "channel.notice.kindUnder"],
  [33, "channel.notice.kindHome"],
  [34, "value.notice.invalidHint"],
  [35, "session.notice.closeDirty"],
  [36, "health.notice.connected"],
  [37, "health.notice.signedInAs"],
  [38, "health.notice.notLoggedIn"],
  [39, "health.notice.rateLimited"],
  [40, "health.notice.credentialsRefused"],
  [41, "health.notice.unreachable"],
  [42, "health.notice.envMissing"],
  [43, "health.notice.remedyRun"],
  [44, "health.notice.remedyEnvRestart"],
  [45, "account.notice.fallback"],
  [46, "account.notice.noQuota"],
  [47, "turn.notice.interrupted"],
  [48, "session.notice.resumeLost"],
  [49, "health.notice.repoAccessUnreadable"],
  [50, "project.notice.notFound"],
  [51, "project.notice.exists"],
  [52, "repo.notice.notInProject"],
  [53, "repo.notice.ambiguous"],
  [54, "repo.notice.notFound"],
  [55, "turn.notice.mcpSigninRequired"],
  [56, "turn.notice.mcpSigninExpired"],
  [57, "turn.notice.tokenCeiling"],
  [58, "connector.notice.signIn"],
  [59, "connector.notice.signInOauth"],
  [60, "connector.notice.signInLinkStays"],
  [61, "connector.notice.reconnect"],
  [62, "session.notice.prMerged"],
  [63, "session.notice.prClosed"],
  [64, "session.notice.prepareFailed"],
  [65, "session.notice.launchFailed"],
  [66, "selftools.notice.refused"],
  [67, "selftools.notice.ranAsked"],
  [68, "selftools.notice.ranSteward"],
  [69, "selftools.notice.ranDirect"],
  [70, "selftools.notice.failedAsked"],
  [71, "selftools.notice.failedSteward"],
  [72, "selftools.notice.failedDirect"],
  [73, "daemon.notice.envRequested"],
  [74, "connector.notice.linkUnrecorded"],
  [75, "operator.notice.ledgerUnreadable"],
  [76, "connector.notice.addRequested"],
  [77, "daemon.notice.restartResumed"],
  [78, "session.notice.banner.worktree"],
  [79, "session.notice.banner.worktreeModel"],
  [80, "session.notice.banner.shared"],
  [81, "session.notice.banner.sharedModel"],
  [82, "session.notice.banner.notGit"],
  [83, "session.notice.banner.notGitModel"],
  [84, "session.notice.mcpProfile"],
  [85, "session.notice.mcpProfile.keptNone"],
  [86, "session.notice.mcpProfile.droppedNone"],
  [87, "session.notice.mcpProfile.none"],
  [88, "session.notice.baseIgnored"],
  [89, "session.notice.baseIgnoredShared"],
  [90, "session.notice.workdirGone"],
  [91, "session.notice.banner.noRepoWorktree"],
  [92, "session.notice.banner.noRepoWorktreeModel"],
  [93, "session.notice.banner.noRepoShared"],
  [94, "session.notice.banner.noRepoSharedModel"],
  [95, "session.notice.banner.noRepoNotGit"],
  [96, "session.notice.banner.noRepoNotGitModel"],
  [97, "connector.notice.notice"],
  [98, "connector.notice.withdrawStuck"],
  [99, "operator.notice.postUndrawn"],
  [100, "memory.notice.restored"],
  [101, "skill.notice.approved"],
  [102, "skill.notice.revoked"],
  [103, "project.notice.noRepo"],
  [104, "session.notice.projectSet"],
  [105, "session.notice.accessRefused"],
  [106, "agents.notice.vendorDown"],
  [107, "agents.notice.fallbackDown"],
  [108, "health.notice.interfaceDeclaration"],
  [109, "health.notice.interfaceIcon"],
  [110, "health.notice.interfaceText"],
  [111, "health.notice.interfaceCatalog"],
  [112, "health.notice.interfaceVerb"],
  [113, "approval.notice.requestNotWaiting"],
  [114, "session.notice.choiceRefused"],
  [115, "session.notice.notCheckpointable"],
  [116, "approval.notice.pickMalformed"],
  [117, "approval.notice.pickNotOwned"],
  [118, "approve.notice.askUnauthenticated"],
  [119, "mcp.notice.headerUnauthenticated"],
  [120, "mcp.notice.headerNotYours"],
  [121, "mcp.notice.headerUnavailable"],
  [122, "mcp.notice.headerInsecure"],
  [123, "account.notice.tokenRefused"],
  [124, "account.notice.tokenExhausted"],
  [125, "notifications.fleet.hostOffline.detail"],
  [126, "notifications.fleet.quotaLow.detail"],
  [127, "notifications.fleet.skillPending.detail"],
  [128, "notifications.fleet.checksRed.detail"],
  [129, "mcp.import_tracked"],
  [130, "approval.reminder"],
  [131, "memory.ceiling"],
  [132, "memory.ceiling_limit"],
  [133, "notices.held_lost"],
  [134, "issue.task_undelivered"],
  [135, "notices.undelivered"],
  [136, "host.exists"],
  [137, "host.key_mismatch"],
  [138, "host.provision_failed"],
  [139, "host.key_store_failed"],
  [140, "host.register_failed"],
  [141, "host.key_weak"],
]);

export const knownNotices = new Map<number, KnownNotice>(
  [...noticeKeys].map(([code, key]) => [code, { key, args: NoticeParams[code] ?? [] }]),
);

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

export function loginMissing(check: Pick<HealthCheck, "signedOut" | "detail">): boolean {
  return (
    check.signedOut === true ||
    (check.detail != null && loginMissingCodes.includes(check.detail.code))
  );
}

export function missingVariable(detail: Notice | null): string | null {
  if (detail?.code !== envMissingCode) {
    return null;
  }
  return detail.args.find((arg) => arg.name === "Name")?.value ?? null;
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

function vendorCheckOf(snapshot: HealthSnapshot | null, vendor: string): HealthCheck | undefined {
  return snapshot?.checks.find(
    (candidate) => candidate.group === vendorHealthGroup && candidate.name === vendor,
  );
}

export function vendorNameOf(snapshot: HealthSnapshot | null, vendor: string): string {
  const check = vendorCheckOf(snapshot, vendor);
  return check === undefined ? vendor : identityLabel(check);
}

export function shortVendorNameOf(snapshot: HealthSnapshot | null, vendor: string): string {
  return vendorCheckOf(snapshot, vendor)?.shortName ?? vendorNameOf(snapshot, vendor);
}

export function accountInUse(
  snapshot: HealthSnapshot | null,
  { agent, account }: { agent: string; account: string },
): string {
  return account === "" ? defaultAccountOf(snapshot, agent) : account;
}

export function defaultAccountOf(snapshot: HealthSnapshot | null, vendor: string): string {
  return (
    snapshot?.checks.find(
      (check) => check.group === vendorHealthGroup && check.name === vendor && check.isDefault,
    )?.account ?? ""
  );
}
