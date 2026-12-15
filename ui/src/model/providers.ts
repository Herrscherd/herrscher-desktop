import type { Failure } from "../daemon";
import type { Language, MessageKey, Translate } from "../i18n";
import { formatDateTime } from "./format";
import { type HealthSnapshot, type HealthState, type Notice, oneOf } from "./health";
import type { Listing, Reading } from "./listing";
import type { ModelOption } from "./models";
import { decodeJson, isRow, text } from "./wire";

export const limitWindows = ["five-hour", "weekly", "monthly"] as const;
export type LimitWindowName = (typeof limitWindows)[number];

export const limitStatuses = ["ready", "unavailable", "failed"] as const;
export type LimitsStatusName = (typeof limitStatuses)[number];

const backendsGroup = "backends";
const unsetInstantPrefix = "0001-01-01T";

export interface LimitRow {
  window: LimitWindowName;
  scope: string;
  usedPercent: number;
  resetsAt: string;
}

export interface AccountLimits {
  vendor: string;
  account: string;
  plan: string;
  status: LimitsStatusName;
  limits: LimitRow[];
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
    plan: text(value, "plan"),
    status,
    limits: parseLimitRows(value.limits),
  };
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
}

export interface ProviderCard {
  name: string;
  state: HealthState;
  detail: Notice | null;
  remedy: Notice | null;
  accounts: AccountCard[];
  models: ModelOption[];
}

export function buildProviderCards(
  snapshot: HealthSnapshot,
  models: readonly ModelOption[],
  limits: readonly AccountLimits[],
): ProviderCard[] {
  const backends = snapshot.checks.filter((check) => check.group === backendsGroup);
  return backends
    .filter((check) => check.account === "")
    .map((provider) => {
      const named = backends.filter(
        (check) => check.name === provider.name && check.account !== "",
      );
      const checks = named.length > 0 ? named : [provider];
      return {
        name: provider.name,
        state: provider.state,
        detail: provider.detail,
        remedy: provider.remedy,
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
        })),
        models: models.filter((model) => model.vendor === provider.name),
      };
    });
}

export type ProviderPage =
  | { ok: true; cards: ProviderCard[]; limitsFailure: Failure | null }
  | { ok: false; failure: Failure };

export function providerPage(
  health: Reading<HealthSnapshot>,
  usage: Reading<AccountLimits[]>,
  models: Listing<ModelOption>,
): ProviderPage {
  if (!health.ok) {
    return { ok: false, failure: health.failure };
  }
  return {
    ok: true,
    cards: buildProviderCards(
      health.value,
      models.ok ? models.items : [],
      usage.ok ? usage.value : [],
    ),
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

const providerTitles = new Map<string, MessageKey>([
  ["claude", "providers.name.claude"],
  ["codex", "providers.name.codex"],
  ["cursor", "providers.name.cursor"],
  ["ollama", "providers.name.ollama"],
  ["antigravity", "providers.name.antigravity"],
  ["grok", "providers.name.grok"],
  ["gemini", "providers.name.gemini"],
  ["openrouter", "providers.name.openrouter"],
]);

export function providerTitle(vendor: string, t: Translate): string {
  const key = providerTitles.get(vendor);
  return key === undefined ? vendor : t(key);
}

export type ProviderLayout = "card" | "compact";

export function providerLayout(card: ProviderCard): ProviderLayout {
  const implicit = card.accounts.length === 1 && card.accounts[0]?.name === "";
  const settled = card.state === "ok" || card.state === "off";
  return implicit && settled ? "compact" : "card";
}

export function joinedAccountNames(names: readonly string[], language: Language): string {
  return new Intl.ListFormat(language, { style: "long", type: "conjunction" }).format(names);
}

const accountVendors = ["claude", "codex", "grok"] as const;

const vendorNames = new Map([
  ["claude", "Claude"],
  ["codex", "Codex"],
  ["grok", "Grok"],
]);

export function vendorName(vendor: string): string {
  return vendorNames.get(vendor.toLowerCase()) ?? vendor;
}

export function addAccountCommand(vendor: string, t: Translate): string | null {
  if (oneOf(vendor, accountVendors) === null) {
    return null;
  }
  return `herrscher account add ${vendor} ${t("command.token.name")}`;
}
