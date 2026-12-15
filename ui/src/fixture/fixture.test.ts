import { invoke } from "@tauri-apps/api/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runCommand } from "../daemon";
import { parseAccountFallback } from "../model/accountFallback";
import { parseHealth } from "../model/health";
import { parseModelList } from "../model/models";
import { readProfile } from "../model/profile";
import { parseRevisionRead } from "../model/profileSync";
import { parseUsageLimits } from "../model/providers";
import { fixtureOf } from "./mode";
import { fixtureScreens } from "./screens";

vi.mock("@tauri-apps/api/core", () => ({
  Channel: class {},
  invoke: vi.fn(async () => ({ kind: "done", text: "[]", notice: null, output: null })),
}));

const providers = fixtureScreens.ReglagesProviders;

function replyOf(key: string): string {
  const text = providers?.replies[key];
  if (text === undefined) {
    throw new Error(`pas de réponse pour ${key}`);
  }
  return text;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(invoke).mockClear();
});

describe("sélection de la fixture", () => {
  it("ne choisit aucune fixture sans paramètre", () => {
    expect(fixtureOf("")).toBeNull();
  });

  it("ne choisit aucune fixture pour un nom inconnu", () => {
    expect(fixtureOf("?fixture=Inconnu")).toBeNull();
    expect(fixtureOf("?fixture=constructor")).toBeNull();
  });

  it("choisit l'écran ReglagesProviders et ses réglages", () => {
    expect(fixtureOf("?fixture=ReglagesProviders")).toBe(providers);
    expect(providers?.section).toBe("providers");
  });
});

describe("réponses de la fixture ReglagesProviders", () => {
  it("donne un état de santé avec les fournisseurs de la maquette", () => {
    const health = parseHealth(replyOf("health --json"));
    expect(health?.checks.map((check) => check.name)).toContain("cursor");
    expect(health?.checks).toHaveLength(13);
  });

  it("donne le profil de la maquette : thème sombre, accent indigo, densité confortable", () => {
    const profileText = parseRevisionRead(replyOf("ui prefs get --revision --json"))?.profileText;
    const { profile } = readProfile(profileText ?? "");
    expect(profile.theme).toBe("dark");
    expect(profile.appearance).toEqual({ density: "comfortable", accent: "indigo" });
  });

  it("donne deux comptes Claude avec leur quota", () => {
    const limits = parseUsageLimits(replyOf("usage --json"));
    expect(limits?.map((limit) => limit.account)).toEqual(["Personnel", "VSK Studio"]);
  });

  it("donne les quatre modèles Claude de la maquette", () => {
    const models = parseModelList(replyOf("models list --json"));
    expect(models?.map((model) => model.label)).toEqual([
      "Opus 5.5",
      "Sonnet 5.5",
      "Haiku 5.5",
      "Fable 5.2",
    ]);
  });

  it("active le repli entre comptes", () => {
    expect(parseAccountFallback(replyOf("config get --key=accounts.fallback"))).toBe(true);
  });
});

describe("runCommand en mode fixture", () => {
  it("répond depuis la fixture sans appeler le daemon", async () => {
    vi.stubGlobal("location", { search: "?fixture=ReglagesProviders" });
    const outcome = await runCommand(["usage", "--json"], "fr");
    expect(outcome).toEqual({
      ok: true,
      reply: { kind: "done", text: replyOf("usage --json"), notice: null, output: null },
    });
    expect(invoke).not.toHaveBeenCalled();
  });

  it("refuse une commande absente de la fixture, en la nommant", async () => {
    vi.stubGlobal("location", { search: "?fixture=ReglagesProviders" });
    const outcome = await runCommand(["daemon", "stop"], "fr");
    expect(outcome).toEqual({
      ok: true,
      reply: { kind: "refused", reason: "fixture: daemon stop", notice: null },
    });
    expect(invoke).not.toHaveBeenCalled();
  });

  it("appelle le daemon hors fixture", async () => {
    vi.stubGlobal("location", { search: "" });
    await runCommand(["usage", "--json"], "fr");
    expect(invoke).toHaveBeenCalledWith("daemon_command", {
      argv: ["usage", "--json"],
      lang: "fr",
    });
  });
});
