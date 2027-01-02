import type { Failure } from "../daemon";
import type { Language, MessageKey } from "../i18n";
import { usage } from "../verbs/families";
import { brandInitial } from "./agents";
import type { KeyStore } from "./connections";
import { formatDateTime } from "./format";
import {
  type BackendFacts,
  type HealthCheck,
  type HealthSnapshot,
  type HealthState,
  type Notice,
  oneOf,
} from "./health";
import { itemsOf, type Listing, type Reading } from "./listing";
import type { CatalogModel } from "./models";
import type { AccountSpend, DailySpend } from "./spend";
import { vendorHealthGroup } from "./vendors";
import { decodeJson, instant, isRow, type Row, text, textList } from "./wire";

export const limitWindows = ["five-hour", "weekly", "monthly"] as const;
export type LimitWindowName = (typeof limitWindows)[number];

export const limitStatuses = ["ready", "unavailable", "failed"] as const;
export type LimitsStatusName = (typeof limitStatuses)[number];

const unsetInstantPrefix = "0001-01-01T";

export interface LimitRow {
  window: LimitWindowName;
  scope: string;
  usedPercent: number;
  resetsAt: string;
}

const authModes = ["subscription", "key"] as const;
export type AuthMode = (typeof authModes)[number];

export const accountConnections = ["connected", "disconnected", "unknown"] as const;
export type AccountConnection = (typeof accountConnections)[number];

export interface AccountFacts {
  authMode?: AuthMode;
  seat?: string;
  label?: string;
  issuer?: string;
  renewedAt?: number;
  projects?: string[];
}

export interface AccountIdentity {
  login?: string;
  keyHint?: string;
  keyStore?: KeyStore;
}

export interface AccountLimits extends AccountFacts, AccountIdentity {
  vendor: string;
  account: string;
  plan: string;
  status: LimitsStatusName;
  limits: LimitRow[];
  projectCount: number;
  connection?: AccountConnection;
}

export function parseUsageLimits(json: string): AccountLimits[] | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded.limits)) {
    return null;
  }
  const accounts: AccountLimits[] = [];
  for (const value of decoded.limits) {
    const account = parseAccountLimits(value);
    if (account === null) {
      return null;
    }
    accounts.push(account);
  }
  return accounts;
}

function parseAccountLimits(value: unknown): AccountLimits | null {
  if (!isRow(value)) {
    return null;
  }
  const vendor = text(value, "vendor");
  const status = oneOf(text(value, "status"), limitStatuses);
  if (vendor === "" || status === null) {
    return null;
  }
  return {
    vendor,
    account: text(value, "account"),
    status,
    ...accountUsageOf(value),
  };
}

export function accountUsageOf(
  row: Row,
): AccountFacts & Pick<AccountLimits, "plan" | "limits" | "projectCount"> {
  return {
    plan: text(row, "plan"),
    limits: parseLimitRows(row.limits),
    projectCount: parseProjectCount(row.projectCount),
    ...accountFactsOf(row),
  };
}

const accountFills = ["var(--tx)", "var(--title)", "var(--mu)"] as const;

export type AccountFill = (typeof accountFills)[number];

export function accountFillAt(index: number): AccountFill {
  return accountFills[index % accountFills.length] ?? accountFills[0];
}

export function accountInitialOf(entry: Pick<AccountLimits, "account" | "login">): string {
  return brandInitial(entry.login ?? entry.account);
}

export function accountTitleOf(entry: Pick<AccountLimits, "account" | "label">): string {
  return entry.label ?? entry.account;
}

export function accountTitle(
  accounts: readonly AccountLimits[],
  vendor: string,
  account: string,
): string {
  const entry = accounts.find((known) => known.vendor === vendor && known.account === account);
  return entry === undefined ? account : accountTitleOf(entry);
}

function accountFactsOf(row: Row): AccountFacts {
  const authMode = oneOf(text(row, "authMode"), authModes);
  const seat = text(row, "seat");
  const label = text(row, "label");
  const issuer = text(row, "issuer");
  const renewedAt = instant(row, "renewedAt");
  const projects = textList(row, "projects");
  return {
    ...(authMode === null ? {} : { authMode }),
    ...(seat === "" ? {} : { seat }),
    ...(label === "" ? {} : { label }),
    ...(issuer === "" ? {} : { issuer }),
    ...(renewedAt === null ? {} : { renewedAt }),
    ...(projects.length === 0 ? {} : { projects }),
  };
}

function parseProjectCount(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : 0;
}

function parseLimitRows(value: unknown): LimitRow[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const rows: LimitRow[] = [];
  for (const item of value) {
    const row = parseLimitRow(item);
    if (row !== null) {
      rows.push(row);
    }
  }
  return rows;
}

function parseLimitRow(value: unknown): LimitRow | null {
  if (!isRow(value)) {
    return null;
  }
  const window = oneOf(text(value, "window"), limitWindows);
  const usedPercent = value.usedPercent;
  if (window === null || typeof usedPercent !== "number" || !Number.isFinite(usedPercent)) {
    return null;
  }
  return {
    window,
    scope: text(value, "scope"),
    usedPercent,
    resetsAt: resetInstant(text(value, "resetsAt")),
  };
}

function resetInstant(value: string): string {
  return value.startsWith(unsetInstantPrefix) ? "" : value;
}

export interface AccountCard {
  name: string;
  isDefault: boolean;
  state: HealthState;
  detail: Notice | null;
  remedy: Notice | null;
  limits: AccountLimits | null;
  monthCost: number | null;
}

export interface ProviderCard extends BackendFacts {
  name: string;
  displayName: string;
  state: HealthState;
  detail: Notice | null;
  remedy: Notice | null;
  accounts: AccountCard[];
  models: CatalogModel[];
}

export interface ProviderSources {
  models: readonly CatalogModel[];
  limits: readonly AccountLimits[];
  spend: readonly AccountSpend[];
}

function backendFactsOf(check: HealthCheck): BackendFacts {
  const { maker, access, cli, enabled, signedOut, waitingSession } = check;
  const { address, keyVariable, subscriptions, loginSite } = check;
  return {
    ...(maker === undefined ? {} : { maker }),
    ...(access === undefined ? {} : { access }),
    ...(cli === undefined ? {} : { cli }),
    ...(enabled === undefined ? {} : { enabled }),
    ...(signedOut === undefined ? {} : { signedOut }),
    ...(waitingSession === undefined ? {} : { waitingSession }),
    ...(address === undefined ? {} : { address }),
    ...(keyVariable === undefined ? {} : { keyVariable }),
    ...(subscriptions === undefined ? {} : { subscriptions }),
    ...(loginSite === undefined ? {} : { loginSite }),
  };
}

export function accountRef(vendor: string, account: string): string {
  return `${vendor}:${account}`;
}

export function buildProviderCards(
  snapshot: HealthSnapshot,
  { models, limits, spend }: ProviderSources,
): ProviderCard[] {
  const backends = snapshot.checks.filter((check) => check.group === vendorHealthGroup);
  return backends
    .filter((check) => check.account === "")
    .map((provider) => {
      const named = backends.filter(
        (check) => check.name === provider.name && check.account !== "",
      );
      const checks = named.length > 0 ? named : [provider];
      return {
        name: provider.name,
        displayName: provider.displayName,
        state: provider.state,
        detail: provider.detail,
        remedy: provider.remedy,
        ...backendFactsOf(provider),
        accounts: checks.map((check) => ({
          name: check.account,
          isDefault: check.isDefault,
          state: check.state,
          detail: check.detail,
          remedy: check.remedy,
          limits:
            limits.find(
              (entry) => entry.vendor === provider.name && entry.account === check.account,
            ) ?? null,
          monthCost:
            spend.find((entry) => entry.vendor === provider.name && entry.account === check.account)
              ?.cost ?? null,
        })),
        models: models.filter((model) => model.vendor === provider.name),
      };
    });
}

export type ProviderPage =
  | {
      ok: true;
      cards: ProviderCard[];
      defaultProvider: string | null;
      limitsFailure: Failure | null;
    }
  | { ok: false; failure: Failure };

export interface ProviderReadings {
  health: Reading<HealthSnapshot>;
  usage: Reading<AccountLimits[]>;
  models: Listing<CatalogModel>;
  monthSpend: Reading<DailySpend>;
  defaultProvider: Reading<string>;
}

export function providerPage(readings: ProviderReadings): ProviderPage {
  const { health, usage, models, monthSpend, defaultProvider } = readings;
  if (!health.ok) {
    return { ok: false, failure: health.failure };
  }
  return {
    ok: true,
    cards: buildProviderCards(health.value, {
      models: itemsOf(models),
      limits: usage.ok ? usage.value : [],
      spend: monthSpend.ok ? monthSpend.value.accounts : [],
    }),
    defaultProvider: defaultProvider.ok ? defaultProvider.value : null,
    limitsFailure: usage.ok ? null : usage.failure,
  };
}

const windowKeys: Record<LimitWindowName, MessageKey> = {
  "five-hour": "providers.window.fiveHour",
  weekly: "providers.window.weekly",
  monthly: "providers.window.monthly",
};

const unreadableKeys: Record<Exclude<LimitsStatusName, "ready">, MessageKey> = {
  unavailable: "providers.limits.unavailable",
  failed: "providers.limits.failed",
};

export interface LimitLine {
  window: MessageKey;
  scope: string;
  percent: string;
  resets: string | null;
}

export type LimitsView =
  | { kind: "unread"; key: MessageKey }
  | { kind: "none" }
  | { kind: "lines"; lines: LimitLine[] };

export function limitsView(limits: AccountLimits | null, language: Language): LimitsView {
  if (limits === null) {
    return { kind: "unread", key: unreadableKeys.unavailable };
  }
  if (limits.status !== "ready") {
    return { kind: "unread", key: unreadableKeys[limits.status] };
  }
  if (limits.limits.length === 0) {
    return { kind: "none" };
  }
  return { kind: "lines", lines: limits.limits.map((row) => limitLine(row, language)) };
}

function limitLine(row: LimitRow, language: Language): LimitLine {
  return {
    window: windowKeys[row.window],
    scope: row.scope,
    percent: percentText(row.usedPercent, language),
    resets: row.resetsAt === "" ? null : formatDateTime(language, row.resetsAt),
  };
}

export function maxUsedPercent(entry: AccountLimits): number | null {
  if (entry.limits.length === 0) {
    return null;
  }
  return Math.round(Math.max(...entry.limits.map((limit) => limit.usedPercent)));
}

export function percentText(value: number, language: Language): string {
  return new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 0 }).format(
    value / 100,
  );
}

export function quotaRatio(usedPercent: number): number {
  return Math.min(1, Math.max(0, usedPercent / 100));
}

export type ProviderLayout = "card" | "compact";

export function providerLayout(card: ProviderCard, defaultProvider: string | null): ProviderLayout {
  if (card.name === defaultProvider) {
    return "card";
  }
  const implicit = card.accounts.length === 1 && card.accounts[0]?.name === "";
  const settled = card.state === "ok" || card.state === "off";
  return implicit && settled ? "compact" : "card";
}

export const usageLimitsVerb = usage.read("", parseUsageLimits);
