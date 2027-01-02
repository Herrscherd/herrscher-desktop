import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import {
  connectionCounts,
  connectionDetail,
  connectionRows,
  countsText,
  expandedChoice,
  subscriptionText,
} from "./connectionRows";
import { catalogModel } from "./modelOption.testing";
import type { InstallState, ProviderInstall } from "./providerInstalls";
import type { ProviderCard } from "./providers";

const t = translator("fr");
const login = { code: 43, args: [{ name: "Command", value: "outil login" }] };
const keyMissing = { code: 42, args: [{ name: "Name", value: "OUTIL_KEY" }] };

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

function cli(fields: Partial<NonNullable<ProviderCard["cli"]>>) {
  return { command: "outil", version: "", path: "", install: [], ...fields };
}

function install(state: InstallState, provider = "outil"): ProviderInstall {
  return { provider, state, command: "npm i outil@1.2.0", percent: null, lines: [] };
}

function rowOf(card: ProviderCard, installs: ProviderInstall[] = []) {
  const [row] = connectionRows([card], installs);
  if (row === undefined) {
    throw new Error("no row");
  }
  return row;
}

const connected = provider({ enabled: true });
const signedOut = provider({ state: "off", signedOut: true, remedy: login });
const bothWays = provider({ ...signedOut, name: "deux", keyVariable: "DEUX_KEY" });
const absent = provider({
  state: "off",
  cli: cli({ install: ["npm", "i", "-g", "@outil/cli"] }),
});
const keyless = provider({ state: "off", detail: keyMissing });

describe("lignes de connexion", () => {
  it.each([
    ["detected", connected, { kind: "toggle", enabled: true }],
    ["detected", signedOut, { kind: "setup", setup: { kind: "login", command: "outil login" } }],
    [
      "detected",
      bothWays,
      {
        kind: "choice",
        login: { kind: "login", command: "outil login" },
        key: { kind: "key", variable: "DEUX_KEY" },
      },
    ],
    [
      "missing",
      absent,
      { kind: "setup", setup: { kind: "install", command: "npm i -g @outil/cli" } },
    ],
    ["keyless", keyless, { kind: "setup", setup: { kind: "key", variable: "OUTIL_KEY" } }],
  ])("propose l’action d’un provider %s", (stage, card, action) => {
    expect(rowOf(card)).toMatchObject({ stage, action });
  });

  it("ne propose rien pendant une installation, et l’action revient après un échec", () => {
    expect(rowOf(absent, [install("running")])).toMatchObject({
      stage: "installing",
      action: null,
    });
    expect(rowOf(absent, [install("failed")])).toMatchObject({
      stage: "missing",
      action: { kind: "setup" },
      install: { state: "failed" },
    });
  });

  it("n’attribue pas l’installation d’un autre provider", () => {
    expect(rowOf(absent, [install("running", "autre")])).toMatchObject({
      stage: "missing",
      install: null,
    });
  });

  it("déplie le premier provider qui accepte les deux accès", () => {
    const later = { ...bothWays, name: "trois" };
    expect(expandedChoice(connectionRows([signedOut, bothWays, later], []))).toBe("deux");
    expect(expandedChoice(connectionRows([signedOut, absent], []))).toBeNull();
  });
});

describe("compte de l’en-tête", () => {
  const textOf = (cards: ProviderCard[], installs: ProviderInstall[] = []) =>
    countsText(connectionCounts(connectionRows(cards, installs)), t);

  it("compte les lignes affichées, sans ranger une clé manquante dans les installations", () => {
    expect(
      textOf(
        [connected, signedOut, { ...absent, name: "enRoute" }, absent, keyless],
        [install("running", "enRoute")],
      ),
    ).toBe("2 détectés, 1 en cours, 1 à installer");
  });

  it("accorde le singulier et dit zéro", () => {
    expect(textOf([connected])).toBe("1 détecté, 0 en cours, 0 à installer");
    expect(textOf([absent])).toBe("Aucun détecté, 0 en cours, 1 à installer");
  });
});

describe("détail d’une ligne", () => {
  const detailOf = (card: ProviderCard, installs: ProviderInstall[] = []) =>
    connectionDetail(rowOf(card, installs), "fr", t);

  it("dit où est la CLI et sa version, sans en inventer une", () => {
    const path = "/home/sam/.local/bin/outil";
    expect(detailOf({ ...signedOut, cli: cli({ path, version: "2.4.1" }) })).toBe(
      "~/.local/bin/outil, 2.4.1",
    );
    expect(detailOf({ ...signedOut, cli: cli({ path }) })).toBe("~/.local/bin/outil");
    expect(detailOf({ ...signedOut, cli: cli({ channel: "npm global" }) })).toBe("npm global");
    expect(detailOf(signedOut)).toBe("");
  });

  it("dit l’adresse d’un provider local et ses modèles", () => {
    const local = provider({ access: "local", address: "localhost:11434" });
    const models = [
      catalogModel({ id: "a", vendor: "ollama" }),
      catalogModel({ id: "b", vendor: "ollama" }),
    ];
    expect(detailOf(local)).toBe("localhost:11434");
    expect(detailOf({ ...local, models: models.slice(1) })).toBe("localhost:11434, 1 modèle");
    expect(detailOf({ ...local, models })).toBe("localhost:11434, 2 modèles");
  });

  it("dit la commande d’une installation en cours", () => {
    expect(detailOf(absent, [install("running")])).toBe("npm i -g @outil/cli");
    expect(detailOf(provider({ state: "off" }), [install("running")])).toBe("npm i outil@1.2.0");
  });

  it("dit ce qui manque, et le compte à avoir quand il est connu", () => {
    expect(detailOf(absent)).toBe("non trouvé");
    expect(detailOf({ ...absent, subscriptions: ["xAI", "SuperGrok"] })).toBe(
      "non trouvé, compte xAI ou SuperGrok",
    );
    expect(detailOf(keyless)).toBe("clé requise");
  });

  it("nomme les abonnements acceptés", () => {
    expect(subscriptionText({ ...bothWays, subscriptions: ["Pro", "Max", "Team"] }, "fr", t)).toBe(
      "Pro, Max ou Team, par le navigateur",
    );
    expect(subscriptionText(bothWays, "fr", t)).toBe("Par le navigateur");
  });
});
