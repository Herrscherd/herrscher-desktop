import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { accountLimits } from "./accountLimits.testing";
import { catalogModel } from "./modelOption.testing";
import type { AccountCard, ProviderCard } from "./providers";
import {
  accountDetail,
  cliLine,
  monthCostText,
  planText,
  providerChip,
  providerSetup,
  providerSummary,
  providerTogglable,
  setupLabel,
  setupReason,
} from "./providerView";

const t = translator("fr");
const now = Date.parse("2026-12-16T14:00:00Z");
const loginMissing = { code: 38, args: [] };
const variableMissing = { code: 42, args: [{ name: "Name", value: "OPENROUTER_API_KEY" }] };

function run(command: string) {
  return { code: 43, args: [{ name: "Command", value: command }] };
}

function provider(fields: Partial<ProviderCard>): ProviderCard {
  return {
    name: "outil",
    displayName: "Outil",
    state: "ok",
    detail: null,
    remedy: null,
    accounts: [],
    models: [],
    ...fields,
  };
}

function account(fields: Partial<AccountCard>): AccountCard {
  return {
    name: "Personnel",
    isDefault: false,
    state: "ok",
    detail: { code: 36, args: [] },
    remedy: null,
    limits: null,
    monthCost: null,
    ...fields,
  };
}

function models(...labels: string[]) {
  return labels.map((label) => catalogModel({ id: label, label, vendor: "outil" }));
}

describe("mise en route d’un provider", () => {
  const expired = provider({ state: "degraded", detail: loginMissing, remedy: run("outil login") });
  const signedOut = provider({ state: "off", detail: loginMissing, remedy: run("outil login") });
  const absent = provider({ state: "off", remedy: run("curl outil.dev | sh") });
  const packaged = provider({
    state: "off",
    cli: {
      command: "outil",
      version: "",
      path: "",
      install: ["npm", "install", "-g", "mon outil"],
    },
  });
  const keyless = provider({ state: "off", detail: variableMissing });

  it("dit s’il faut installer, se connecter ou donner une clé", () => {
    expect(providerSetup(expired)).toEqual({ kind: "login", command: "outil login" });
    expect(providerSetup(signedOut)).toEqual({ kind: "login", command: "outil login" });
    expect(
      providerSetup(
        provider({
          state: "off",
          detail: { code: 40, args: [] },
          remedy: run("outil login"),
        }),
      ),
    ).toEqual({ kind: "login", command: "outil login" });
    expect(
      providerSetup(provider({ state: "off", signedOut: true, remedy: run("outil login") })),
    ).toEqual({ kind: "login", command: "outil login" });
    expect(providerSetup(absent)).toEqual({ kind: "install", command: "curl outil.dev | sh" });
    expect(providerSetup(packaged)).toEqual({
      kind: "install",
      command: "npm install -g 'mon outil'",
    });
    expect(providerSetup(keyless)).toEqual({ kind: "key", variable: "OPENROUTER_API_KEY" });
    expect(providerSetup(provider({}))).toBeNull();
  });

  it("nomme l’action selon le provider", () => {
    const labelOf = (card: ProviderCard) => {
      const setup = providerSetup(card);
      return setup === null ? null : setupLabel(card, setup, t);
    };
    expect(labelOf(expired)).toBe("Se reconnecter");
    expect(labelOf(signedOut)).toBe("Se connecter");
    expect(labelOf({ ...signedOut, maker: "Google" })).toBe("Se connecter avec Google");
    expect(labelOf(absent)).toBe("Installer");
    expect(labelOf(keyless)).toBe("Ajouter une clé");
  });

  it("nomme la session qui attend quand le daemon la donne", () => {
    expect(setupReason({ ...expired, waitingSession: "karamon" }, t)).toBe(
      "Reconnecte le compte pour relancer la session karamon en attente.",
    );
    expect(setupReason(expired, t)).toBe(
      "Reconnecte le compte pour relancer la session en attente.",
    );
  });

  it("ne dit connecté que ce qui l’est", () => {
    expect(providerChip(provider({}))?.key).toBe("providers.state.ok");
    expect(providerChip(provider({ access: "local" }))?.key).toBe("providers.state.detected");
    expect(providerChip(signedOut)?.key).toBe("providers.state.detected");
    expect(providerChip(expired)).toEqual({ key: "providers.state.degraded", tone: "warn" });
    expect(providerChip(absent)).toBeNull();
    expect(providerChip(keyless)).toBeNull();
  });

  it("résume un provider en une ligne", () => {
    const local = models("a", "qwen3-coder", "c").map((model) => ({
      ...model,
      isDefault: model.id === "qwen3-coder",
    }));
    const summaryOf = (card: ProviderCard) => providerSummary(card, "fr", t);
    expect(summaryOf(provider({ access: "local", models: local }))).toBe(
      "local, 3 modèles, qwen3-coder par défaut",
    );
    expect(
      summaryOf(provider({ access: "key", maker: "xAI", models: models("Grok 4", "Rapide") })),
    ).toBe("clé xAI, Grok 4 et Rapide");
    expect(summaryOf({ ...signedOut, maker: "Google" })).toBe("détecté, compte Google à connecter");
    expect(summaryOf(signedOut)).toBe("");
    expect(summaryOf(absent)).toBe("non installé");
    expect(summaryOf({ ...keyless, models: models("a", "b", "c") })).toBe("clé requise, 3 modèles");
  });

  it("montre la version de la CLI, puis d’où elle vient ou à défaut son chemin", () => {
    const cli = { command: "claude", version: "2.4.1", path: "/home/sam/bin/claude", install: [] };
    expect(cliLine(cli, t)).toBe("claude 2.4.1, ~/bin/claude");
    expect(cliLine({ ...cli, channel: "npm global" }, t)).toBe("claude 2.4.1, npm global");
    expect(cliLine({ ...cli, path: "" }, t)).toBe("claude 2.4.1");
  });
});

describe("interrupteur d’un provider", () => {
  const unset = { state: "off" as const, detail: variableMissing };

  it("attend que l’installation soit finie, mais laisse toujours rallumer", () => {
    expect(providerTogglable(provider({ enabled: true }))).toBe(true);
    expect(providerTogglable(provider({ ...unset, enabled: true }))).toBe(false);
    expect(providerTogglable(provider({ ...unset, enabled: false }))).toBe(true);
  });

  it("disparaît quand le daemon ne dit rien", () => {
    expect(providerTogglable(provider({}))).toBe(false);
  });
});

describe("compte d’un provider", () => {
  const subscribed = accountLimits({ vendor: "claude", account: "a", authMode: "subscription" });
  const keyed = accountLimits({
    vendor: "claude",
    account: "a",
    authMode: "key",
    issuer: "Console",
    keyHint: "sk-ant…4f2a",
    keyStore: "vault",
  });

  it("décrit un abonnement avec ce que le daemon en sait", () => {
    const personal = account({
      limits: {
        ...subscribed,
        issuer: "claude.ai",
        renewedAt: now - 2 * 86_400_000,
      },
    });
    expect(accountDetail(personal, now, "fr", t).replace(/\s/g, " ")).toBe(
      "Abonnement, OAuth claude.ai, renouvelé il y a 2 j",
    );
    const team = account({
      limits: { ...subscribed, seat: "team", projects: ["karamon", "neublox"] },
    });
    expect(accountDetail(team, now, "fr", t)).toBe("Abonnement équipe, projets karamon et neublox");
    expect(accountDetail(account({ limits: subscribed }), now, "fr", t)).toBe("Abonnement");
  });

  it("décrit une clé par son indice masqué et l’endroit où elle est gardée", () => {
    expect(accountDetail(account({ limits: keyed }), now, "fr", t)).toBe(
      "Console, sk-ant…4f2a, gardée dans le trousseau",
    );
  });

  it("dit d’abord ce qui ne va pas", () => {
    const expired = account({ limits: subscribed, state: "off", detail: loginMissing });
    expect(accountDetail(expired, now, "fr", t)).toBe(t("health.notice.notLoggedIn"));
  });

  it("montre la dépense du mois pour une clé seulement", () => {
    expect(monthCostText(account({ limits: keyed, monthCost: 41.2 }), t)).toBe("$41.20 ce mois");
    expect(monthCostText(account({ limits: keyed }), t)).toBeNull();
    expect(monthCostText(account({ limits: subscribed, monthCost: 41.2 }), t)).toBeNull();
    expect(planText(keyed, t)).toBe("à l’usage");
    expect(planText({ ...subscribed, plan: "Claude Team" }, t)).toBe("Claude Team");
  });
});
