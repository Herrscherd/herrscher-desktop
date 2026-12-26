import {
  joinedClauses,
  joinedNames,
  type Language,
  type MessageKey,
  type Translate,
} from "../i18n";
import type { KeyStore } from "./connections";
import { formatDollars, formatElapsed, homePath } from "./format";
import {
  type BackendCli,
  loginMissing,
  missingVariable,
  noticeLook,
  remedyCommand,
} from "./health";
import type { AccountCard, AccountLimits, ProviderCard } from "./providers";
import { shellQuote } from "./shellQuote";

export type ProviderSetup =
  | { kind: "install"; command: string }
  | { kind: "login"; command: string }
  | { kind: "key"; variable: string };

export interface ProviderChip {
  key: MessageKey;
  tone: "ok" | "warn";
}

const namedModelLimit = 2;

export function providerSetup(card: ProviderCard): ProviderSetup | null {
  const variable = missingVariable(card.detail);
  if (variable !== null) {
    return { kind: "key", variable };
  }
  const remedy = card.remedy === null ? null : remedyCommand(card.remedy);
  if (card.state !== "off" || loginMissing(card)) {
    return remedy === null ? null : { kind: "login", command: remedy };
  }
  const install = card.cli?.install ?? [];
  const command = install.length === 0 ? remedy : install.map(shellQuote).join(" ");
  return command === null ? null : { kind: "install", command };
}

export function providerTogglable(card: ProviderCard): boolean {
  return card.enabled !== undefined && (!card.enabled || providerSetup(card) === null);
}

export function setupLabel(card: ProviderCard, setup: ProviderSetup, t: Translate): string {
  switch (setup.kind) {
    case "install":
      return t("providers.install");
    case "key":
      return t("providers.key.add");
    case "login":
      if (card.state !== "off") {
        return t("providers.reconnect.action");
      }
      return card.maker === undefined
        ? t("providers.login")
        : t("providers.login.with", { maker: card.maker });
  }
}

export function setupReason(card: ProviderCard, t: Translate): string {
  if (card.state !== "off" && loginMissing(card)) {
    return card.waitingSession === undefined
      ? t("providers.reconnect")
      : t("providers.reconnect.session", { session: card.waitingSession });
  }
  const notice = card.detail ?? card.remedy;
  if (notice === null) {
    return t(providerChip(card)?.key ?? "providers.state.off");
  }
  const look = noticeLook(notice);
  return t(look.key, look.params);
}

export function providerChip(card: ProviderCard): ProviderChip | null {
  switch (card.state) {
    case "ok":
      return card.access === "local"
        ? { key: "providers.state.detected", tone: "ok" }
        : { key: "providers.state.ok", tone: "ok" };
    case "degraded":
      return { key: "providers.state.degraded", tone: "warn" };
    case "down":
      return { key: "providers.state.down", tone: "warn" };
    case "off":
      return loginMissing(card) ? { key: "providers.state.detected", tone: "ok" } : null;
  }
}

export function cliLine(cli: BackendCli, t: Translate): string {
  const release = [cli.command, cli.version].filter((part) => part !== "").join(" ");
  return joinedClauses([release, cli.channel ?? homePath(cli.path)], t);
}

function modelClauses(card: ProviderCard, language: Language, t: Translate): string[] {
  const labels = card.models.map((model) => model.label);
  if (labels.length <= namedModelLimit) {
    return labels.length === 0 ? [] : [joinedNames(labels, language)];
  }
  const preferred = card.models.find((model) => model.isDefault);
  return [
    t("providers.summary.models", { count: labels.length }),
    preferred === undefined ? "" : t("providers.summary.default", { model: preferred.label }),
  ];
}

export function providerSummary(card: ProviderCard, language: Language, t: Translate): string {
  if (card.state === "off") {
    if (loginMissing(card)) {
      return card.maker === undefined ? "" : t("providers.summary.login", { maker: card.maker });
    }
    return missingVariable(card.detail) === null
      ? t("providers.state.off")
      : joinedClauses([t("providers.summary.key"), ...modelClauses(card, language, t)], t);
  }
  return joinedClauses(
    [
      card.access === "local" ? t("providers.summary.local") : "",
      card.access === "key" && card.maker !== undefined
        ? t("providers.summary.makerKey", { maker: card.maker })
        : "",
      ...modelClauses(card, language, t),
    ],
    t,
  );
}

export function paysByUse(limits: AccountLimits | null): boolean {
  return limits?.authMode === "key";
}

export function planText(limits: AccountLimits | null, t: Translate): string {
  if (paysByUse(limits)) {
    return t("providers.plan.byUse");
  }
  return limits === null || limits.plan === "" ? t("providers.planUnknown") : limits.plan;
}

export function monthCostText(account: AccountCard, t: Translate): string | null {
  return paysByUse(account.limits) && account.monthCost !== null
    ? t("providers.monthCost", { cost: formatDollars(account.monthCost) })
    : null;
}

const keyStoreKeys: Record<KeyStore, MessageKey> = {
  vault: "providers.keyStore.vault",
};

function keyClauses({ issuer, keyHint, keyStore }: AccountLimits, t: Translate): string[] {
  return [issuer ?? "", keyHint ?? "", keyStore === undefined ? "" : t(keyStoreKeys[keyStore])];
}

function projectsClause(projects: readonly string[], language: Language, t: Translate): string {
  const names = joinedNames(projects, language);
  return projects.length === 1
    ? t("providers.account.project", { names })
    : t("providers.account.projects", { names });
}

function subscriptionClauses(
  limits: AccountLimits,
  now: number,
  language: Language,
  t: Translate,
): string[] {
  const { seat, issuer, renewedAt, projects } = limits;
  return [
    t(seat === undefined ? "providers.account.subscription" : "providers.account.team"),
    issuer === undefined ? "" : t("providers.account.oauth", { issuer }),
    renewedAt === undefined
      ? ""
      : t("providers.account.renewed", { elapsed: formatElapsed(language, renewedAt, now) }),
    projects === undefined ? "" : projectsClause(projects, language, t),
  ];
}

export function accountDetail(
  account: AccountCard,
  now: number,
  language: Language,
  t: Translate,
): string {
  const { limits } = account;
  if (account.state === "ok" && limits?.authMode !== undefined) {
    return joinedClauses(
      paysByUse(limits) ? keyClauses(limits, t) : subscriptionClauses(limits, now, language, t),
      t,
    );
  }
  if (account.detail === null) {
    return "";
  }
  const look = noticeLook(account.detail);
  return t(look.key, look.params);
}
