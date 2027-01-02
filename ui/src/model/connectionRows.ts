import { alternativeNames, joinedClauses, type Language, type Translate } from "../i18n";
import { homePath } from "./format";
import { loginMissing } from "./health";
import type { ProviderInstall } from "./providerInstalls";
import type { ProviderCard } from "./providers";
import { type ProviderSetup, providerSetup, providerTogglable } from "./providerView";

export type ConnectionStage = "detected" | "installing" | "keyless" | "missing";

export type ConnectionAction =
  | { kind: "toggle"; enabled: boolean }
  | { kind: "setup"; setup: ProviderSetup }
  | { kind: "choice"; login: ProviderSetup; key: ProviderSetup };

export interface ConnectionRow {
  card: ProviderCard;
  stage: ConnectionStage;
  install: ProviderInstall | null;
  action: ConnectionAction | null;
}

export interface ConnectionCounts {
  detected: number;
  installing: number;
  missing: number;
}

function stageOf(card: ProviderCard, install: ProviderInstall | null): ConnectionStage {
  if (install?.state === "running") {
    return "installing";
  }
  if (card.state !== "off" || loginMissing(card)) {
    return "detected";
  }
  return providerSetup(card)?.kind === "key" ? "keyless" : "missing";
}

function actionOf(card: ProviderCard, stage: ConnectionStage): ConnectionAction | null {
  if (stage === "installing") {
    return null;
  }
  const setup = providerSetup(card);
  if (setup === null) {
    return providerTogglable(card) ? { kind: "toggle", enabled: card.enabled === true } : null;
  }
  return setup.kind === "login" && card.keyVariable !== undefined
    ? { kind: "choice", login: setup, key: { kind: "key", variable: card.keyVariable } }
    : { kind: "setup", setup };
}

export function connectionRows(
  cards: readonly ProviderCard[],
  installs: readonly ProviderInstall[],
): ConnectionRow[] {
  return cards.map((card) => {
    const install = installs.find((known) => known.provider === card.name) ?? null;
    const stage = stageOf(card, install);
    return { card, stage, install, action: actionOf(card, stage) };
  });
}

export function expandedChoice(rows: readonly ConnectionRow[]): string | null {
  return rows.find((row) => row.action?.kind === "choice")?.card.name ?? null;
}

export function connectionCounts(rows: readonly ConnectionRow[]): ConnectionCounts {
  const count = (stage: ConnectionStage) => rows.filter((row) => row.stage === stage).length;
  return {
    detected: count("detected"),
    installing: count("installing"),
    missing: count("missing"),
  };
}

export function countsText(counts: ConnectionCounts, t: Translate): string {
  const params = { ...counts };
  if (counts.detected === 0) {
    return t("firstRun.summary.none", params);
  }
  return t(counts.detected === 1 ? "firstRun.summary.one" : "firstRun.summary.many", params);
}

function modelCountText(count: number, t: Translate): string {
  if (count === 0) {
    return "";
  }
  return count === 1 ? t("firstRun.models.one") : t("providers.summary.models", { count });
}

function foundText({ address, cli, models }: ProviderCard, t: Translate): string {
  if (address !== undefined) {
    return joinedClauses([address, modelCountText(models.length, t)], t);
  }
  const place = homePath(cli?.path ?? "") || (cli?.channel ?? cli?.command ?? "");
  return joinedClauses([place, cli?.version ?? ""], t);
}

export function connectionDetail(
  { card, stage, install }: ConnectionRow,
  language: Language,
  t: Translate,
): string {
  const accounts = card.subscriptions ?? [];
  switch (stage) {
    case "installing":
      return card.cli?.install.join(" ") || (install?.command ?? "");
    case "keyless":
      return t("providers.summary.key");
    case "missing":
      return accounts.length === 0
        ? t("firstRun.missing")
        : t("firstRun.missing.accounts", { accounts: alternativeNames(accounts, language) });
    case "detected":
      return foundText(card, t);
  }
}

export function subscriptionText(card: ProviderCard, language: Language, t: Translate): string {
  return card.subscriptions === undefined
    ? t("firstRun.access.browser")
    : t("firstRun.access.plans", { plans: alternativeNames(card.subscriptions, language) });
}
